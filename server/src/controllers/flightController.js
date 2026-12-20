import * as flightService from '../services/flightService.js';
import { pageMeta, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createFlight = asyncHandler(async (req, res) => {
  const result = await flightService.createFlight(req.user._id, req.valid.body);
  const message = result.maintenanceTask
    ? `Flight recorded. ${result.drone.serialNumber} has reached its service interval and is now grounded.`
    : 'Flight recorded.';
  return sendSuccess(res, 201, result, { message });
});

export const listFlights = asyncHandler(async (req, res) => {
  const { query } = req.valid;
  const { flights, total } = await flightService.listFlights(req.user._id, query);
  return sendSuccess(res, 200, flights, { meta: pageMeta(query, total) });
});
