import mongoose from 'mongoose';
import { SUPPORTED_CURRENCIES } from './User.js';

export const RECURRENCE_FREQUENCIES = ['weekly', 'monthly', 'quarterly', 'yearly'];

const recurringExpenseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Recurring expense title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    amountMinor: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than zero'],
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be stored as safe integer minor units',
      },
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'INR',
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    frequency: {
      type: String,
      enum: RECURRENCE_FREQUENCIES,
      required: [true, 'Recurrence frequency is required'],
    },
    nextExpectedDate: {
      type: Date,
      required: [true, 'Next expected date is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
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

recurringExpenseSchema.index({ userId: 1, isActive: 1, nextExpectedDate: 1 });

export const RecurringExpense = mongoose.model('RecurringExpense', recurringExpenseSchema);
export default RecurringExpense;
