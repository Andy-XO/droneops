import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@jest/globals';
import { DEMO_FLEET } from '../scripts/demoFleet.js';
import { DEMO_ACCOUNT, seedDemo } from '../scripts/seedDemo.js';
import { User } from '../src/models/User.js';
import { addDrone, signUp, visitor } from './helpers.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const SEED = fileURLToPath(new URL('../scripts/seed.js', import.meta.url));

const runSeed = async ({ args = [], env = {} } = {}) => {
  const child = spawn(process.execPath, [SEED, ...args], { env: { ...process.env, ...env } });
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      output += chunk;
    });
  }
  const [code] = await once(child, 'close');
  return { code, output };
};

const logIn = async () => {
  const agent = visitor();
  const { email, password } = DEMO_ACCOUNT;
  expect((await agent.post('/api/auth/login').send({ email, password })).status).toBe(200);
  return agent;
};

test('the demo account shows every status and every kind of service', async () => {
  await seedDemo();
  const agent = await logIn();

  const stats = (await agent.get('/api/stats')).body.data;
  expect(stats.totalDrones).toBe(DEMO_FLEET.length);
  expect(Math.min(...Object.values(stats.dronesByStatus))).toBeGreaterThan(0);
  expect(stats.serviceDueSoon.length).toBeGreaterThan(0);
  expect(stats.flightsLast30Days).toBeGreaterThan(0);
  // Enough for the flight log to have a second page.
  expect(stats.totalFlights).toBeGreaterThan(20);

  const tasks = (await agent.get('/api/maintenance?limit=100')).body.data;
  expect(new Set(tasks.map(({ reason }) => reason))).toEqual(
    new Set(['interval_reached', 'opening_hours', 'interval_changed']),
  );
  const completed = tasks.filter(({ status }) => status === 'completed');
  expect(completed.length).toBeGreaterThan(0);
  for (const { createdAt, completedAt } of completed) {
    expect(new Date(completedAt).getTime()).toBeGreaterThan(new Date(createdAt).getTime());
    expect(new Date(completedAt).getTime()).toBeLessThan(Date.now() - DAY_MS);
  }
});

test('resetting replaces the demo account and leaves other accounts alone', async () => {
  const other = await signUp();
  const theirs = await addDrone(other);
  await seedDemo();
  const demo = await logIn();
  await addDrone(demo, { name: 'Added by hand' });

  await expect(seedDemo()).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
  expect((await demo.get('/api/stats')).body.data.totalDrones).toBe(DEMO_FLEET.length + 1);

  await seedDemo({ reset: true });
  const stats = (await (await logIn()).get('/api/stats')).body.data;
  expect(stats.totalDrones).toBe(DEMO_FLEET.length);
  expect((await other.get(`/api/drones/${theirs.id}`)).status).toBe(200);
});

test('the command adds the account, then refuses until told to reset', async () => {
  expect(await runSeed()).toMatchObject({
    code: 0,
    output: expect.stringContaining('Log in with'),
  });

  const again = await runSeed();
  expect(again).toMatchObject({ code: 1, output: expect.stringContaining('already exists') });

  expect((await runSeed({ args: ['--reset'] })).code).toBe(0);
});

test('the command refuses to add a public password to a live site', async () => {
  const { code, output } = await runSeed({ env: { NODE_ENV: 'production' } });
  expect({ code, output }).toEqual({ code: 1, output: expect.stringContaining('production') });
  expect(await User.countDocuments()).toBe(0);
});
