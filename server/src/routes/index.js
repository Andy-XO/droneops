import { Router } from 'express';
import { showHealth } from '../controllers/healthController.js';
import { showStats } from '../controllers/statsController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { createAuthRouter } from './authRoutes.js';
import droneRoutes from './droneRoutes.js';
import flightRoutes from './flightRoutes.js';
import maintenanceRoutes from './maintenanceRoutes.js';

export const createApiRouter = (options) => {
  const router = Router();

  router.get('/health', showHealth);
  router.use(requireDatabase);

  router.use('/auth', createAuthRouter(options));
  router.use('/drones', requireAuth, droneRoutes);
  router.use('/flights', requireAuth, flightRoutes);
  router.use('/maintenance', requireAuth, maintenanceRoutes);
  router.get('/stats', requireAuth, showStats);

  return router;
};
