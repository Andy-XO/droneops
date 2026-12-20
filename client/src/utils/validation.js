import { EARLIEST_YEAR } from './dates.js';

/**
 * Form rules, matching the limits the API enforces. Each rule takes the field's
 * value and all the form's values, and returns a message or undefined.
 */

const isBlank = (value) => value.trim() === '';

export const required = (value) => (isBlank(value) ? 'Required' : undefined);

export const maxLength = (max) => (value) =>
  value.trim().length > max ? `Must be ${max} characters or fewer` : undefined;

export const email = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? undefined : 'Must be a valid email address';

export const password = (value) => {
  if (value.length < 8) return 'Must be at least 8 characters';
  return new TextEncoder().encode(value).length > 72 ? 'Must be 72 bytes or fewer' : undefined;
};

// Blank passes, so that optional numbers need no special case. Pair with
// `required` when the field must be filled in.
export const numberBetween = (min, max) => (value) => {
  if (isBlank(value)) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number)) return 'Must be a number';
  if (number < min) return `Must be at least ${min}`;
  return number > max ? `Must be ${max} or less` : undefined;
};

export const wholeNumber = (value) =>
  isBlank(value) || Number.isInteger(Number(value)) ? undefined : 'Must be a whole number';

export const flightTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Must be a valid date and time';
  if (date.getFullYear() < EARLIEST_YEAR) return `Must be in ${EARLIEST_YEAR} or later`;
  return date > new Date() ? 'Cannot be in the future' : undefined;
};

/** Returns the first problem with each field, as { field: message }. */
export const validate = (values, rules) => {
  const errors = {};
  for (const [field, checks] of Object.entries(rules)) {
    for (const check of checks) {
      const message = check(values[field], values);
      if (message) {
        errors[field] = message;
        break;
      }
    }
  }
  return errors;
};
