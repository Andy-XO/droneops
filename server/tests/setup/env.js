import { randomUUID } from 'node:crypto';

// Runs before each test file. Every file gets its own database, so files can
// run at the same time.
const uri = new URL(process.env.TEST_MONGO_URI);
uri.pathname = `/test-${randomUUID()}`;

// Set before any source file loads. Values in .env never override these, so
// the tests cannot reach a real database or use a real secret.
Object.assign(process.env, {
  NODE_ENV: 'test',
  PORT: '0',
  MONGO_URI: uri.href,
  JWT_SECRET: 'a-secret-used-only-by-the-automated-tests',
  CLIENT_ORIGIN: 'http://localhost:5173',
  TRUST_PROXY: '0',
});
