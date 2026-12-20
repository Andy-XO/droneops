/**
 * An error thrown on purpose, whose message is safe to show the client.
 * The error handler hides the message of anything that is not an AppError.
 */
export class AppError extends Error {
  constructor(message, statusCode, code, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
