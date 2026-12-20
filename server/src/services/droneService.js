import { Drone } from '../models/Drone.js';
import { Flight } from '../models/Flight.js';
import { MaintenanceTask } from '../models/MaintenanceTask.js';
import { AppError } from '../utils/AppError.js';
import { hoursUntilServiceExpr } from '../utils/hours.js';
import { inTransaction } from '../utils/transaction.js';
import { changeStatus, groundIfDue } from './airworthiness.js';

const RECENT_FLIGHTS = 50;
// Without this, MongoDB puts "alpha" after "Zulu" and "Unit 10" before "Unit 2".
const AS_PEOPLE_SORT = { locale: 'en', numericOrdering: true };
const SEARCHED_FIELDS = ['name', 'serialNumber', 'model', 'manufacturer'];

/** Another user's drone is reported as missing, so the API never confirms it exists. */
export const findOwnedDrone = async (owner, id, session = null) => {
  const drone = await Drone.findOne({ _id: id, owner }).session(session);
  if (!drone) throw new AppError('Drone not found', 404, 'DRONE_NOT_FOUND');
  return drone;
};

export const createDrone = (owner, details) =>
  inTransaction(async (session) => {
    const drone = new Drone({ ...details, owner });
    await groundIfDue(drone, 'opening_hours', session);
    return drone.save({ session });
  });

const buildFilter = (owner, { status, search }) => {
  const filter = { owner };
  if (status) filter.status = status;
  if (search) {
    // Escaped so that "a(" is searched for literally and cannot break or slow the query.
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = SEARCHED_FIELDS.map((field) => ({ [field]: pattern }));
  }
  return filter;
};

export const listDrones = async (owner, query) => {
  const { page, limit, sort } = query;
  const filter = buildFilter(owner, query);

  // An aggregation, because hoursUntilService is calculated rather than stored
  // and a plain find() cannot sort by it.
  const [rows, total] = await Promise.all([
    Drone.aggregate(
      [
        { $match: filter },
        { $addFields: { hoursUntilService: hoursUntilServiceExpr } },
        { $sort: sort },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $unset: 'hoursUntilService' },
      ],
      { collation: AS_PEOPLE_SORT },
    ),
    Drone.countDocuments(filter),
  ]);

  return { drones: rows.map((row) => Drone.hydrate(row)), total };
};

export const getDroneDetail = async (owner, id) => {
  const drone = await findOwnedDrone(owner, id);

  const [flights, maintenanceTasks] = await Promise.all([
    Flight.find({ owner, drone: id }).sort({ flightDate: -1, _id: -1 }).limit(RECENT_FLIGHTS),
    MaintenanceTask.find({ owner, drone: id }).sort({ createdAt: -1 }),
  ]);

  return { drone, flights, maintenanceTasks };
};

export const updateDrone = (owner, id, { status, ...details }) =>
  inTransaction(async (session) => {
    const drone = await findOwnedDrone(owner, id, session);

    drone.set(details);
    if (status) await changeStatus(drone, status, session);
    // Covers both a shortened interval and a reactivated drone that is overdue.
    await groundIfDue(drone, 'interval_changed', session);

    return drone.save({ session });
  });

export const deleteDrone = (owner, id) =>
  inTransaction(async (session) => {
    const drone = await findOwnedDrone(owner, id, session);

    if (await Flight.exists({ drone: drone._id }).session(session)) {
      throw new AppError(
        `${drone.serialNumber} has recorded flights. Mark it inactive to keep its history`,
        409,
        'DRONE_HAS_FLIGHTS',
      );
    }

    await MaintenanceTask.deleteMany({ drone: drone._id }, { session });
    await drone.deleteOne({ session });
  });
