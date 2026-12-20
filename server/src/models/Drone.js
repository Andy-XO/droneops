import mongoose from 'mongoose';
import { hoursSinceService, hoursUntilService } from '../utils/hours.js';
import { publicJSON } from '../utils/toJSON.js';

export const DRONE_STATUSES = ['airworthy', 'maintenance_due', 'inactive'];

/**
 * Drone: the authoritative record of one airframe and its current airworthiness.
 *
 * Hours accounting:
 *   totalFlightHours   - lifetime hours, only ever increases
 *   hoursAtLastService - lifetime hours at the moment the last service closed
 *   hoursSinceService  - derived: totalFlightHours - hoursAtLastService
 *
 * The baseline approach is used instead of resetting a counter to zero so that
 * lifetime airframe hours survive every service. Lifetime hours is the figure
 * that governs airframe retirement, so destroying it would be wrong.
 */
const droneSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Drone must belong to a user'],
    },
    name: {
      type: String,
      required: [true, 'Drone name is required'],
      trim: true,
      maxlength: [100, 'Drone name cannot exceed 100 characters'],
    },
    serialNumber: {
      type: String,
      required: [true, 'Serial number is required'],
      trim: true,
      uppercase: true,
      maxlength: [50, 'Serial number cannot exceed 50 characters'],
    },
    model: {
      type: String,
      required: [true, 'Model is required'],
      trim: true,
      maxlength: [100, 'Model cannot exceed 100 characters'],
    },
    manufacturer: {
      type: String,
      required: [true, 'Manufacturer is required'],
      trim: true,
      maxlength: [100, 'Manufacturer cannot exceed 100 characters'],
    },
    batteryCount: {
      type: Number,
      required: [true, 'Battery count is required'],
      min: [0, 'Battery count cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Battery count must be a whole number',
      },
    },
    totalFlightHours: {
      type: Number,
      default: 0,
      min: [0, 'Total flight hours cannot be negative'],
    },
    maintenanceIntervalHours: {
      type: Number,
      required: [true, 'Maintenance interval is required'],
      min: [1, 'Maintenance interval must be at least 1 hour'],
    },
    hoursAtLastService: {
      type: Number,
      default: 0,
      min: [0, 'Hours at last service cannot be negative'],
    },
    status: {
      type: String,
      enum: {
        values: DRONE_STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'airworthy',
    },
  },
  {
    timestamps: true,
    toJSON: publicJSON,
  },
);

// Two organisations may hold the same serial number; one may not hold it twice.
droneSchema.index({ owner: 1, serialNumber: 1 }, { unique: true });

// Serves the fleet filter and the dashboard status breakdown.
droneSchema.index({ owner: 1, status: 1 });

// Derived, never stored: keeps a single source of truth for the service state.
// A drone populated with only a few fields has no hours to derive from.
const derived = (calculate) =>
  function () {
    return this.totalFlightHours === undefined ? undefined : calculate(this);
  };

droneSchema.virtual('hoursSinceService').get(derived(hoursSinceService));
droneSchema.virtual('hoursUntilService').get(derived(hoursUntilService));

export const Drone = mongoose.model('Drone', droneSchema);
