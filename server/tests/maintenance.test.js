import { beforeEach, describe, expect, test } from '@jest/globals';
import {
  MISSING_ID,
  addDrone,
  addGroundedDrone,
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

const complete = (id, body = { notes: 'Props replaced' }) =>
  agent.patch(`/api/maintenance/${id}/complete`).send(body);

describe('completing a service', () => {
  test('returns the drone to the air and starts a new interval', async () => {
    const drone = await addDrone(agent);
    await fly(agent, drone, { durationHours: 12 });
    const { id } = await pendingTask(agent, drone);

    const res = await complete(id, { notes: 'Props replaced', completedBy: 'Asha' });
    expect(res.status).toBe(200);
    expect(res.body.data.task).toMatchObject({
      status: 'completed',
      notes: 'Props replaced',
      completedBy: 'Asha',
      completedAt: expect.any(String),
    });
    expect(res.body.data.drone).toMatchObject({
      status: 'airworthy',
      totalFlightHours: 12,
      hoursAtLastService: 12,
      hoursUntilService: 10,
    });
    expect((await fly(agent, drone)).status).toBe(201);
  });

  test('grounds the drone again at its next interval, keeping the history', async () => {
    const drone = await addGroundedDrone(agent);
    await complete((await pendingTask(agent, drone)).id);
    await fly(agent, drone, { durationHours: 10 });

    const detail = await getDetail(agent, drone);
    expect(detail.drone.status).toBe('maintenance_due');
    expect(detail.maintenanceTasks.map(({ status }) => status)).toEqual(['pending', 'completed']);
  });

  test('leaves an inactive drone inactive', async () => {
    const drone = await addGroundedDrone(agent);
    const { id } = await pendingTask(agent, drone);
    await agent.patch(`/api/drones/${drone.id}`).send({ status: 'inactive' });

    const res = await complete(id);
    expect(res.body.data.drone.status).toBe('inactive');
    expect(res.body.message).toMatch(/still inactive/);
  });

  test('can only happen once, even when sent twice at the same time', async () => {
    const { id } = await pendingTask(agent, await addGroundedDrone(agent));
    const results = await Promise.all([complete(id), complete(id)]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expectError(await complete(id), 409, 'TASK_ALREADY_COMPLETED');
  });

  test('needs notes, a valid id and a task that exists', async () => {
    const { id } = await pendingTask(agent, await addGroundedDrone(agent));
    expectInvalid(await complete(id, {}), 'notes');
    expectInvalid(await complete('nope'), 'id');
    expectError(await complete(MISSING_ID), 404, 'TASK_NOT_FOUND');
  });
});

test('the task list can be filtered by status and names each drone', async () => {
  const done = await addGroundedDrone(agent);
  const waiting = await addGroundedDrone(agent);
  await complete((await pendingTask(agent, done)).id);

  const { data, meta } = (await agent.get('/api/maintenance?status=pending')).body;
  expect(meta.total).toBe(1);
  expect(data[0].drone).toMatchObject({ id: waiting.id, name: waiting.name });
  expect((await agent.get('/api/maintenance')).body.meta.total).toBe(2);
  expectInvalid(await agent.get('/api/maintenance?status=lost'), 'status');
});

test('completed services are listed by completion, latest first', async () => {
  const first = await addGroundedDrone(agent, { name: 'Raised first' });
  const second = await addGroundedDrone(agent, { name: 'Raised second' });
  await complete((await pendingTask(agent, second)).id);
  await complete((await pendingTask(agent, first)).id);

  const { data } = (await agent.get('/api/maintenance?status=completed')).body;
  expect(data.map(({ drone }) => drone.name)).toEqual(['Raised first', 'Raised second']);
});
