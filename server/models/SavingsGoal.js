import mongoose from 'mongoose';
import { SUPPORTED_CURRENCIES } from './User.js';

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Goal name is required'],
      trim: true,
      maxlength: [120, 'Goal name cannot exceed 120 characters'],
    },
    targetAmountMinor: {
      type: Number,
      required: [true, 'Target amount is required'],
      min: [1, 'Target amount must be greater than zero'],
      validate: {
        validator: Number.isSafeInteger,
        message: 'Target amount must be stored as safe integer minor units',
      },
    },
    currentAmountMinor: {
      type: Number,
      default: 0,
      min: [0, 'Saved amount cannot be negative'],
      validate: {
        validator: Number.isSafeInteger,
        message: 'Saved amount must be stored as safe integer minor units',
      },
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'INR',
    },
    targetDate: {
      type: Date,
      required: [true, 'Target date is required'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    isSample: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

savingsGoalSchema.index({ userId: 1, targetDate: 1 });

export const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);
export default SavingsGoal;
