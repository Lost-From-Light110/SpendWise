import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../models/User.js';

export const registerSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name cannot exceed 80 characters'),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Please enter a valid email address'),
    password: z
      .string({ required_error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

export const googleAuthSchema = z
  .object({
    credential: z
      .string({ required_error: 'Google credential token is required' })
      .trim()
      .min(10, 'Invalid Google credential token'),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    preferredCurrency: z.enum(SUPPORTED_CURRENCIES).optional(),
    timezone: z.string().trim().min(2).max(60).optional(),
    aiPrivacyConsent: z
      .object({
        allowTransactionDescriptions: z.boolean(),
      })
      .optional(),
    budgetThresholds: z
      .object({
        approaching: z.number().int().min(10).max(95),
        nearLimit: z.number().int().min(50).max(99),
      })
      .refine((v) => v.approaching < v.nearLimit, {
        message: 'Approaching threshold must be lower than near-limit threshold',
      })
      .optional(),
  })
  .strict();
