import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { clearSessionCookie, setSessionCookie } from '../utils/sessionCookie.js';

const publicUser = ({ id, name, email }) => ({ id, name, email });

export const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.valid.body);
  setSessionCookie(res, user);
  return sendSuccess(res, 201, publicUser(user));
});

export const login = asyncHandler(async (req, res) => {
  const user = await authService.login(req.valid.body);
  setSessionCookie(res, user);
  return sendSuccess(res, 200, publicUser(user));
});

export const logout = (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
};

export const me = (req, res) => sendSuccess(res, 200, publicUser(req.user));
