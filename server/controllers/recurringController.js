import mongoose from 'mongoose';
import RecurringExpense from '../models/RecurringExpense.js';
import { AppError } from '../utils/AppError.js';
import { estimateMonthlyMinor } from '../services/dashboardService.js';
import { detectRecurringCandidates } from '../services/recurringDetectionService.js';
import {
  createRecurringSchema,
  updateRecurringSchema,
} from '../validators/recurringValidator.js';

function assertValidId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid recurring expense ID.', 400);
  }
}

export async function listRecurring(req, res, next) {
  try {
    const currency = (req.query.currency || req.user.preferredCurrency || 'INR').toUpperCase();

    const records = await RecurringExpense.find({ userId: req.user._id, currency })
      .sort({ isActive: -1, nextExpectedDate: 1 })
      .lean();

    const enriched = records.map((item) => ({
      ...item,
      estimatedMonthlyMinor: estimateMonthlyMinor(item.amountMinor, item.frequency),
    }));

    const activeItems = enriched.filter((i) => i.isActive);
    const estimatedMonthlyMinor = activeItems.reduce((s, i) => s + i.estimatedMonthlyMinor, 0);

    const detectedCandidates = await detectRecurringCandidates(
      req.user._id,
      currency,
      records
    );

    res.status(200).json({
      success: true,
      data: {
        currency,
        recurring: enriched,
        summary: {
          activeCount: activeItems.length,
          inactiveCount: enriched.length - activeItems.length,
          estimatedMonthlyMinor,
          estimatedYearlyMinor: estimatedMonthlyMinor * 12,
        },
        detectedCandidates,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createRecurring(req, res, next) {
  try {
    const parsed = createRecurringSchema.parse(req.body);

    const record = await RecurringExpense.create({
      ...parsed,
      userId: req.user._id,
      currency: parsed.currency || req.user.preferredCurrency || 'INR',
    });

    res.status(201).json({
      success: true,
      message: `Recurring expense "${record.title}" added.`,
      data: {
        recurring: {
          ...record.toJSON(),
          estimatedMonthlyMinor: estimateMonthlyMinor(record.amountMinor, record.frequency),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateRecurring(req, res, next) {
  try {
    assertValidId(req.params.id);
    const parsed = updateRecurringSchema.parse(req.body);

    if (Object.keys(parsed).length === 0) {
      throw new AppError('No valid fields provided to update.', 400);
    }

    const updated = await RecurringExpense.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: parsed },
      { new: true, runValidators: true }
    );

    if (!updated) {
      throw new AppError('Recurring expense not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Recurring expense updated successfully.',
      data: {
        recurring: {
          ...updated.toJSON(),
          estimatedMonthlyMinor: estimateMonthlyMinor(updated.amountMinor, updated.frequency),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteRecurring(req, res, next) {
  try {
    assertValidId(req.params.id);

    const deleted = await RecurringExpense.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deleted) {
      throw new AppError('Recurring expense not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Recurring expense deleted successfully.',
      data: { id: deleted._id },
    });
  } catch (error) {
    next(error);
  }
}
