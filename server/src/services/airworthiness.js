import { MaintenanceTask } from '../models/MaintenanceTask.js';
import { AppError } from '../utils/AppError.js';
import { hoursSinceService } from '../utils/hours.js';

/**
 * The rules for moving a drone between statuses. Everything that can change a
 * drone's status goes through this file. Callers save the drone themselves,
 * inside the transaction whose session they pass in.
 */

const isServiceDue = (drone) => hoursSinceService(drone) >= drone.maintenanceIntervalHours;

const hasPendingTask = (drone, session) =>
  MaintenanceTask.exists({ drone: drone._id, status: 'pending' }).session(session);

/** Grounds an airworthy drone that has reached its interval. Returns the task, or null. */
export const groundIfDue = async (drone, reason, session) => {
  if (drone.status !== 'airworthy' || !isServiceDue(drone)) return null;

  drone.status = 'maintenance_due';
  const [task] = await MaintenanceTask.create(
    [{ owner: drone.owner, drone: drone._id, triggeredAtHours: drone.totalFlightHours, reason }],
    { session },
  );
  return task;
};

/** Applies a status chosen by the user, refusing any route around an owed service. */
export const changeStatus = async (drone, requested, session) => {
  if (requested === 'airworthy' && drone.status === 'maintenance_due') {
    throw new AppError(
      `${drone.serialNumber} must have its maintenance task completed before it can fly`,
      409,
      'SERVICE_REQUIRED',
    );
  }

  const isReactivation = requested === 'airworthy' && drone.status === 'inactive';
  if (isReactivation && (await hasPendingTask(drone, session))) {
    drone.status = 'maintenance_due';
    return;
  }

  drone.status = requested;
};
