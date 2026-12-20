import { afterAll, afterEach, beforeAll } from '@jest/globals';
import mongoose from 'mongoose';
import '../../src/app.js'; // registers every model, so that all indexes are built
import { connectDB, disconnectDB } from '../../src/config/db.js';

beforeAll(() => connectDB());

afterEach(() => Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({}))));

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});
