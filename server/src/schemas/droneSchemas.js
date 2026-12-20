import { z } from 'zod';
import { DRONE_STATUSES } from '../models/Drone.js';
import { roundHours } from '../utils/hours.js';
import { number, optionalText, pagination, sortBy, text } from './common.js';

const MAX_HOURS = 100_000;
const MAX_BATTERIES = 1000;

const batteryCount = number()
  .int('Must be a whole number')
  .min(0, 'Cannot be negative')
  .max(MAX_BATTERIES, `Must be ${MAX_BATTERIES} or less`);
const interval = number()
  .min(1, 'Must be at least 1 hour')
  .max(MAX_HOURS, `Must be ${MAX_HOURS} hours or less`)
  .transform(roundHours);
const openingHours = number()
  .min(0, 'Cannot be negative')
  .max(MAX_HOURS, `Must be ${MAX_HOURS} hours or less`)
  .transform(roundHours)
  .default(0);

const details = {
  name: text(100),
  model: text(100),
  manufacturer: text(100),
  batteryCount,
  maintenanceIntervalHours: interval,
};

// Opening hours are accepted here and nowhere else. After registration, hours
// change only through flights and services, so the record cannot be falsified.
export const createDroneBody = z
  .object({
    ...details,
    serialNumber: text(50).toUpperCase(),
    totalFlightHours: openingHours,
    hoursAtLastService: openingHours,
  })
  // Negative totals are reported on their own field, so they are not repeated here.
  .refine((drone) => drone.hoursAtLastService <= Math.max(0, drone.totalFlightHours), {
    path: ['hoursAtLastService'],
    message: 'Cannot be more than total flight hours',
  });

export const updateDroneBody = z
  .object({
    ...details,
    // maintenance_due is set by the system when the interval is reached.
    status: z.enum(['airworthy', 'inactive'], { error: 'Must be airworthy or inactive' }),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'No editable fields were provided');

export const listDronesQuery = z.object({
  ...pagination,
  search: optionalText(100),
  status: z
    .enum(DRONE_STATUSES, { error: `Must be one of: ${DRONE_STATUSES.join(', ')}` })
    .optional(),
  sort: sortBy(
    ['name', 'serialNumber', 'createdAt', 'totalFlightHours', 'hoursUntilService'],
    '-createdAt',
  ),
});
