import { Drone } from '../models/Drone.js';
import { Flight } from '../models/Flight.js';
import { MaintenanceTask } from '../models/MaintenanceTask.js';
import { hoursUntilServiceExpr, roundHours } from '../utils/hours.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DUE_SOON_FRACTION = 0.1;
const DUE_SOON_LIMIT = 10;

const statusCounts = (owner) =>
  Drone.aggregate([
    { $match: { owner } },
    { $group: { _id: '$status', count: { $sum: 1 }, hours: { $sum: '$totalFlightHours' } } },
  ]);

const flightTotals = (owner, since) =>
  Flight.aggregate([
    { $match: { owner, flightDate: { $gte: since } } },
    { $group: { _id: null, count: { $sum: 1 }, hours: { $sum: '$durationHours' } } },
  ]);

const dronesDueSoon = async (owner) => {
  const rows = await Drone.aggregate([
    { $match: { owner, status: 'airworthy' } },
    { $addFields: { remaining: hoursUntilServiceExpr } },
    {
      $match: {
        $expr: {
          $lte: ['$remaining', { $multiply: ['$maintenanceIntervalHours', DUE_SOON_FRACTION] }],
        },
      },
    },
    { $sort: { remaining: 1, _id: 1 } },
    { $limit: DUE_SOON_LIMIT },
  ]);

  return rows.map((drone) => ({
    id: drone._id,
    name: drone.name,
    serialNumber: drone.serialNumber,
    maintenanceIntervalHours: drone.maintenanceIntervalHours,
    hoursUntilService: drone.remaining,
  }));
};

/** Percentage of drones in use that can fly now, or null when none are in use. */
const availability = ({ airworthy, maintenance_due: grounded }) => {
  const inUse = airworthy + grounded;
  if (inUse === 0) return null;
  const rate = Math.round((airworthy / inUse) * 100);
  // 199 of 200 would round up to 100, which says that nothing is grounded.
  return grounded > 0 ? Math.min(rate, 99) : rate;
};

export const getStats = async (owner) => {
  const [groups, [recent], totalFlights, pendingMaintenance, serviceDueSoon] = await Promise.all([
    statusCounts(owner),
    flightTotals(owner, new Date(Date.now() - 30 * DAY_MS)),
    Flight.countDocuments({ owner }),
    MaintenanceTask.countDocuments({ owner, status: 'pending' }),
    dronesDueSoon(owner),
  ]);

  const dronesByStatus = { airworthy: 0, maintenance_due: 0, inactive: 0 };
  for (const { _id: status, count } of groups) dronesByStatus[status] = count;

  return {
    totalDrones: groups.reduce((sum, { count }) => sum + count, 0),
    dronesByStatus,
    availabilityRate: availability(dronesByStatus),
    totalFleetHours: roundHours(groups.reduce((sum, { hours }) => sum + hours, 0)),
    totalFlights,
    flightsLast30Days: recent?.count ?? 0,
    hoursLast30Days: roundHours(recent?.hours ?? 0),
    pendingMaintenance,
    serviceDueSoon,
  };
};
