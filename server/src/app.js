import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkOrigin } from './middleware/checkOrigin.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { serveClient } from './middleware/serveClient.js';
import { createApiRouter } from './routes/index.js';

/**
 * Builds the app without connecting to a database or opening a port, so tests
 * can drive it directly. CORS is deliberately absent: the client and the API
 * share one origin, through the Vite proxy in development and through clientDir,
 * the folder of the built client, in production.
 */
export const createApp = ({ attemptLimit = 20, clientDir } = {}) => {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', checkOrigin, createApiRouter({ attemptLimit }), notFound);
  if (clientDir) app.use(serveClient(clientDir));

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
