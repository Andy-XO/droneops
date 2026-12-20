import mongoose from 'mongoose';
import { publicJSON } from '../utils/toJSON.js';

export const TASK_STATUSES = ['pending', 'completed'];
export const TASK_REASONS = ['interval_reached', 'opening_hours', 'interval_changed'];

/**
 * MaintenanceTask: one service event, from automatic trigger to closure.
 *
 * triggeredAtHours snapshots lifetime hours at the moment the task was raised.
 * Without it a completed task tells you nothing about when it was actually due,
 * because the drone keeps accumulating hours afterwards.
 */
const maintenanceTaskSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Maintenance task must belong to a user'],
    },
    drone: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Drone',
      required: [true, 'Maintenance task must reference a drone'],
    },
    status: {
      type: String,
      enum: {
        values: TASK_STATUSES,
        message: '{VALUE} is not a valid maintenance status',
      },
      default: 'pending',
    },
    triggeredAtHours: {
      type: Number,
      required: [true, 'Triggered-at hours is required'],
      min: [0, 'Triggered-at hours cannot be negative'],
    },
    reason: {
      type: String,
      enum: {
        values: TASK_REASONS,
        message: '{VALUE} is not a valid maintenance reason',
      },
      required: [true, 'Maintenance reason is required'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    completedAt: { type: Date, default: null },
    completedBy: {
      type: String,
      trim: true,
      maxlength: [100, 'Completed-by cannot exceed 100 characters'],
      default: '',
    },
  },
  { timestamps: true, toJSON: publicJSON },
);

/**
 * At most ONE pending task per drone, enforced by MongoDB rather than by an
 * application-level findOne check.
 *
 * partialFilterExpression limits the uniqueness rule to documents where
 * status is 'pending', so a drone may accumulate any number of completed
 * tasks over its life but can never hold two open ones. An application check
 * (findOne, then insert) has a window between the read and the write in which
 * a second concurrent request also reads "none found" and also inserts.
 * The index closes that window because the constraint is evaluated at write time.
 */
maintenanceTaskSchema.index(
  { drone: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);

maintenanceTaskSchema.index({ owner: 1, status: 1, createdAt: -1 });

export const MaintenanceTask = mongoose.model('MaintenanceTask', maintenanceTaskSchema);
