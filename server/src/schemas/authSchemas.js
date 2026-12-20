import { z } from 'zod';
import { text } from './common.js';

// bcrypt silently ignores everything past 72 bytes, so a longer password would
// be weaker than it looks.
const BCRYPT_MAX_BYTES = 72;

const email = text(254).toLowerCase().pipe(z.email('Must be a valid email address'));

export const registerBody = z.object({
  name: text(100),
  email,
  password: z
    .string({ error: 'Required' })
    .min(8, 'Must be at least 8 characters')
    .refine((value) => Buffer.byteLength(value) <= BCRYPT_MAX_BYTES, 'Must be 72 bytes or fewer'),
});

// Login does not repeat the password rules: a wrong password is wrong either way.
export const loginBody = z.object({
  email,
  password: z.string({ error: 'Required' }).min(1, 'Required').max(1000, 'Too long'),
});
