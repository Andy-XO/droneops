import * as maintenanceService from '../services/maintenanceService.js';
import { pageMeta, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listTasks = asyncHandler(async (req, res) => {
  const { query } = req.valid;
  const { tasks, total } = await maintenanceService.listTasks(req.user._id, query);
  return sendSuccess(res, 200, tasks, { meta: pageMeta(query, total) });
});

export const completeTask = asyncHandler(async (req, res) => {
  const { params, body } = req.valid;
  const result = await maintenanceService.completeTask(req.user._id, params.id, body);
  const message =
    result.drone.status === 'airworthy'
      ? `Service completed. ${result.drone.serialNumber} is airworthy again.`
      : `Service completed. ${result.drone.serialNumber} is still inactive.`;
  return sendSuccess(res, 200, result, { message });
});
