import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Connects and waits for every index to exist. Uniqueness rules are enforced
 * by indexes, so accepting traffic before they are built would let duplicates in.
 */
export const connectDB = async (uri = env.MONGO_URI) => {
  const { connection } = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  return connection;
};

export const disconnectDB = () => mongoose.disconnect();

export const isDatabaseReady = () =>
  mongoose.connection.readyState === mongoose.ConnectionStates.connected;
