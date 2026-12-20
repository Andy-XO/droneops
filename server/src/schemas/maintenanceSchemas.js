import { z } from 'zod';
import { TASK_STATUSES } from '../models/MaintenanceTask.js';
import { optionalText, pagination, text } from './common.js';

export const completeTaskBody = z.object({
  notes: text(500),
  completedBy: optionalText(100),
});

export const listTasksQuery = z.object({
  ...pagination,
  status: z
    .enum(TASK_STATUSES, { error: `Must be one of: ${TASK_STATUSES.join(', ')}` })
    .optional(),
});
