import { Router } from 'express';
import * as drones from '../controllers/droneController.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../schemas/common.js';
import { createDroneBody, listDronesQuery, updateDroneBody } from '../schemas/droneSchemas.js';

const router = Router();

router
  .route('/')
  .get(validate({ query: listDronesQuery }), drones.listDrones)
  .post(validate({ body: createDroneBody }), drones.createDrone);

router
  .route('/:id')
  .get(validate({ params: idParams }), drones.getDrone)
  .patch(validate({ params: idParams, body: updateDroneBody }), drones.updateDrone)
  .delete(validate({ params: idParams }), drones.deleteDrone);

export default router;
