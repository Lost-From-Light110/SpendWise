import { z } from 'zod';
import { RECURRENCE_FREQUENCIES } from '../models/RecurringExpense.js';
import { SUPPORTED_CURRENCIES } from '../models/User.js';
import { majorToMinor } from '../utils/money.js';

const positiveMinorSchema = z
  .number({ invalid_type_error: 'Amount must be a safe integer' })
  .int('Amount must be a safe integer')
  .min(1, 'Amount must be greater than zero')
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

const dateSchema = z
  .union([z.string(), z.date()])
  .transform((v) => new Date(v))
  .refine((d) => !Number.isNaN(d.getTime()), 'Please provide a valid next expected date');

export const createRecurringSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(120),
    amountMinor: positiveMinorSchema.optional(),
    amount: positiveMajorToMinor.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    category: z.string().trim().min(1, 'Category is required').max(60),
    frequency: z.enum(RECURRENCE_FREQUENCIES),
    nextExpectedDate: dateSchema,
    isActive: z.boolean().optional().default(true),
  })
  .strict()
  .refine((d) => d.amountMinor !== undefined || d.amount !== undefined, {
    message: 'Amount is required',
    path: ['amount'],
  })
  .transform((d) => ({
    title: d.title,
    amountMinor: d.amountMinor !== undefined ? d.amountMinor : d.amount,
    currency: d.currency,
    category: d.category,
    frequency: d.frequency,
    nextExpectedDate: d.nextExpectedDate,
    isActive: d.isActive,
  }));

export const updateRecurringSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    amountMinor: positiveMinorSchema.optional(),
    amount: positiveMajorToMinor.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    frequency: z.enum(RECURRENCE_FREQUENCIES).optional(),
    nextExpectedDate: dateSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .transform((d) => {
    const out = { ...d };
    if (out.amountMinor === undefined && out.amount !== undefined) {
      out.amountMinor = out.amount;
    }
    delete out.amount;
    return out;
  });
