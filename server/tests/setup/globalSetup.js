import { startMemoryDatabase } from '../../scripts/memoryDatabase.js';

export default async () => {
  globalThis.testDatabase = await startMemoryDatabase('test-database');
  process.env.TEST_MONGO_URI = globalThis.testDatabase.getUri();
};
