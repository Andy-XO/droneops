import mongoose from 'mongoose';
import { publicJSON } from '../utils/toJSON.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    // Excluded from queries by default; login asks for it explicitly.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, toJSON: publicJSON },
);

export const User = mongoose.model('User', userSchema);
