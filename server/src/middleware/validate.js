import { AppError } from '../utils/AppError.js';

/**
 * Parses the given parts of the request and puts the results on req.valid.
 * Controllers read only req.valid, so unknown fields (an "owner" in the body,
 * a "$ne" in the query string) never reach a service.
 */
export const validate = (schemas) => (req, _res, next) => {
  const details = [];
  req.valid = {};

  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part]);
    if (result.success) {
      req.valid[part] = result.data;
    } else {
      for (const { path, message } of result.error.issues) {
        details.push({ field: path.join('.') || part, message });
      }
    }
  }

  if (details.length === 0) return next();
  return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
};
