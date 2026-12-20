import { Router, static as serveStatic } from 'express';
import { join } from 'node:path';

/**
 * Serves the built React app. Any address that is not a file gets index.html,
 * because pages such as /fleet exist only inside the app.
 */
export const serveClient = (directory) => {
  const router = Router();

  // Built files have a hash of their contents in their names, so a given name
  // never changes. A missing one is a 404, not the app's page.
  router.use(
    '/assets',
    serveStatic(join(directory, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }),
  );
  router.use(serveStatic(directory, { index: false }));
  router.get('*', (_req, res) => res.sendFile(join(directory, 'index.html')));

  return router;
};
