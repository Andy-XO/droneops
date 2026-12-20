import { AppError } from '../utils/AppError.js';

/**
 * Mounted after every real route. Turns an unmatched request into the same
 * error envelope as everything else, instead of Express's default HTML page.
 */
export const notFound = (req, res, next) =>
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
