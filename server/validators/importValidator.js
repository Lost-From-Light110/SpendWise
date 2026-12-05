import { z } from 'zod';
import { PAYMENT_METHODS, TRANSACTION_TYPES } from '../models/Transaction.js';
import { SUPPORTED_CURRENCIES } from '../models/User.js';

const importRowSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional().default(''),
    amountMinor: z
      .number()
      .int()
      .min(1, 'Imported amount must be greater than zero')
      .refine(Number.isSafeInteger, 'amountMinor must be a safe integer'),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    type: z.enum(TRANSACTION_TYPES),
    category: z.string().trim().min(1).max(60),
    transactionDate: z
      .string()
      .transform((v) => new Date(v))
      .refine((d) => !Number.isNaN(d.getTime()), 'Invalid transaction date'),
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default('Bank Transfer'),
    notes: z.string().trim().max(1000).optional().default(''),
    importReference: z.string().trim().max(100).optional().nullable(),
  })
  .strict();

export const confirmImportSchema = z
  .object({
    transactions: z
      .array(importRowSchema)
      .min(1, 'Select at least one transaction to import')
      .max(2000, 'Cannot import more than 2000 transactions at once'),
    skipDuplicates: z.boolean().optional().default(true),
  })
  .strict();
