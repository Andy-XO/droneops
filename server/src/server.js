import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CLIENT_DIR = fileURLToPath(new URL('../../client/dist', import.meta.url));

const fail = (err) => {
  console.error(`Failed to start: ${err.message}`);
  process.exit(1);
};

const start = async () => {
  // Imported here rather than at the top so that a bad .env is reported as one
  // clear message instead of a stack trace.
  const { env, isProduction } = await import('./config/env.js');
  const { connectDB, disconnectDB } = await import('./config/db.js');
  const { createApp } = await import('./app.js');

  const connection = await connectDB();
  console.log(`MongoDB connected (database: ${connection.name})`);

  // In development Vite serves the client, so an old build must not be shown.
  const clientDir = isProduction && existsSync(CLIENT_DIR) ? CLIENT_DIR : undefined;
  if (isProduction && !clientDir) console.warn('No built client found, so only the API is served.');

  const server = createApp({ clientDir }).listen(env.PORT, () =>
    console.log(`API listening on http://localhost:${server.address().port} (${env.NODE_ENV})`),
  );
  server.on('error', fail);

  const shutDown = () => {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    server.closeIdleConnections();
  };
  process.once('SIGINT', shutDown);
  process.once('SIGTERM', shutDown);
};

start().catch(fail);
