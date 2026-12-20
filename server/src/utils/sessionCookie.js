import { isProduction } from '../config/env.js';
import { SESSION_SECONDS, issueToken } from '../services/authService.js';

export const SESSION_COOKIE = 'token';

const options = { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' };

export const setSessionCookie = (res, user) =>
  res.cookie(SESSION_COOKIE, issueToken(user), { ...options, maxAge: SESSION_SECONDS * 1000 });

export const clearSessionCookie = (res) => res.clearCookie(SESSION_COOKIE, options);
