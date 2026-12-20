import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { expectError } from './helpers.js';

const CACHE = fileURLToPath(new URL('../node_modules/.cache/', import.meta.url));
let clientDir;
let app;

beforeAll(async () => {
  clientDir = await mkdtemp(join(CACHE, 'client-'));
  await mkdir(join(clientDir, 'assets'));
  await writeFile(join(clientDir, 'index.html'), '<title>DroneOps</title>');
  await writeFile(join(clientDir, 'assets', 'index-abc.js'), '// app');
  app = createApp({ clientDir });
});

afterAll(() => rm(clientDir, { recursive: true, force: true }));

test.each(['/', '/fleet', '/fleet/507f1f77bcf86cd799439011?view=board'])(
  'GET %s shows the app',
  async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>DroneOps</title>');
  },
);

test('built files are cached for good, the page that names them is not', async () => {
  const asset = await request(app).get('/assets/index-abc.js');
  expect(asset.headers['cache-control']).toMatch(/max-age=31536000, immutable/);
  expect((await request(app).get('/')).headers['cache-control']).toMatch(/max-age=0/);
});

test('missing files and unknown API addresses are errors, not the app', async () => {
  expect((await request(app).get('/assets/index-old.js')).status).toBe(404);
  expectError(await request(app).get('/api/nope'), 404, 'ROUTE_NOT_FOUND');
  expectError(await request(app).post('/fleet'), 404, 'ROUTE_NOT_FOUND');
});
