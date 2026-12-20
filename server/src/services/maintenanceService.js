import { MaintenanceTask } from '../models/MaintenanceTask.js';
import { AppError } from '../utils/AppError.js';
import { inTransaction } from '../utils/transaction.js';
import { findOwnedDrone } from './droneService.js';

const DRONE_FIELDS =
  'name serialNumber model status totalFlightHours hoursAtLastService maintenanceIntervalHours';

export const listTasks = async (owner, { status, page, limit }) => {
  const filter = { owner, ...(status && { status }) };
  // A service raised long ago may have been done only today.
  const latest = status === 'completed' ? 'completedAt' : 'createdAt';

  const [tasks, total] = await Promise.all([
    MaintenanceTask.find(filter)
      .populate('drone', DRONE_FIELDS)
      .sort({ [latest]: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MaintenanceTask.countDocuments(filter),
  ]);

  return { tasks, total };
};

/**
 * Closes a task and starts the drone's next service interval. One transaction,
 * because a closed task against a still-grounded drone would leave it stuck
 * with nothing open to explain why.
 */
export const completeTask = (owner, id, { notes, completedBy }) =>
  inTransaction(async (session) => {
    const task = await MaintenanceTask.findOne({ _id: id, owner }).session(session);
    if (!task) throw new AppError('Maintenance task not found', 404, 'TASK_NOT_FOUND');
    if (task.status === 'completed') {
      throw new AppError(
        'This maintenance task has already been completed',
        409,
        'TASK_ALREADY_COMPLETED',
      );
    }

    const drone = await findOwnedDrone(owner, task.drone, session);

    task.set({ status: 'completed', notes, completedBy, completedAt: new Date() });
    await task.save({ session });

    drone.hoursAtLastService = drone.totalFlightHours;
    // Servicing a retired drone does not bring it back into use.
    if (drone.status === 'maintenance_due') drone.status = 'airworthy';
    await drone.save({ session });

    return { task, drone };
  });
