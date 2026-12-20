import { AppError } from '../utils/AppError.js';

const CONNECTION_ERRORS = new Set([
  'MongooseServerSelectionError',
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoPoolClearedError',
]);

const duplicateKeyError = (err) => {
  // Indexes are scoped per owner; the owner is not the field the user got wrong.
  const field = Object.keys(err.keyValue ?? {}).find((key) => key !== 'owner') ?? 'field';
  return new AppError(`A record with this ${field} already exists`, 409, 'DUPLICATE_KEY', [
    { field, message: 'Already in use' },
  ]);
};

/** Translates library errors into AppErrors. Anything unrecognised is returned as is. */
const normalise = (err) => {
  if (err instanceof AppError) return err;
  if (err.code === 11000) return duplicateKeyError(err);

  if (CONNECTION_ERRORS.has(err.name)) {
    return new AppError(
      'The database is unavailable. Try again shortly',
      503,
      'DATABASE_UNAVAILABLE',
    );
  }

  // Requests are validated before they reach Mongoose, so these two are a
  // second line of defence rather than the usual path.
  if (err.name === 'CastError') return new AppError(`Invalid ${err.path}`, 400, 'INVALID_ID');
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map(({ path, message }) => ({
      field: path,
      message,
    }));
    return new AppError('Validation failed', 400, 'VALIDATION_ERROR', details);
  }

  if (err.type === 'entity.parse.failed') {
    return new AppError('Request body is not valid JSON', 400, 'INVALID_JSON');
  }
  if (err.type === 'entity.too.large') {
    return new AppError('Request body is too large', 413, 'PAYLOAD_TOO_LARGE');
  }
  // Other client mistakes Express reports itself, such as a malformed %-escape.
  if (err.status >= 400 && err.status < 500) {
    return new AppError('The request could not be understood', err.status, 'BAD_REQUEST');
  }

  return err;
};

/**
 * The single place where a failure becomes an HTTP response. Express recognises
 * error middleware by its four parameters, so all four must stay.
 */
export const errorHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  const error = normalise(err);

  if (error instanceof AppError) {
    const { statusCode, code, message, details } = error;
    return res.status(statusCode).json({ error: { code, message, ...(details && { details }) } });
  }

  // Anything else is a bug. The message may name the database host or schema,
  // so it is logged here and never sent.
  console.error('UNEXPECTED ERROR:', err);
  return res
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};
