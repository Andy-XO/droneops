import { Router } from 'express';
import * as maintenance from '../controllers/maintenanceController.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../schemas/common.js';
import { completeTaskBody, listTasksQuery } from '../schemas/maintenanceSchemas.js';

const router = Router();

router.get('/', validate({ query: listTasksQuery }), maintenance.listTasks);
router.patch(
  '/:id/complete',
  validate({ params: idParams, body: completeTaskBody }),
  maintenance.completeTask,
);

export default router;
