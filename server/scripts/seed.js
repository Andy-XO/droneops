/**
 * Adds the demo account to the database in server/.env.
 *   npm run seed         adds it, and stops if it is already there
 *   npm run seed:reset   deletes the demo account first, then adds it again
 */
const run = async () => {
  // Imported here so that a bad .env is one clear message, as in server.js.
  const { isProduction } = await import('../src/config/env.js');
  const { connectDB, disconnectDB } = await import('../src/config/db.js');
  const { DEMO_ACCOUNT, seedDemo } = await import('./seedDemo.js');

  // The demo password is public, so it must not open an account on a live site.
  if (isProduction) throw new Error('The demo account cannot be added when NODE_ENV=production');

  const { name } = await connectDB();
  console.log(`Adding the demo account to the database "${name}"...`);

  try {
    const { drones, flights } = await seedDemo({ reset: process.argv.includes('--reset') });
    console.log(`Added ${drones} drones and ${flights} flights.`);
    console.log(`Log in with ${DEMO_ACCOUNT.email} and ${DEMO_ACCOUNT.password}`);
  } catch (err) {
    if (err.code !== 'EMAIL_TAKEN') throw err;
    throw new Error(
      'The demo account already exists. "npm run seed:reset" deletes it and starts again',
      { cause: err },
    );
  } finally {
    await disconnectDB();
  }
};

run().catch((err) => {
  console.error(`Seeding failed: ${err.message}`);
  process.exitCode = 1;
});
