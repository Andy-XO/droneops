import { expect } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../src/app.js';

export const app = createApp({ attemptLimit: 10_000 });

export const MISSING_ID = '507f1f77bcf86cd799439011';
export const PASSWORD = 'correct-horse-battery';

/** A visitor with their own cookies, not logged in. */
export const visitor = () => request.agent(app);

/** A visitor who has just created an account and is logged in. */
export const signUp = async (email = 'asha@example.com') => {
  const agent = visitor();
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Asha', email, password: PASSWORD });
  expect(res.status).toBe(201);
  return agent;
};

let serial = 0;

export const droneInput = (overrides = {}) => ({
  name: 'Surveyor 1',
  serialNumber: `SN-${(serial += 1)}`,
  model: 'Matrice 300',
  manufacturer: 'DJI',
  batteryCount: 4,
  maintenanceIntervalHours: 10,
  ...overrides,
});

export const addDrone = async (agent, overrides) => {
  const res = await agent.post('/api/drones').send(droneInput(overrides));
  expect(res.status).toBe(201);
  return res.body.data;
};

/** Opening hours past the interval, so the drone is grounded from the start. */
export const addGroundedDrone = (agent, overrides) =>
  addDrone(agent, { maintenanceIntervalHours: 10, totalFlightHours: 12, ...overrides });

export const flightInput = (drone, overrides = {}) => ({
  drone: drone.id,
  durationHours: 1,
  location: 'Pune',
  pilotName: 'Asha Rao',
  ...overrides,
});

/** Sends the request without checking the result, so refusals can be tested. */
export const fly = (agent, drone, overrides) =>
  agent.post('/api/flights').send(flightInput(drone, overrides));

export const getDetail = async (agent, drone) =>
  (await agent.get(`/api/drones/${drone.id}`)).body.data;

export const pendingTask = async (agent, drone) =>
  (await getDetail(agent, drone)).maintenanceTasks.find(({ status }) => status === 'pending');

export const expectError = (res, status, code) => {
  expect({ status: res.status, code: res.body.error?.code }).toEqual({ status, code });
  // The error body has exactly one documented shape.
  expect(Object.keys(res.body)).toEqual(['error']);
  expect(res.body.error.message).toEqual(expect.any(String));
};

export const expectInvalid = (res, ...fields) => {
  expectError(res, 400, 'VALIDATION_ERROR');
  expect(res.body.error.details.map(({ field }) => field).sort()).toEqual(fields.sort());
};
