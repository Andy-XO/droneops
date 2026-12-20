import { afterEach, describe, expect, jest, test } from '@jest/globals';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { Drone } from '../src/models/Drone.js';
import { User } from '../src/models/User.js';
import { expectError, signUp, visitor } from './helpers.js';

describe('malformed requests', () => {
  const postRaw = (body) =>
    visitor().post('/api/auth/login').set('Content-Type', 'application/json').send(body);

  test('a body that is not JSON', async () => {
    expectError(await postRaw('{bad json'), 400, 'INVALID_JSON');
  });

  test('a body that is too large', async () => {
    const body = JSON.stringify({ email: 'x'.repeat(101 * 1024) });
    expectError(await postRaw(body), 413, 'PAYLOAD_TOO_LARGE');
  });

  test('a broken escape in the address', async () => {
    const agent = await signUp();
    expectError(await agent.get('/api/drones/%E0%A4%A'), 400, 'BAD_REQUEST');
  });

  test('an unknown address', async () => {
    expectError(await visitor().get('/api/nope'), 404, 'ROUTE_NOT_FOUND');
    expectError(await visitor().get('/nope'), 404, 'ROUTE_NOT_FOUND');
  });
});

describe('failures inside the server', () => {
  const failWith = async (error) => {
    const agent = await signUp();
    jest.spyOn(Drone, 'aggregate').mockRejectedValue(error);
    return agent.get('/api/drones');
  };

  test('an unexpected error is logged but its message is never sent', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await failWith(new Error('secret-host.example refused'));

    expectError(res, 500, 'INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('secret-host');
    expect(log).toHaveBeenCalled();
  });

  test('a connection lost mid-request becomes a 503', async () => {
    const error = Object.assign(new Error('socket closed'), { name: 'MongoNetworkError' });
    expectError(await failWith(error), 503, 'DATABASE_UNAVAILABLE');
  });

  // Request validation normally catches these two before Mongoose does.
  test('a Mongoose validation error becomes a 400 naming the field', async () => {
    const invalid = new User({ name: 'A', email: 'a@example.com' });
    const res = await failWith(await invalid.validate().catch((err) => err));
    expectError(res, 400, 'VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('passwordHash');
  });

  test('a Mongoose cast error becomes a 400', async () => {
    const error = new mongoose.Error.CastError('ObjectId', 'nope', '_id');
    expectError(await failWith(error), 400, 'INVALID_ID');
  });
});

describe('when the database is down', () => {
  afterEach(() => connectDB());

  test('requests get a 503 at once and health reports the outage', async () => {
    const agent = await signUp();
    expect((await agent.get('/api/health')).body.data).toMatchObject({ database: 'connected' });

    await mongoose.disconnect();

    expectError(await agent.get('/api/drones'), 503, 'DATABASE_UNAVAILABLE');
    const health = await agent.get('/api/health');
    expect(health.status).toBe(503);
    expect(health.body.data).toMatchObject({ status: 'degraded', database: 'unavailable' });
  });
});
