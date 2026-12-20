import { isDeepStrictEqual } from 'node:util';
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

// Validate ownership first. A previous submission may itself have grounded this drone.
const findSubmission = async (owner, details, session) => {
  const drone = await findOwnedDrone(owner, details.drone, session);
  const { submissionId } = details;
  const flight = submissionId && (await Flight.findOne({ owner, submissionId }).session(session));
  if (flight && !matchesFlight(flight, details)) {
    throw new AppError(
      'This submission was recorded with different details. Check the flight log before logging another flight.',
      409,
      'FLIGHT_SUBMISSION_CONFLICT',
    );
  }
  return { drone, flight };
};

const matchesFlight = (flight, details) =>
  flight.drone.equals(details.drone) &&
  flight.durationHours === details.durationHours &&
  flight.flightDate.getTime() === details.flightDate.getTime() &&
  flight.location === details.location &&
  flight.pilotName === details.pilotName &&
  flight.payload === details.payload &&
  flight.notes === details.notes;

const replay = ({ flight, drone }) => ({ flight, drone, maintenanceTask: null, replayed: true });

/**
 * Records a flight, adds its hours to the drone and, if that reaches the
 * service interval, grounds the drone and raises a maintenance task.
 *
 * All of it is one transaction. If the hours update failed after the flight was
 * saved, the fleet would under-report hours and a drone that should be grounded
 * would keep flying. Transactions need a replica set, which Atlas provides.
 */
const saveFlight = (owner, details) =>
  inTransaction(async (session) => {
    const submission = await findSubmission(owner, details, session);
    if (submission.flight) return replay(submission);
    const { drone } = submission;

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

export const createFlight = async (owner, details) => {
  try {
    return await saveFlight(owner, details);
  } catch (error) {
    if (
      !details.submissionId ||
      error.code !== 11000 ||
      !isDeepStrictEqual(error.keyPattern, { owner: 1, submissionId: 1 })
    ) {
      throw error;
    }

    // A concurrent insert won. The failed transaction cannot see its commit.
    return inTransaction(async (session) => {
      const winner = await findSubmission(owner, details, session);
      if (!winner.flight) throw error;
      return replay(winner);
    });
  }
};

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
