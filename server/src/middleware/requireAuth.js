import { getSessionUser } from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { SESSION_COOKIE } from '../utils/sessionCookie.js';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  req.user = await getSessionUser(req.cookies[SESSION_COOKIE]);
  next();
});
