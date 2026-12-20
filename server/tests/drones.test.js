import { beforeEach, describe, expect, test } from '@jest/globals';
import { MaintenanceTask } from '../src/models/MaintenanceTask.js';
import {
  MISSING_ID,
  addDrone,
  addGroundedDrone,
  droneInput,
  expectError,
  expectInvalid,
  fly,
  getDetail,
  pendingTask,
  signUp,
} from './helpers.js';

let agent;
beforeEach(async () => {
  agent = await signUp();
});

const edit = (drone, changes) => agent.patch(`/api/drones/${drone.id}`).send(changes);

describe('registering a drone', () => {
  test('returns it as airworthy, without internal fields', async () => {
    const drone = await addDrone(agent, { serialNumber: ' vat-1 ', status: 'inactive' });

    expect(drone).toMatchObject({
      serialNumber: 'VAT-1',
      status: 'airworthy',
      totalFlightHours: 0,
      hoursUntilService: 10,
    });
    expect(drone).not.toHaveProperty('_id');
    expect(drone).not.toHaveProperty('owner');
  });

  test('keeps the hours flown before it was registered', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 120, hoursAtLastService: 115 });
    expect(drone).toMatchObject({
      status: 'airworthy',
      totalFlightHours: 120,
      hoursSinceService: 5,
      hoursUntilService: 5,
    });
  });

  test('grounds it at once if its service is already overdue', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 120, hoursAtLastService: 100 });
    expect(drone.status).toBe('maintenance_due');
    expect(await pendingTask(agent, drone)).toMatchObject({
      triggeredAtHours: 120,
      reason: 'opening_hours',
    });
  });

  test('refuses a serial number already in the fleet', async () => {
    await addDrone(agent, { serialNumber: 'VAT-1' });
    const res = await agent.post('/api/drones').send(droneInput({ serialNumber: 'vat-1' }));
    expectError(res, 409, 'DUPLICATE_KEY');
    expect(res.body.error.details[0].field).toBe('serialNumber');
  });

  test('lists every missing field', async () => {
    expectInvalid(
      await agent.post('/api/drones').send({}),
      'name',
      'serialNumber',
      'model',
      'manufacturer',
      'batteryCount',
      'maintenanceIntervalHours',
    );
  });

  test.each([
    ['a number sent as text', { batteryCount: '4' }, 'batteryCount'],
    ['half a battery', { batteryCount: 1.5 }, 'batteryCount'],
    ['a negative battery count', { batteryCount: -1 }, 'batteryCount'],
    ['an interval under 1 hour', { maintenanceIntervalHours: 0.5 }, 'maintenanceIntervalHours'],
    ['negative opening hours', { totalFlightHours: -1 }, 'totalFlightHours'],
    ['a name that is too long', { name: 'x'.repeat(101) }, 'name'],
    [
      'a last service later than the total hours',
      { totalFlightHours: 1, hoursAtLastService: 2 },
      'hoursAtLastService',
    ],
  ])('rejects %s', async (_name, overrides, field) => {
    expectInvalid(await agent.post('/api/drones').send(droneInput(overrides)), field);
  });
});

describe('reading one drone', () => {
  test('includes its flights and maintenance history', async () => {
    const drone = await addDrone(agent);
    await fly(agent, drone, { durationHours: 10 });

    const detail = await getDetail(agent, drone);
    expect(detail.drone.id).toBe(drone.id);
    expect(detail.flights).toHaveLength(1);
    expect(detail.maintenanceTasks).toHaveLength(1);
  });

  test('distinguishes a malformed id from a missing drone', async () => {
    expectInvalid(await agent.get('/api/drones/not-an-id'), 'id');
    expectError(await agent.get(`/api/drones/${MISSING_ID}`), 404, 'DRONE_NOT_FOUND');
  });
});

describe('editing a drone', () => {
  test('changes only the fields that were sent', async () => {
    const drone = await addDrone(agent);
    const res = await edit(drone, { name: 'Renamed' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Renamed', model: drone.model, batteryCount: 4 });
  });

  test('never changes the serial number or the hours', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 5 });
    const locked = { serialNumber: 'NEW', totalFlightHours: 0, hoursAtLastService: 5 };

    expect((await edit(drone, { ...locked, name: 'Renamed' })).body.data).toMatchObject({
      serialNumber: drone.serialNumber,
      totalFlightHours: 5,
      hoursAtLastService: 0,
    });
    expectInvalid(await edit(drone, locked), 'body');
  });

  test('rejects invalid values and missing drones', async () => {
    const drone = await addDrone(agent);
    expectInvalid(await edit(drone, { batteryCount: -1 }), 'batteryCount');
    expectError(await edit({ id: MISSING_ID }, { name: 'X' }), 404, 'DRONE_NOT_FOUND');
  });
});

describe('changing status', () => {
  test('a shorter interval grounds a drone that is now overdue', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 5 });
    const res = await edit(drone, { maintenanceIntervalHours: 5 });
    expect(res.body.data.status).toBe('maintenance_due');
    expect((await pendingTask(agent, drone)).reason).toBe('interval_changed');
  });

  test('a grounded drone cannot be marked airworthy, and nothing else is saved', async () => {
    const drone = await addGroundedDrone(agent);
    const res = await edit(drone, { status: 'airworthy', maintenanceIntervalHours: 500 });
    expectError(res, 409, 'SERVICE_REQUIRED');
    expect((await getDetail(agent, drone)).drone).toMatchObject({
      status: 'maintenance_due',
      maintenanceIntervalHours: 10,
    });
  });

  test('a longer interval does not release a grounded drone', async () => {
    const drone = await addGroundedDrone(agent);
    const res = await edit(drone, { maintenanceIntervalHours: 500 });
    expect(res.body.data.status).toBe('maintenance_due');
  });

  test('going through inactive does not escape a service that is owed', async () => {
    const drone = await addGroundedDrone(agent);
    await edit(drone, { status: 'inactive', maintenanceIntervalHours: 500 });

    const res = await edit(drone, { status: 'airworthy' });
    expect(res.body.data.status).toBe('maintenance_due');
    expect(await MaintenanceTask.countDocuments({ drone: drone.id })).toBe(1);
  });

  test('a drone that becomes overdue while inactive is grounded on its return', async () => {
    const drone = await addDrone(agent, { totalFlightHours: 5 });
    await edit(drone, { status: 'inactive' });
    const shortened = await edit(drone, { maintenanceIntervalHours: 5 });
    expect(shortened.body.data.status).toBe('inactive');

    const res = await edit(drone, { status: 'airworthy' });
    expect(res.body.data.status).toBe('maintenance_due');
    expect(await pendingTask(agent, drone)).toBeDefined();
  });

  test('a drone in good order can be retired and brought back', async () => {
    const drone = await addDrone(agent);
    expect((await edit(drone, { status: 'inactive' })).body.data.status).toBe('inactive');
    expect((await edit(drone, { status: 'airworthy' })).body.data.status).toBe('airworthy');
  });

  test('maintenance due cannot be set by hand', async () => {
    const drone = await addDrone(agent);
    expectInvalid(await edit(drone, { status: 'maintenance_due' }), 'status');
  });
});

describe('deleting a drone', () => {
  test('removes it together with its maintenance task', async () => {
    const drone = await addGroundedDrone(agent);
    expect((await agent.delete(`/api/drones/${drone.id}`)).status).toBe(204);
    expectError(await agent.get(`/api/drones/${drone.id}`), 404, 'DRONE_NOT_FOUND');
    expect(await MaintenanceTask.countDocuments()).toBe(0);
  });

  test('is refused once it has flown, so flight history is never lost', async () => {
    const drone = await addDrone(agent);
    await fly(agent, drone);
    expectError(await agent.delete(`/api/drones/${drone.id}`), 409, 'DRONE_HAS_FLIGHTS');
    expect((await getDetail(agent, drone)).flights).toHaveLength(1);
  });

  test('answers 404 for a missing drone', async () => {
    expectError(await agent.delete(`/api/drones/${MISSING_ID}`), 404, 'DRONE_NOT_FOUND');
  });
});

describe('listing drones', () => {
  const list = async (query) => (await agent.get(`/api/drones?${query}`)).body;
  const names = async (query) => (await list(query)).data.map(({ name }) => name);

  beforeEach(async () => {
    await addDrone(agent, { name: 'Alpha', model: 'Mavic (3)', totalFlightHours: 2 });
    await addDrone(agent, { name: 'Bravo', model: 'Matrice', totalFlightHours: 8 });
    await addDrone(agent, { name: 'Charlie', model: 'Matrice', totalFlightHours: 15 });
  });

  test('shows the newest first by default', async () => {
    expect(await names('')).toEqual(['Charlie', 'Bravo', 'Alpha']);
  });

  test('sorts in both directions, including by calculated hours', async () => {
    expect(await names('sort=name')).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(await names('sort=-name')).toEqual(['Charlie', 'Bravo', 'Alpha']);
    expect(await names('sort=-hoursUntilService')).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });

  test('sorts names as people do, ignoring case and counting in numbers', async () => {
    const other = await signUp('ravi@example.com');
    for (const name of ['Unit 10', 'alpha', 'Unit 2', 'Bravo']) await addDrone(other, { name });
    const { data } = (await other.get('/api/drones?sort=name')).body;
    expect(data.map(({ name }) => name)).toEqual(['alpha', 'Bravo', 'Unit 2', 'Unit 10']);
  });

  test('says which limit a number broke', async () => {
    const { details } = (await agent.get('/api/drones?page=0&limit=101')).body.error;
    expect(details).toEqual([
      { field: 'page', message: 'Must be 1 or more' },
      { field: 'limit', message: 'Must be 100 or less' },
    ]);
    const res = await agent.post('/api/drones').send(droneInput({ batteryCount: 1001 }));
    expect(res.body.error.details).toEqual([
      { field: 'batteryCount', message: 'Must be 1000 or less' },
    ]);
  });

  test('searches without regard to case and treats symbols as plain text', async () => {
    expect(await names('sort=name&search=MATRICE')).toEqual(['Bravo', 'Charlie']);
    expect(await names(`search=${encodeURIComponent('(3')}`)).toEqual(['Alpha']);
    expect(await names('search=.*')).toEqual([]);
  });

  test('combines search with a status filter', async () => {
    expect(await names('search=matrice&status=airworthy')).toEqual(['Bravo']);
  });

  test('splits results into pages without repeats', async () => {
    const first = await list('sort=name&limit=2&page=1');
    const second = await list('sort=name&limit=2&page=2');
    expect(first.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(first.data.map(({ name }) => name)).toEqual(['Alpha', 'Bravo']);
    expect(second.data.map(({ name }) => name)).toEqual(['Charlie']);
  });

  test.each([
    ['status=flying', 'status'],
    ['status[$ne]=airworthy', 'status'],
    ['search[$gt]=', 'search'],
    ['sort=owner', 'sort'],
    ['page=0', 'page'],
    ['limit=101', 'limit'],
    ['search=%00', 'search'],
    ['limit=many', 'limit'],
  ])('rejects ?%s', async (query, field) => {
    expectInvalid(await agent.get(`/api/drones?${query}`), field);
  });
});
