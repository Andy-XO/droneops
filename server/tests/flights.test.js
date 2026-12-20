import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Drone } from '../src/models/Drone.js';
import { Flight } from '../src/models/Flight.js';
import {
  MISSING_ID,
  addDrone,
  addGroundedDrone,
  expectError,
  expectInvalid,
  fly,
  getDetail,
  signUp,
} from './helpers.js';

let agent;
beforeEach(async () => {
  agent = await signUp();
});

describe('logging a flight', () => {
  test('adds its hours to the drone', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 3 });
    const res = await fly(agent, drone, { durationHours: 1.5 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      flight: { durationHours: 1.5, drone: drone.id },
      drone: { totalFlightHours: 4.5, status: 'airworthy' },
      maintenanceTask: null,
    });
  });

  test('grounds the drone when it lands exactly on the interval', async () => {
    const drone = await addDrone(agent);
    const before = await fly(agent, drone, { durationHours: 9.99 });
    expect(before.body.data.drone.status).toBe('airworthy');

    const { data, message } = (await fly(agent, drone, { durationHours: 0.01 })).body;
    expect(data.drone.status).toBe('maintenance_due');
    expect(data.maintenanceTask).toMatchObject({ status: 'pending', triggeredAtHours: 10 });
    expect(message).toMatch(/grounded/);
  });

  test('records a flight that passes the interval, then refuses the next', async () => {
    const drone = await addDrone(agent);
    expect((await fly(agent, drone, { durationHours: 12 })).status).toBe(201);
    expectError(await fly(agent, drone), 409, 'DRONE_NOT_AIRWORTHY');

    const detail = await getDetail(agent, drone);
    expect(detail.drone.totalFlightHours).toBe(12);
    expect(detail.flights).toHaveLength(1);
  });

  test('refuses grounded and inactive drones', async () => {
    const grounded = await addGroundedDrone(agent);
    const retired = await addDrone(agent);
    await agent.patch(`/api/drones/${retired.id}`).send({ status: 'inactive' });

    expectError(await fly(agent, grounded), 409, 'DRONE_NOT_AIRWORTHY');
    expectError(await fly(agent, retired), 409, 'DRONE_NOT_AIRWORTHY');
    expect(await Flight.countDocuments()).toBe(0);
  });

  test('does not collect floating point errors', async () => {
    const drone = await addDrone(agent);
    for (let i = 0; i < 3; i += 1) await fly(agent, drone, { durationHours: 0.1 });
    expect((await getDetail(agent, drone)).drone.totalFlightHours).toBe(0.3);
  });

  test('uses the current time when no date is given', async () => {
    const drone = await addDrone(agent);
    const { flightDate } = (await fly(agent, drone)).body.data.flight;
    expect(Math.abs(Date.now() - Date.parse(flightDate))).toBeLessThan(10_000);
  });

  test('answers 404 for a missing drone', async () => {
    expectError(await fly(agent, { id: MISSING_ID }), 404, 'DRONE_NOT_FOUND');
  });

  test.each([
    ['zero hours', { durationHours: 0 }, 'durationHours'],
    ['hours that would round to nothing', { durationHours: 0.004 }, 'durationHours'],
    ['more than 24 hours', { durationHours: 24.01 }, 'durationHours'],
    ['a future date', { flightDate: '2999-01-01T00:00:00Z' }, 'flightDate'],
    ['a year typed with two digits', { flightDate: '0026-01-01T00:00:00Z' }, 'flightDate'],
    ['a date without a time zone', { flightDate: '2025-01-01' }, 'flightDate'],
    ['a malformed drone id', { drone: 'nope' }, 'drone'],
    ['no pilot', { pilotName: '' }, 'pilotName'],
    ['notes that are too long', { notes: 'x'.repeat(501) }, 'notes'],
  ])('rejects %s', async (_name, overrides, field) => {
    const drone = await addDrone(agent);
    expectInvalid(await fly(agent, drone, overrides), field);
  });
});

describe('consistency', () => {
  test('counts every flight when several arrive at once', async () => {
    const drone = await addDrone(agent);
    const results = await Promise.all(
      Array.from({ length: 6 }, () => fly(agent, drone, { durationHours: 0.1 })),
    );

    expect(results.map(({ status }) => status)).toEqual(Array(6).fill(201));
    const detail = await getDetail(agent, drone);
    expect(detail.drone.totalFlightHours).toBe(0.6);
    expect(detail.flights).toHaveLength(6);
  });

  test('raises one task when several flights race to the interval', async () => {
    const drone = await addDrone(agent);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => fly(agent, drone, { durationHours: 5 })),
    );

    expect(results.map(({ status }) => status).sort()).toEqual([201, 201, 409, 409, 409]);
    const detail = await getDetail(agent, drone);
    expect(detail.drone.totalFlightHours).toBe(10);
    expect(detail.maintenanceTasks).toHaveLength(1);
  });

  test('saves nothing if updating the drone fails part-way', async () => {
    const drone = await addDrone(agent);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Drone.prototype, 'save').mockRejectedValueOnce(new Error('disk failure'));

    expectError(await fly(agent, drone, { durationHours: 10 }), 500, 'INTERNAL_ERROR');

    const detail = await getDetail(agent, drone);
    expect(detail.drone).toMatchObject({ totalFlightHours: 0, status: 'airworthy' });
    expect(detail.flights).toEqual([]);
    expect(detail.maintenanceTasks).toEqual([]);
  });
});

describe('listing flights', () => {
  const list = async (query) => (await agent.get(`/api/flights?${query}`)).body;
  const hours = async (query) => (await list(query)).data.map((flight) => flight.durationHours);
  let drone;

  beforeEach(async () => {
    drone = await addDrone(agent);
    const other = await addDrone(agent);
    await fly(agent, drone, { durationHours: 1, flightDate: '2025-03-10T18:30:00Z' });
    await fly(agent, drone, { durationHours: 3, flightDate: '2025-03-11T09:00:00Z' });
    await fly(agent, other, { durationHours: 2, flightDate: '2025-03-12T09:00:00Z' });
  });

  test('shows the latest first, with the drone it belongs to', async () => {
    const { data, meta } = await list('');
    expect(data.map((flight) => flight.durationHours)).toEqual([2, 3, 1]);
    expect(data[2].drone).toEqual({
      id: drone.id,
      name: drone.name,
      serialNumber: drone.serialNumber,
      model: drone.model,
      status: 'airworthy',
    });
    expect(meta.total).toBe(3);
  });

  test('filters by drone and sorts by duration', async () => {
    expect(await hours(`drone=${drone.id}&sort=durationHours`)).toEqual([1, 3]);
    expect(await hours(`drone=${drone.id}&sort=-durationHours`)).toEqual([3, 1]);
  });

  test('includes the whole of the last day in a date range', async () => {
    expect(await hours('from=2025-03-10&to=2025-03-10')).toEqual([1]);
    expect(await hours('from=2025-03-11')).toEqual([2, 3]);
    expect(await hours('to=2025-03-11T08:59:59Z')).toEqual([1]);
  });

  test('splits results into pages', async () => {
    expect(await list('limit=2&page=2')).toMatchObject({
      data: [{ durationHours: 1 }],
      meta: { page: 2, total: 3, totalPages: 2 },
    });
  });

  test.each([
    ['from=2025-02-31', 'from'],
    ['from=2025-03-02&to=2025-03-01', 'from'],
    ['drone[$ne]=x', 'drone'],
    ['sort=pilotName', 'sort'],
  ])('rejects ?%s', async (query, field) => {
    expectInvalid(await agent.get(`/api/flights?${query}`), field);
  });
});
