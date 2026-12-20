import { Flight } from '../models/Flight.js';
import { AppError } from '../utils/AppError.js';
import { roundHours } from '../utils/hours.js';
import { inTransaction } from '../utils/transaction.js';
import { groundIfDue } from './airworthiness.js';
import { findOwnedDrone } from './droneService.js';

const REFUSALS = {
  maintenance_due: 'is due for maintenance and cannot be flown',
  inactive: 'is inactive and cannot be flown',
};

/**
 * Records a flight, adds its hours to the drone and, if that reaches the
 * service interval, grounds the drone and raises a maintenance task.
 *
 * All of it is one transaction. If the hours update failed after the flight was
 * saved, the fleet would under-report hours and a drone that should be grounded
 * would keep flying. Transactions need a replica set, which Atlas provides.
 */
export const createFlight = (owner, details) =>
  inTransaction(async (session) => {
    const drone = await findOwnedDrone(owner, details.drone, session);

    if (drone.status !== 'airworthy') {
      throw new AppError(
        `${drone.serialNumber} ${REFUSALS[drone.status]}`,
        409,
        'DRONE_NOT_AIRWORTHY',
      );
    }

    const [flight] = await Flight.create([{ ...details, owner }], { session });

    drone.totalFlightHours = roundHours(drone.totalFlightHours + details.durationHours);
    const maintenanceTask = await groundIfDue(drone, 'interval_reached', session);
    await drone.save({ session });

    return { flight, drone, maintenanceTask };
  });

export const listFlights = async (owner, { drone, from, to, sort, page, limit }) => {
  const filter = { owner };
  if (drone) filter.drone = drone;
  if (from || to) filter.flightDate = { ...(from && { $gte: from }), ...(to && { $lte: to }) };

  const [flights, total] = await Promise.all([
    Flight.find(filter)
      .populate('drone', 'name serialNumber model status')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Flight.countDocuments(filter),
  ]);

  return { flights, total };
};
