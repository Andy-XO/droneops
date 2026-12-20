import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { randomUUID } from 'node:crypto';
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

const submission = {
  submissionId: 'd192e5cb-7f3b-41c6-b36a-8d7a26d15bbf',
  flightDate: '2025-03-10T18:30:00Z',
  durationHours: 1.5,
};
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

describe('retrying a flight submission', () => {
  test('confirms a lost response without adding the hours again', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 3 });
    await fly(agent, drone, submission);
    const retry = await fly(agent, drone, submission);
    const detail = await getDetail(agent, drone);

    expect(detail.drone.totalFlightHours).toBe(4.5);
    expect(detail.flights).toEqual([retry.body.data.flight]);
    expect(retry.status).toBe(200);
    expect(retry.body).toEqual({
      data: { flight: detail.flights[0], drone: detail.drone, maintenanceTask: null },
      message: 'Flight already recorded',
    });
  });

  test('counts identical flights from separate submissions and hides their IDs', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 3 });
    const first = await fly(agent, drone, submission);
    const second = await fly(agent, drone, { ...submission, submissionId: randomUUID() });
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(first.body.data.flight.id).not.toBe(second.body.data.flight.id);
    const detail = await getDetail(agent, drone);
    expect(detail.drone.totalFlightHours).toBe(6);
    expect(detail.flights).toHaveLength(2);
    const list = await agent.get('/api/flights');
    for (const flight of [first.body.data.flight, ...detail.flights, ...list.body.data]) {
      expect(flight).not.toHaveProperty('submissionId');
    }
  });

  test('matches normalized IDs, rounded hours, equivalent instants and trimmed text', async () => {
    const drone = await addDrone(agent);
    const first = await fly(agent, drone, {
      ...submission,
      submissionId: submission.submissionId.toUpperCase(),
      durationHours: 1.501,
      flightDate: '2025-03-11T00:00:00+05:30',
      location: ' Pune ',
      pilotName: ' Asha Rao ',
      payload: ' Camera ',
      notes: '  ',
    });
    const retry = await fly(agent, drone, { ...submission, payload: 'Camera' });
    expect(retry.status).toBe(200);
    expect(retry.body.data.flight).toEqual(first.body.data.flight);
    expect(retry.body.data.flight).not.toHaveProperty('submissionId');
  });

  test('rejects changed details, including a different owned drone', async () => {
    const drone = await addDrone(agent);
    const other = await addDrone(agent);
    await fly(agent, drone, submission);
    for (const change of [
      { drone: other.id },
      { durationHours: 1.51 },
      { flightDate: '2025-03-10T18:30:01Z' },
      { location: 'Mumbai' },
      { pilotName: 'Ben' },
      { payload: 'Camera' },
      { notes: 'Survey' },
    ]) {
      const res = await fly(agent, drone, { ...submission, ...change });
      expectError(res, 409, 'FLIGHT_SUBMISSION_CONFLICT');
      expect(res.body.error.message).toMatch(/check the flight log/i);
    }
    expect(await Flight.countDocuments()).toBe(1);
    expect((await getDetail(agent, drone)).drone.totalFlightHours).toBe(1.5);
    expect((await getDetail(agent, other)).drone.totalFlightHours).toBe(0);
  });

  test('saves one flight when two drones use the same submission ID at once', async () => {
    const drones = [await addDrone(agent), await addDrone(agent)];
    const results = await Promise.all(drones.map((drone) => fly(agent, drone, submission)));

    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await Flight.countDocuments()).toBe(1);
    for (const [i, res] of results.entries()) {
      const detail = await getDetail(agent, drones[i]);
      if (res.status === 201) {
        expect(detail.flights).toEqual([res.body.data.flight]);
        expect(detail.drone.totalFlightHours).toBe(submission.durationHours);
      } else {
        expectError(res, 409, 'FLIGHT_SUBMISSION_CONFLICT');
        expect(detail.flights).toEqual([]);
        expect(detail.drone.totalFlightHours).toBe(0);
      }
    }
  });

  test('requires a UUID and an explicit date for retryable requests', async () => {
    const drone = await addDrone(agent);
    expectInvalid(await fly(agent, drone, { submissionId: submission.submissionId }), 'flightDate');
    for (const submissionId of ['invalid', '', null, 123]) {
      expectInvalid(await fly(agent, drone, { ...submission, submissionId }), 'submissionId');
    }
    expect(await Flight.countDocuments()).toBe(0);
    expect((await getDetail(agent, drone)).drone.totalFlightHours).toBe(0);
  });

  test.each([1.5, 10])('counts six attempts at %s hours once', async (durationHours) => {
    const drone = await addDrone(agent);
    const body = { ...submission, durationHours };
    const results = await Promise.all(Array.from({ length: 6 }, () => fly(agent, drone, body)));
    expect(results.map(({ status }) => status).sort()).toEqual([200, 200, 200, 200, 200, 201]);
    const created = results.find(({ status }) => status === 201).body.data;
    const detail = await getDetail(agent, drone);
    expect(detail.flights).toEqual([created.flight]);
    expect(detail.drone.totalFlightHours).toBe(durationHours);
    const grounded = durationHours === 10;
    if (grounded) {
      expect(created.maintenanceTask).toMatchObject({ status: 'pending', triggeredAtHours: 10 });
      expect(detail.maintenanceTasks).toEqual([created.maintenanceTask]);
    } else {
      expect(created.maintenanceTask).toBeNull();
      expect(detail.maintenanceTasks).toEqual([]);
    }
    for (const retry of results.filter(({ status }) => status === 200)) {
      expect(retry.body.data).toEqual({ ...created, maintenanceTask: null });
      expect(retry.body.message).toBe(
        grounded
          ? 'Flight already recorded. The drone is currently grounded.'
          : 'Flight already recorded',
      );
    }
  });

  test.each([
    ['an unrelated index', { owner: 1, serialNumber: 1 }, 1],
    ['a missing winner', { owner: 1, submissionId: 1 }, 2],
  ])('propagates duplicate key errors for %s', async (_name, keyPattern, lookups) => {
    const drone = await addDrone(agent);
    const find = jest.spyOn(Flight, 'findOne');
    const error = Object.assign(new Error('duplicate key'), { code: 11000, keyPattern });
    jest.spyOn(Flight, 'create').mockRejectedValueOnce(error);

    expectError(await fly(agent, drone, submission), 409, 'DUPLICATE_KEY');
    expect(find).toHaveBeenCalledTimes(lookups);
    expect(await Flight.countDocuments()).toBe(0);
  });

  test('reports current status even if serviced or retired since the original flight', async () => {
    const drone = await addDrone(agent);
    const body = { ...submission, durationHours: 10 };
    const { flight, maintenanceTask } = (await fly(agent, drone, body)).body.data;
    const pending = await fly(agent, drone, body);
    expect(pending.status).toBe(200);
    expect(pending.body.data.maintenanceTask).toBeNull();
    expect(pending.body.message).toBe('Flight already recorded. The drone is currently grounded.');
    expectError(await fly(agent, drone, submission), 409, 'FLIGHT_SUBMISSION_CONFLICT');
    const fresh = await fly(agent, drone, { ...body, submissionId: randomUUID() });
    expectError(fresh, 409, 'DRONE_NOT_AIRWORTHY');

    await agent.patch(`/api/maintenance/${maintenanceTask.id}/complete`).send({ notes: 'Done' });
    const serviced = await fly(agent, drone, body);
    expect(serviced.status).toBe(200);
    expect(serviced.body.message).toBe('Flight already recorded');
    expect(serviced.body.data).toMatchObject({
      flight,
      drone: { status: 'airworthy', hoursAtLastService: 10, totalFlightHours: 10 },
      maintenanceTask: null,
    });
    await agent.patch(`/api/drones/${drone.id}`).send({ status: 'inactive' });
    const retired = await fly(agent, drone, body);
    expect(retired.status).toBe(200);
    expect(retired.body.message).toBe('Flight already recorded');
    expect(retired.body.data.drone.status).toBe('inactive');
    expect(retired.body.data.maintenanceTask).toBeNull();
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

    const body = { ...submission, durationHours: 10 };
    expectError(await fly(agent, drone, body), 500, 'INTERNAL_ERROR');

    const detail = await getDetail(agent, drone);
    expect(detail.drone).toMatchObject({ totalFlightHours: 0, status: 'airworthy' });
    expect(detail.flights).toEqual([]);
    expect(detail.maintenanceTasks).toEqual([]);

    const retry = await fly(agent, drone, body);
    expect(retry.status).toBe(201);
    expect(retry.body.data.drone.totalFlightHours).toBe(10);
    expect(retry.body.data.maintenanceTask.status).toBe('pending');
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
