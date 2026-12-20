import { Router } from 'express';
import * as flights from '../controllers/flightController.js';
import { validate } from '../middleware/validate.js';
import { createFlightBody, listFlightsQuery } from '../schemas/flightSchemas.js';

const router = Router();

router
  .route('/')
  .get(validate({ query: listFlightsQuery }), flights.listFlights)
  .post(validate({ body: createFlightBody }), flights.createFlight);

export default router;
