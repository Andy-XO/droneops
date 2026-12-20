import { Drone } from '../src/models/Drone.js';
import { Flight } from '../src/models/Flight.js';
import { MaintenanceTask } from '../src/models/MaintenanceTask.js';
import { User } from '../src/models/User.js';
import { createDroneBody } from '../src/schemas/droneSchemas.js';
import { createFlightBody } from '../src/schemas/flightSchemas.js';
import { register } from '../src/services/authService.js';
import { createDrone, updateDrone } from '../src/services/droneService.js';
import { createFlight } from '../src/services/flightService.js';
import { completeTask } from '../src/services/maintenanceService.js';
import { DEMO_FLEET } from './demoFleet.js';

/** Not a secret: the account holds only made-up data, and the README shows it too. */
export const DEMO_ACCOUNT = {
  name: 'Asha Rao',
  email: 'demo@droneops.example',
  password: 'demo-password',
};

/** A day before today, at a time that differs from day to day, in working hours in India. */
const dateFor = (daysAgo) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  date.setUTCHours(2 + ((daysAgo * 5) % 9), (daysAgo * 25) % 60, 0, 0);
  return date;
};

/** Written directly, because the app always dates services with the current time. */
const backdateTasks = (filter, dates) =>
  MaintenanceTask.collection.updateMany(filter, { $set: dates });

const steps = {
  flight: (owner, drone, { daysAgo, durationHours, notes }, work) =>
    createFlight(
      owner,
      createFlightBody.parse({
        ...work,
        drone: drone.id,
        durationHours,
        notes,
        flightDate: dateFor(daysAgo).toISOString(),
      }),
    ),

  service: async (owner, drone, { daysAgo, notes }) => {
    const { id } = await MaintenanceTask.findOne({ drone: drone.id, status: 'pending' });
    const { task } = await completeTask(owner, id, { notes, completedBy: 'Vikram Shah' });
    await backdateTasks({ _id: task._id }, { completedAt: dateFor(daysAgo) });
  },

  interval: (owner, drone, { hours }) =>
    updateDrone(owner, drone.id, { maintenanceIntervalHours: hours }),

  retire: (owner, drone) => updateDrone(owner, drone.id, { status: 'inactive' }),
};

const addDrone = async (owner, { drone: details, history, work }) => {
  const drone = await createDrone(owner, createDroneBody.parse(details));

  for (const step of history) {
    const startedAt = new Date();
    await steps[step.type](owner, drone, step, work);
    // Any service this step raised is dated to the step, not to today.
    await backdateTasks(
      { drone: drone._id, createdAt: { $gte: startedAt } },
      { createdAt: dateFor(step.daysAgo) },
    );
  }
};

/** Deletes the demo account and its records. No other account is touched. */
const removeDemo = async () => {
  const user = await User.findOne({ email: DEMO_ACCOUNT.email });
  if (!user) return;
  for (const model of [Flight, MaintenanceTask, Drone]) await model.deleteMany({ owner: user._id });
  await user.deleteOne();
};

/**
 * Creates the demo account and its fleet. Uses the same services as the API, so
 * the hours, groundings and services follow the app's real rules.
 * Fails if the account exists, unless `reset` is set.
 */
export const seedDemo = async ({ reset = false } = {}) => {
  if (reset) await removeDemo();
  const { _id: owner } = await register(DEMO_ACCOUNT);

  // Oldest registered first, so one at a time. The fleet list relies on the order.
  for (const entry of DEMO_FLEET) await addDrone(owner, entry);

  return { drones: DEMO_FLEET.length, flights: await Flight.countDocuments({ owner }) };
};
