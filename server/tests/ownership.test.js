import { beforeEach, describe, expect, test } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { Drone } from '../src/models/Drone.js';
import {
  MISSING_ID,
  addDrone,
  addGroundedDrone,
  expectError,
  fly,
  getDetail,
  pendingTask,
  signUp,
} from './helpers.js';

let asha;
let ben;
let drone;

beforeEach(async () => {
  asha = await signUp('asha@example.com');
  ben = await signUp('ben@example.com');
  drone = await addDrone(asha);
});

describe("another user's records look as if they do not exist", () => {
  test('drones cannot be read, edited or deleted', async () => {
    const path = `/api/drones/${drone.id}`;
    const before = await getDetail(asha, drone);

    const refusal = await ben.get(path);
    expectError(refusal, 404, 'DRONE_NOT_FOUND');
    expectError(await ben.patch(path).send({ name: 'Stolen' }), 404, 'DRONE_NOT_FOUND');
    expectError(await ben.delete(path), 404, 'DRONE_NOT_FOUND');

    // Identical to the answer for an id that really is missing.
    expect((await ben.get(`/api/drones/${MISSING_ID}`)).body).toEqual(refusal.body);
    expect(await getDetail(asha, drone)).toEqual(before);
  });

  test('drones cannot be flown', async () => {
    expectError(await fly(ben, drone), 404, 'DRONE_NOT_FOUND');
    expect((await getDetail(asha, drone)).drone.totalFlightHours).toBe(0);
  });

  test('maintenance tasks cannot be completed', async () => {
    const grounded = await addGroundedDrone(asha);
    const { id } = await pendingTask(asha, grounded);

    const res = await ben.patch(`/api/maintenance/${id}/complete`).send({ notes: 'Done' });
    expectError(res, 404, 'TASK_NOT_FOUND');
    expect((await getDetail(asha, grounded)).drone.status).toBe('maintenance_due');
  });
});

test('submission IDs are private to an account and never bypass drone ownership', async () => {
  const other = await addDrone(ben);
  const body = { submissionId: randomUUID(), flightDate: '2025-03-10T18:30:00Z' };
  const first = await fly(asha, drone, body);
  const second = await fly(ben, other, body);
  expect([first.status, second.status]).toEqual([201, 201]);
  expect(first.body.data.flight.id).not.toBe(second.body.data.flight.id);
  expectError(await fly(ben, drone, body), 404, 'DRONE_NOT_FOUND');
  expectError(await fly(asha, other, body), 404, 'DRONE_NOT_FOUND');
  expect((await fly(asha, drone, body)).body.data.flight).toEqual(first.body.data.flight);
  expect((await fly(ben, other, body)).body.data.flight).toEqual(second.body.data.flight);
});

test('lists and totals contain only your own records', async () => {
  await fly(asha, drone);
  await addGroundedDrone(asha);

  for (const path of ['/drones', '/flights', '/maintenance', `/flights?drone=${drone.id}`]) {
    const res = await ben.get(`/api${path}`);
    expect(res.body).toMatchObject({ data: [], meta: { total: 0 } });
  }
  expect((await ben.get('/api/stats')).body.data).toMatchObject({
    totalDrones: 0,
    totalFlights: 0,
    flightsLast30Days: 0,
    pendingMaintenance: 0,
    serviceDueSoon: [],
  });
});

test('an owner sent in the request is ignored', async () => {
  const benId = (await ben.get('/api/auth/me')).body.data.id;
  const created = await addDrone(asha, { owner: benId });
  await asha.patch(`/api/drones/${created.id}`).send({ name: 'Renamed', owner: benId });

  const ashaId = (await asha.get('/api/auth/me')).body.data.id;
  expect((await Drone.findById(created.id)).owner.toString()).toBe(ashaId);
});

test('two users may register the same serial number', async () => {
  const first = await addDrone(asha, { serialNumber: 'SHARED-1' });
  const second = await addDrone(ben, { serialNumber: 'SHARED-1' });
  expect(second.serialNumber).toBe(first.serialNumber);
});
