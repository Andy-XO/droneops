import { describe, expect, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { MISSING_ID, PASSWORD, expectError, expectInvalid, signUp, visitor } from './helpers.js';

const account = (overrides) => ({
  name: 'Asha Rao',
  email: 'asha@example.com',
  password: PASSWORD,
  ...overrides,
});
const register = (overrides) => visitor().post('/api/auth/register').send(account(overrides));
const login = (email, password) => visitor().post('/api/auth/login').send({ email, password });

describe('registering', () => {
  test('creates an account and starts a session', async () => {
    const agent = visitor();
    const res = await agent.post('/api/auth/register').send(account());

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.any(String),
      name: 'Asha Rao',
      email: 'asha@example.com',
    });
    expect((await agent.get('/api/auth/me')).body.data).toEqual(res.body.data);
  });

  test('keeps the session cookie away from scripts and other sites', async () => {
    const [cookie] = (await register()).headers['set-cookie'];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  test('stores a hash, not the password', async () => {
    await register();
    const user = await User.findOne().select('+passwordHash');
    expect(user.passwordHash).toMatch(/^\$2[ab]\$/);
    expect(JSON.stringify(user)).not.toContain('passwordHash');
  });

  test('treats an email differing only by capitals and spaces as a duplicate', async () => {
    await register();
    expectError(await register({ email: '  ASHA@Example.com ' }), 409, 'EMAIL_TAKEN');
  });

  test('creates one account when the same email is submitted twice at once', async () => {
    const results = await Promise.all([register(), register()]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  test('lists every missing field', async () => {
    const res = await visitor().post('/api/auth/register').send({});
    expectInvalid(res, 'name', 'email', 'password');
  });

  test.each([
    ['an invalid email', { email: 'not-an-email' }, 'email'],
    ['a blank name', { name: '   ' }, 'name'],
    ['a 7-character password', { password: 'a'.repeat(7) }, 'password'],
    ['a password longer than bcrypt reads', { password: 'a'.repeat(73) }, 'password'],
    ['a 37-character password that takes 74 bytes', { password: 'é'.repeat(37) }, 'password'],
  ])('rejects %s', async (_name, overrides, field) => {
    expectInvalid(await register(overrides), field);
  });
});

describe('logging in', () => {
  test('accepts the right password, ignoring capitals in the email', async () => {
    await register();
    const res = await login('Asha@EXAMPLE.com', PASSWORD);
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^token=/);
  });

  test('answers a wrong password and an unknown email identically', async () => {
    await register();
    const wrongPassword = await login('asha@example.com', 'wrong-password');
    const unknownEmail = await login('nobody@example.com', PASSWORD);

    expectError(wrongPassword, 401, 'INVALID_CREDENTIALS');
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  test('rejects database operators in place of text', async () => {
    await register();
    expectInvalid(await login({ $ne: '' }, { $ne: '' }), 'email', 'password');
  });

  test('blocks further attempts once the limit is reached', async () => {
    const app = createApp({ attemptLimit: 2 });
    const attempt = () =>
      request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'wrong' });

    expectError(await attempt(), 401, 'INVALID_CREDENTIALS');
    expectError(await attempt(), 401, 'INVALID_CREDENTIALS');
    expectError(await attempt(), 429, 'RATE_LIMITED');
  });
});

test('logging out ends the session', async () => {
  const agent = await signUp();
  expect((await agent.post('/api/auth/logout')).status).toBe(204);
  expectError(await agent.get('/api/auth/me'), 401, 'UNAUTHENTICATED');
});

describe('session checks', () => {
  const withToken = (token) => visitor().get('/api/auth/me').set('Cookie', `token=${token}`);
  const sign = (subject, options) => jwt.sign({}, process.env.JWT_SECRET, { subject, ...options });
  const createUser = () => User.create({ name: 'A', email: 'a@example.com', passwordHash: 'x' });

  test.each(['/auth/me', '/drones', '/flights', '/maintenance', '/stats'])(
    'GET %s needs a login',
    async (path) => {
      expectError(await visitor().get(`/api${path}`), 401, 'UNAUTHENTICATED');
    },
  );

  test('reports an expired token separately', async () => {
    const { id } = await createUser();
    expect((await withToken(sign(id, { expiresIn: 60 }))).status).toBe(200);
    expectError(await withToken(sign(id, { expiresIn: -1 })), 401, 'TOKEN_EXPIRED');
  });

  test('rejects tokens that are forged, unsigned or nonsense', async () => {
    const { id } = await createUser();
    const forged = jwt.sign({}, 'some-other-secret-that-is-long-enough', { subject: id });
    const unsigned = jwt.sign({ sub: id }, null, { algorithm: 'none' });

    for (const token of [forged, unsigned, 'nonsense']) {
      expectError(await withToken(token), 401, 'UNAUTHENTICATED');
    }
  });

  test('rejects a valid token whose account no longer exists', async () => {
    expectError(await withToken(sign(MISSING_ID)), 401, 'UNAUTHENTICATED');
  });
});

describe('requests from other sites', () => {
  test('cannot change anything', async () => {
    const agent = await signUp();
    const res = await agent.post('/api/auth/logout').set('Origin', 'https://evil.example');
    expectError(res, 403, 'FORBIDDEN_ORIGIN');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  test('are allowed from our own client', async () => {
    const agent = await signUp();
    const res = await agent.post('/api/auth/logout').set('Origin', process.env.CLIENT_ORIGIN);
    expect(res.status).toBe(204);
  });
});
