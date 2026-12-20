import { z } from 'zod';

// MongoDB refuses a search that contains the null character, and no one can type it.
const NULL_CHARACTER = '\0';
const isPlainText = (value) => !value.includes(NULL_CHARACTER);
const NOT_PLAIN_TEXT = 'Contains a character that cannot be used';

export const text = (max) =>
  z
    .string({ error: ({ input }) => (input === undefined ? 'Required' : 'Must be text') })
    .trim()
    .min(1, 'Required')
    .max(max, `Must be ${max} characters or fewer`)
    .refine(isPlainText, NOT_PLAIN_TEXT);

export const optionalText = (max) =>
  z
    .string({ error: 'Must be text' })
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .refine(isPlainText, NOT_PLAIN_TEXT)
    .default('');

export const number = () =>
  z.number({ error: ({ input }) => (input === undefined ? 'Required' : 'Must be a number') });

export const objectId = z
  .string({ error: 'Must be a valid id' })
  .regex(/^[0-9a-f]{24}$/i, 'Must be a valid id');

export const idParams = z.object({ id: objectId });

const countUpTo = (max) =>
  z.coerce
    .number({ error: 'Must be a number' })
    .int('Must be a whole number')
    .min(1, 'Must be 1 or more')
    .max(max, `Must be ${max} or less`);

export const pagination = {
  page: countUpTo(100_000).default(1),
  limit: countUpTo(100).default(20),
};

/**
 * Accepts a whitelist of fields, each optionally prefixed with "-" for
 * descending, and returns a MongoDB sort. _id breaks ties so that rows with
 * equal values cannot repeat or vanish between pages.
 */
export const sortBy = (fields, fallback) =>
  z
    .enum(
      fields.flatMap((field) => [field, `-${field}`]),
      { error: `Must be one of: ${fields.join(', ')} (prefix with - for descending)` },
    )
    .default(fallback)
    .transform((value) => {
      const direction = value.startsWith('-') ? -1 : 1;
      return { [value.replace(/^-/, '')]: direction, _id: direction };
    });
