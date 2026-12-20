import { getStats } from '../services/statsService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const showStats = asyncHandler(async (req, res) =>
  sendSuccess(res, 200, await getStats(req.user._id)),
);
