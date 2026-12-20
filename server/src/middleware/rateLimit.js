import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

const WINDOW_MS = 15 * 60 * 1000;

/** Slows password guessing and bulk sign-ups from one address. */
export const createAuthLimiter = (limit) =>
  rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('Too many attempts. Try again in a few minutes', 429, 'RATE_LIMITED')),
  });
