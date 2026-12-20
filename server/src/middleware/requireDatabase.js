import { isDatabaseReady } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

/** Answers at once during an outage instead of holding requests until they time out. */
export const requireDatabase = (_req, _res, next) =>
  next(
    isDatabaseReady()
      ? undefined
      : new AppError('The database is unavailable. Try again shortly', 503, 'DATABASE_UNAVAILABLE'),
  );
