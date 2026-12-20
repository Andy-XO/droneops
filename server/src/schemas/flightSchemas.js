import { z } from 'zod';
import { EARLIEST_FLIGHT, isNotFuture } from '../utils/dates.js';
import { roundHours } from '../utils/hours.js';
import { number, objectId, optionalText, pagination, sortBy, text } from './common.js';

const MAX_FLIGHT_HOURS = 24;

// A bare date is ambiguous for "not in the future": early on the 21st in India
// it is still the 20th in UTC. Requiring a time zone removes the guesswork.
const flightDate = z.iso
  .datetime({ offset: true, error: 'Must be an ISO date and time with a time zone' })
  .transform((value) => new Date(value))
  .refine((date) => date >= EARLIEST_FLIGHT, 'Must be in 2000 or later')
  .refine(isNotFuture, 'Cannot be in the future');

export const createFlightBody = z
  .object({
    drone: objectId,
    submissionId: z.uuid().toLowerCase().optional(),
    // 0.01 is the smallest value that survives rounding; less would add no hours.
    durationHours: number()
      .min(0.01, 'Must be at least 0.01 hours')
      .max(MAX_FLIGHT_HOURS, `Must be ${MAX_FLIGHT_HOURS} hours or less`)
      .transform(roundHours),
    flightDate: flightDate.optional(),
    location: text(200),
    pilotName: text(100),
    payload: optionalText(200),
    notes: optionalText(500),
  })
  .refine(({ submissionId, flightDate }) => !submissionId || flightDate !== undefined, {
    path: ['flightDate'],
    message: 'Required when a submission ID is provided',
  })
  .transform((details) => ({ ...details, flightDate: details.flightDate ?? new Date() }));

/** A bare date covers the whole UTC day; a full timestamp is used as given. */
const dateBound = (timeOfDay) =>
  z
    .union([z.iso.date(), z.iso.datetime({ offset: true })], { error: 'Must be a valid date' })
    .transform((value) => new Date(value.includes('T') ? value : `${value}T${timeOfDay}Z`))
    .optional();

export const listFlightsQuery = z
  .object({
    ...pagination,
    drone: objectId.optional(),
    from: dateBound('00:00:00.000'),
    to: dateBound('23:59:59.999'),
    sort: sortBy(['flightDate', 'durationHours'], '-flightDate'),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['from'],
    message: 'Cannot be later than the end date',
  });
