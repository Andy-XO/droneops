import * as droneService from '../services/droneService.js';
import { pageMeta, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createDrone = asyncHandler(async (req, res) => {
  const drone = await droneService.createDrone(req.user._id, req.valid.body);
  return sendSuccess(res, 201, drone);
});

export const listDrones = asyncHandler(async (req, res) => {
  const { query } = req.valid;
  const { drones, total } = await droneService.listDrones(req.user._id, query);
  return sendSuccess(res, 200, drones, { meta: pageMeta(query, total) });
});

export const getDrone = asyncHandler(async (req, res) => {
  const detail = await droneService.getDroneDetail(req.user._id, req.valid.params.id);
  return sendSuccess(res, 200, detail);
});

export const updateDrone = asyncHandler(async (req, res) => {
  const { params, body } = req.valid;
  const drone = await droneService.updateDrone(req.user._id, params.id, body);
  return sendSuccess(res, 200, drone);
});

export const deleteDrone = asyncHandler(async (req, res) => {
  await droneService.deleteDrone(req.user._id, req.valid.params.id);
  return res.status(204).end();
});
