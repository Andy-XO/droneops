import mongoose from 'mongoose';

/**
 * Runs work in a MongoDB transaction and returns its result. Work may run more
 * than once, because the driver retries when two requests change the same
 * document, so it must not have side effects outside the database.
 */
export const inTransaction = (work) =>
  mongoose.connection.withSession((session) => session.withTransaction(() => work(session)));
