import { startMemoryDatabase } from './memoryDatabase.js';

/**
 * Runs the API against a temporary database, for trying it out without Atlas.
 * With --demo, the demo account is added first.
 */
const database = await startMemoryDatabase('dev-database');

process.env.MONGO_URI = database.getUri('droneops');
console.log('Using a temporary database. Its data is wiped on every start.');

if (process.argv.includes('--demo')) {
  const { connectDB, disconnectDB } = await import('../src/config/db.js');
  const { DEMO_ACCOUNT, seedDemo } = await import('./seedDemo.js');
  await connectDB();
  await seedDemo();
  await disconnectDB();
  console.log(`Log in with ${DEMO_ACCOUNT.email} and ${DEMO_ACCOUNT.password}`);
}

await import('../src/server.js');
