import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses changes sent by a page on another site (CSRF), as a second layer
 * behind the SameSite cookie. Browsers always send Origin on these requests;
 * tools such as curl do not, and they carry no victim's cookie to abuse.
 */
export const checkOrigin = (req, _res, next) => {
  const origin = req.get('origin');
  if (READ_ONLY.has(req.method) || !origin || origin === env.CLIENT_ORIGIN) return next();
  return next(new AppError('Requests from this site are not allowed', 403, 'FORBIDDEN_ORIGIN'));
};
