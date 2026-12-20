/**
 * Express 4 does not catch rejected promises from async route handlers,
 * so an unhandled rejection leaves the request hanging until it times out.
 * Wrapping a controller in this forwards any rejection to next(),
 * which is what gets it to the error middleware.
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
