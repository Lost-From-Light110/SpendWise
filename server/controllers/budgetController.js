import mongoose from 'mongoose';
import Budget from '../models/Budget.js';
import Transaction from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';
import { createBudgetSchema, updateBudgetSchema } from '../validators/budgetGoalValidator.js';

function assertValidId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid budget ID.', 400);
  }
}

function classifyBudgetStatus(percentage, thresholds) {
  const approaching = thresholds?.approaching ?? 70;
  const nearLimit = thresholds?.nearLimit ?? 90;

  if (percentage >= 100) return 'exceeded';
  if (percentage >= nearLimit) return 'near_limit';
  if (percentage >= approaching) return 'approaching';
  return 'normal';
}

export async function listBudgets(req, res, next) {
  try {
    const now = new Date();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const year = Number(req.query.year) || now.getUTCFullYear();
    const currency = (req.query.currency || req.user.preferredCurrency || 'INR').toUpperCase();

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new AppError('Month must be an integer between 1 and 12.', 400);
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new AppError('Year must be an integer between 2000 and 2100.', 400);
    }

    const monthStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const [budgets, spendingAgg] = await Promise.all([
      Budget.find({ userId: req.user._id, month, year, currency })
        .sort({ category: 1 })
        .lean(),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            currency,
            type: 'expense',
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        {
          $group: {
            _id: '$category',
            spentMinor: { $sum: '$amountMinor' },
          },
        },
      ]),
    ]);

    const spentByCategory = new Map(spendingAgg.map((r) => [r._id, r.spentMinor]));
    const thresholds = req.user.budgetThresholds || { approaching: 70, nearLimit: 90 };

    const enriched = budgets.map((b) => {
      const spentMinor = spentByCategory.get(b.category) || 0;
      const remainingMinor = b.monthlyLimitMinor - spentMinor;
      const percentage =
        b.monthlyLimitMinor > 0
          ? Number(((spentMinor / b.monthlyLimitMinor) * 100).toFixed(1))
          : 0;
      const status = classifyBudgetStatus(percentage, thresholds);

      return {
        ...b,
        spentMinor,
        remainingMinor,
        percentage,
        status,
      };
    });

    const totalAllocatedMinor = enriched.reduce((s, b) => s + b.monthlyLimitMinor, 0);
    const totalSpentMinor = enriched.reduce((s, b) => s + b.spentMinor, 0);
    const totalRemainingMinor = totalAllocatedMinor - totalSpentMinor;
    const overallPercentage =
      totalAllocatedMinor > 0
        ? Number(((totalSpentMinor / totalAllocatedMinor) * 100).toFixed(1))
        : 0;

    const alerts = enriched
      .filter((b) => b.status !== 'normal')
      .map((b) => ({
        budgetId: b._id,
        category: b.category,
        status: b.status,
        percentage: b.percentage,
        message:
          b.status === 'exceeded'
            ? `${b.category} budget exceeded (${b.percentage}% used).`
            : b.status === 'near_limit'
              ? `${b.category} budget is near its limit (${b.percentage}% used).`
              : `${b.category} budget is approaching its limit (${b.percentage}% used).`,
      }));

    res.status(200).json({
      success: true,
      data: {
        month,
        year,
        currency,
        thresholds,
        budgets: enriched,
        summary: {
          budgetCount: enriched.length,
          totalAllocatedMinor,
          totalSpentMinor,
          totalRemainingMinor,
          overallPercentage,
        },
        alerts,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createBudget(req, res, next) {
  try {
    const parsed = createBudgetSchema.parse(req.body);

    const budget = await Budget.create({
      ...parsed,
      userId: req.user._id,
      currency: parsed.currency || req.user.preferredCurrency || 'INR',
    });

    res.status(201).json({
      success: true,
      message: `Budget created for ${budget.category}.`,
      data: {
        budget: budget.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateBudget(req, res, next) {
  try {
    assertValidId(req.params.id);
    const parsed = updateBudgetSchema.parse(req.body);

    if (Object.keys(parsed).length === 0) {
      throw new AppError('No valid fields provided to update.', 400);
    }

    const budget = await Budget.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: parsed },
      { new: true, runValidators: true }
    );

    if (!budget) {
      throw new AppError('Budget not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Budget updated successfully.',
      data: {
        budget: budget.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteBudget(req, res, next) {
  try {
    assertValidId(req.params.id);

    const deleted = await Budget.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deleted) {
      throw new AppError('Budget not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Budget deleted successfully.',
      data: { id: deleted._id },
    });
  } catch (error) {
    next(error);
  }
}
