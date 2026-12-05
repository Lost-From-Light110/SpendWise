import mongoose from 'mongoose';

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    passwordHash: {
      type: String,
      required: function () {
        return this.authProvider !== 'google';
      },
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: '',
      trim: true,
    },
    preferredCurrency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'INR',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true,
    },
    customCategories: {
      expense: {
        type: [String],
        default: [],
      },
      income: {
        type: [String],
        default: [],
      },
    },
    aiPrivacyConsent: {
      allowTransactionDescriptions: {
        type: Boolean,
        default: false,
      },
    },
    budgetThresholds: {
      approaching: {
        type: Number,
        default: 70,
        min: 10,
        max: 95,
      },
      nearLimit: {
        type: Number,
        default: 90,
        min: 50,
        max: 99,
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
export default User;
