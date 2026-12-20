import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// Found from this file, so the server can be started from any folder.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(5000),
  MONGO_URI: z
    .string({ error: 'is missing' })
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://')
    .refine((uri) => !/[<>]/.test(uri), 'still contains a <placeholder>'),
  JWT_SECRET: z.string({ error: 'is missing' }).min(32, 'must be at least 32 characters'),
  CLIENT_ORIGIN: z
    .url('must be a full URL')
    .default('http://localhost:5173')
    .transform((url) => new URL(url).origin),
  // How many reverse proxies sit in front of the server. Left at 0, a client
  // cannot dodge the rate limit by forging an X-Forwarded-For header.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const loadEnv = () => {
  const result = envSchema.safeParse(process.env);
  if (result.success) return result.data;

  // Names and reasons only. Printing values would put secrets in the logs.
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')} ${i.message}`);
  throw new Error(`Invalid environment. Check server/.env:\n${problems.join('\n')}`);
};

export const env = loadEnv();
export const isProduction = env.NODE_ENV === 'production';
