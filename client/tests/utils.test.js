import { describe, expect, test } from 'vitest';
import { toQuery } from '../src/api/client.js';
import { planMove } from '../src/utils/airworthiness.js';
import { isDay, toLocalInput } from '../src/utils/dates.js';
import {
  email,
  maxLength,
  flightTime,
  numberBetween,
  password,
  required,
  wholeNumber,
} from '../src/utils/validation.js';

const hours = numberBetween(0.01, 24);

describe('form rules', () => {
  test.each([
    ['required', required, 'a'],
    ['maxLength at the limit, ignoring outer spaces', maxLength(3), ' abc '],
    ['email', email, ' a@b.co '],
    ['password of 8', password, '12345678'],
    ['password of 72 bytes', password, 'a'.repeat(72)],
    ['number at the minimum', hours, '0.01'],
    ['number at the maximum', hours, '24'],
    ['number left blank', hours, ''],
    ['whole number', wholeNumber, '3'],
    ['whole number left blank', wholeNumber, ''],
    ['a past date', flightTime, '2020-01-01T10:00'],
  ])('%s is accepted', (_name, rule, value) => {
    expect(rule(value)).toBeUndefined();
  });

  test.each([
    ['only spaces', required, '  '],
    ['one character too many', maxLength(3), 'abcd'],
    ['an email without a domain', email, 'a@b'],
    ['a password of 7', password, '1234567'],
    ['a password over 72 bytes in fewer characters', password, 'é'.repeat(37)],
    ['a number below the minimum', hours, '0'],
    ['a number above the maximum', hours, '24.01'],
    ['text for a number', hours, 'two'],
    ['infinity', hours, 'Infinity'],
    ['a fraction', wholeNumber, '1.5'],
    ['a future date', flightTime, '2999-01-01T10:00'],
    ['a year typed with two digits', flightTime, '0026-01-01T10:00'],
    ['a year typed with five digits', flightTime, '20266-01-01T10:00'],
  ])('%s is refused', (_name, rule, value) => {
    expect(rule(value)).toEqual(expect.any(String));
  });
});

test.each([
  ['airworthy', 'airworthy', 'none'],
  ['airworthy', 'maintenance_due', 'refused'],
  ['airworthy', 'inactive', 'status'],
  ['maintenance_due', 'airworthy', 'service'],
  ['maintenance_due', 'maintenance_due', 'none'],
  ['maintenance_due', 'inactive', 'status'],
  ['inactive', 'airworthy', 'status'],
  ['inactive', 'maintenance_due', 'refused'],
  ['inactive', 'inactive', 'none'],
])('moving a drone from %s to %s: %s', (status, target, kind) => {
  expect(planMove({ status }, target).kind).toBe(kind);
});

test.each([
  ['2024-02-29', true],
  ['2025-02-29', false],
  ['2025-13-01', false],
  ['2025-1-1', false],
  ['', false],
])('isDay(%j) is %s', (value, expected) => {
  expect(isDay(value)).toBe(expected);
});

test('toLocalInput uses the local time, padded', () => {
  expect(toLocalInput(new Date(2026, 0, 5, 9, 7))).toBe('2026-01-05T09:07');
});

test('toQuery leaves out empty values and escapes the rest', () => {
  expect(toQuery({ a: '', b: undefined, c: 0, d: 'x&y=z' })).toBe('?c=0&d=x%26y%3Dz');
  expect(toQuery({ a: '' })).toBe('');
});
