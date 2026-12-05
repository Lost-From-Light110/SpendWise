import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../models/User.js';
import { majorToMinor } from '../utils/money.js';

const positiveMinorSchema = z
  .number({ invalid_type_error: 'Amount must be a safe integer' })
  .int('Amount must be a safe integer')
  .min(1, 'Amount must be greater than zero')
  .refine(Number.isSafeInteger, 'Amount must be a safe integer');

const nonNegativeMinorSchema = z
  .number({ invalid_type_error: 'Amount must be a safe integer' })
  .int('Amount must be a safe integer')
  .min(0, 'Amount cannot be negative')
  .refine(Number.isSafeInteger, 'Amount must be a safe integer');

const positiveMajorToMinor = z.union([z.string(), z.number()]).transform((val, ctx) => {
  try {
    const minor = majorToMinor(val);
    if (minor < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Amount must be greater than zero' });
      return z.NEVER;
    }
    return minor;
  } catch (err) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: err.message });
    return z.NEVER;
  }
});

const nonNegativeMajorToMinor = z.union([z.string(), z.number()]).transform((val, ctx) => {
  try {
    return majorToMinor(val);
  } catch (err) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: err.message });
    return z.NEVER;
  }
});

export const createBudgetSchema = z
  .object({
    category: z.string().trim().min(1, 'Category is required').max(60),
    monthlyLimitMinor: positiveMinorSchema.optional(),
    monthlyLimit: positiveMajorToMinor.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000).max(2100),
  })
  .strict()
  .refine((d) => d.monthlyLimitMinor !== undefined || d.monthlyLimit !== undefined, {
    message: 'Monthly limit is required',
    path: ['monthlyLimit'],
  })
  .transform((d) => ({
    category: d.category,
    monthlyLimitMinor: d.monthlyLimitMinor !== undefined ? d.monthlyLimitMinor : d.monthlyLimit,
    currency: d.currency,
    month: d.month,
    year: d.year,
  }));

export const updateBudgetSchema = z
  .object({
    category: z.string().trim().min(1).max(60).optional(),
    monthlyLimitMinor: positiveMinorSchema.optional(),
    monthlyLimit: positiveMajorToMinor.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
  })
  .strict()
  .transform((d) => {
    const out = { ...d };
    if (out.monthlyLimitMinor === undefined && out.monthlyLimit !== undefined) {
      out.monthlyLimitMinor = out.monthlyLimit;
    }
    delete out.monthlyLimit;
    return out;
  });

const dateSchema = z
  .union([z.string(), z.date()])
  .transform((v) => new Date(v))
  .refine((d) => !Number.isNaN(d.getTime()), 'Please provide a valid target date');

export const createGoalSchema = z
  .object({
    name: z.string().trim().min(1, 'Goal name is required').max(120),
    targetAmountMinor: positiveMinorSchema.optional(),
    targetAmount: positiveMajorToMinor.optional(),
    currentAmountMinor: nonNegativeMinorSchema.optional(),
    currentAmount: nonNegativeMajorToMinor.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    targetDate: dateSchema,
    description: z.string().trim().max(500).optional().default(''),
  })
  .strict()
  .refine((d) => d.targetAmountMinor !== undefined || d.targetAmount !== undefined, {
    message: 'Target amount is required',
    path: ['targetAmount'],
  })
  .transform((d) => ({
    name: d.name,
    targetAmountMinor: d.targetAmountMinor !== undefined ? d.targetAmountMinor : d.targetAmount,
    currentAmountMinor:
      d.currentAmountMinor !== undefined
        ? d.currentAmountMinor
        : d.currentAmount !== undefined
          ? d.currentAmount
          : 0,
    currency: d.currency,
    targetDate: d.targetDate,
    description: d.description,
  }));

export const updateGoalSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    targetAmountMinor: positiveMinorSchema.optional(),
    targetAmount: positiveMajorToMinor.optional(),
    currentAmountMinor: nonNegativeMinorSchema.optional(),
    currentAmount: nonNegativeMajorToMinor.optional(),
    addAmountMinor: positiveMinorSchema.optional(),
    addAmount: positiveMajorToMinor.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    targetDate: dateSchema.optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()
  .transform((d) => {
    const out = { ...d };
    if (out.targetAmountMinor === undefined && out.targetAmount !== undefined) {
      out.targetAmountMinor = out.targetAmount;
    }
    if (out.currentAmountMinor === undefined && out.currentAmount !== undefined) {
      out.currentAmountMinor = out.currentAmount;
    }
    if (out.addAmountMinor === undefined && out.addAmount !== undefined) {
      out.addAmountMinor = out.addAmount;
    }
    delete out.targetAmount;
    delete out.currentAmount;
    delete out.addAmount;
    return out;
  });
