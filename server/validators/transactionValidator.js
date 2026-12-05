import { z } from 'zod';
import { PAYMENT_METHODS, TRANSACTION_TYPES } from '../models/Transaction.js';
import { SUPPORTED_CURRENCIES } from '../models/User.js';
import { majorToMinor } from '../utils/money.js';

const amountMinorSchema = z
  .number({ invalid_type_error: 'amountMinor must be a safe integer' })
  .int('amountMinor must be a safe integer')
  .min(0, 'Amount cannot be negative')
  .refine(Number.isSafeInteger, 'amountMinor must be a safe integer');

const amountMajorSchema = z.union([z.string(), z.number()]).transform((val, ctx) => {
  try {
    return majorToMinor(val);
  } catch (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err.message,
    });
    return z.NEVER;
  }
});

const dateSchema = z
  .union([z.string(), z.date()])
  .transform((val) => new Date(val))
  .refine((d) => !Number.isNaN(d.getTime()), 'Please provide a valid transaction date');

export const createTransactionSchema = z
  .object({
    title: z
      .string({ required_error: 'Transaction title is required' })
      .trim()
      .min(1, 'Transaction title is required')
      .max(120, 'Title cannot exceed 120 characters'),
    amountMinor: amountMinorSchema.optional(),
    amount: amountMajorSchema.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    type: z.enum(TRANSACTION_TYPES, {
      required_error: 'Transaction type must be income or expense',
    }),
    category: z
      .string({ required_error: 'Category is required' })
      .trim()
      .min(1, 'Category is required')
      .max(60, 'Category cannot exceed 60 characters'),
    description: z.string().trim().max(500).optional().default(''),
    transactionDate: dateSchema,
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default('UPI'),
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .strict()
  .refine((data) => data.amountMinor !== undefined || data.amount !== undefined, {
    message: 'Either amount or amountMinor is required',
    path: ['amount'],
  })
  .transform((data) => ({
    title: data.title,
    amountMinor: data.amountMinor !== undefined ? data.amountMinor : data.amount,
    currency: data.currency,
    type: data.type,
    category: data.category,
    description: data.description,
    transactionDate: data.transactionDate,
    paymentMethod: data.paymentMethod,
    notes: data.notes,
  }));

export const updateTransactionSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    amountMinor: amountMinorSchema.optional(),
    amount: amountMajorSchema.optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    type: z.enum(TRANSACTION_TYPES).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    description: z.string().trim().max(500).optional(),
    transactionDate: dateSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()
  .transform((data) => {
    const out = { ...data };
    if (out.amountMinor === undefined && out.amount !== undefined) {
      out.amountMinor = out.amount;
    }
    delete out.amount;
    return out;
  });

export const listTransactionsQuerySchema = z.object({
  search: z.string().trim().optional(),
  type: z.enum(['all', ...TRANSACTION_TYPES]).optional().default('all'),
  category: z.string().trim().optional(),
  paymentMethod: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  sortBy: z
    .enum(['transactionDate', 'amountMinor', 'title', 'category', 'createdAt'])
    .optional()
    .default('transactionDate'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(15),
});

export const customCategorySchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    name: z
      .string({ required_error: 'Category name is required' })
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(40, 'Category name cannot exceed 40 characters'),
  })
  .strict();
