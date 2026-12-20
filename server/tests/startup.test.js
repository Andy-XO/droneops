import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@jest/globals';

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));

/** Starts the real server in its own process and collects what it prints. */
const startServer = (env) => {
  const child = spawn(process.execPath, [SERVER], { env: { ...process.env, ...env } });
  const run = { child, output: '', exited: once(child, 'exit') };
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      run.output += chunk;
    });
  }
  return run;
};

const runUntilExit = async (env) => {
  const run = startServer(env);
  const [code] = await run.exited;
  return { code, output: run.output };
};

test('starts, connects and answers requests', async () => {
  const run = startServer();
  try {
    while (!run.output.includes('listening')) await once(run.child.stdout, 'data');
    const [address] = run.output.match(/http:\/\/localhost:\d+/);
    expect((await fetch(`${address}/api/health`)).status).toBe(200);
  } finally {
    run.child.kill();
    await run.exited;
  }
});

test('refuses to start on bad settings, naming them without printing their values', async () => {
  const { code, output } = await runUntilExit({
    MONGO_URI: 'mongodb://<username>:hunter2@host/droneops',
    JWT_SECRET: 'too-short',
  });
  expect(code).toBe(1);
  expect(output).toContain('MONGO_URI still contains a <placeholder>');
  expect(output).toContain('JWT_SECRET must be at least 32 characters');
  expect(output).not.toMatch(/hunter2|too-short/);
});

test('refuses to start when the database rejects the login', async () => {
  const uri = new URL(process.env.TEST_MONGO_URI);
  uri.username = 'nobody';
  uri.password = 'hunter2';

  const { code, output } = await runUntilExit({ MONGO_URI: uri.href });
  expect(code).toBe(1);
  expect(output).toMatch(/Failed to start: .*auth/i);
  expect(output).not.toContain('hunter2');
});
