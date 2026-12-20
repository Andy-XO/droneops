import mongoose from 'mongoose';
import { EARLIEST_FLIGHT, isNotFuture } from '../utils/dates.js';
import { publicJSON } from '../utils/toJSON.js';

/**
 * Flight: the record of one completed sortie.
 *
 * Flights are append-only. There is no update or delete endpoint, which is
 * both realistic for a flight log and removes a whole class of consistency
 * problems: if a flight could be edited or deleted, every drone's
 * totalFlightHours would need to be recalculated to stay truthful.
 */
const flightSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Flight must belong to a user'],
    },
    submissionId: { type: String, select: false },
    drone: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Drone',
      required: [true, 'Flight must reference a drone'],
    },
    durationHours: {
      type: Number,
      required: [true, 'Flight duration is required'],
      validate: {
        // min: 0 would allow a zero-hour flight, which is not a flight.
        validator: (value) => value > 0,
        message: 'Flight duration must be greater than zero',
      },
    },
    flightDate: {
      type: Date,
      required: [true, 'Flight date is required'],
      default: Date.now,
      min: [EARLIEST_FLIGHT, 'Flight date must be in 2000 or later'],
      validate: {
        validator: isNotFuture,
        message: 'Flight date cannot be in the future',
      },
    },
    location: {
      type: String,
      required: [true, 'Flight location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    pilotName: {
      type: String,
      required: [true, 'Pilot name is required'],
      trim: true,
      maxlength: [100, 'Pilot name cannot exceed 100 characters'],
    },
    payload: {
      type: String,
      trim: true,
      maxlength: [200, 'Payload description cannot exceed 200 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
  },
  { timestamps: true, toJSON: publicJSON },
);

// Order matters: equality fields first, range/sort field last.
flightSchema.index({ owner: 1, drone: 1, flightDate: -1 });
flightSchema.index({ owner: 1, flightDate: -1 });
// Flights logged without a submission ID remain independent.
flightSchema.index(
  { owner: 1, submissionId: 1 },
  { unique: true, partialFilterExpression: { submissionId: { $type: 'string' } } },
);

export const Flight = mongoose.model('Flight', flightSchema);
