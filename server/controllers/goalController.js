import mongoose from 'mongoose';
import SavingsGoal from '../models/SavingsGoal.js';
import { AppError } from '../utils/AppError.js';
import { createGoalSchema, updateGoalSchema } from '../validators/budgetGoalValidator.js';

function assertValidId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid savings goal ID.', 400);
  }
}

function enrichGoal(goal) {
  const remainingMinor = Math.max(0, goal.targetAmountMinor - goal.currentAmountMinor);
  const progressPercentage =
    goal.targetAmountMinor > 0
      ? Math.min(100, Number(((goal.currentAmountMinor / goal.targetAmountMinor) * 100).toFixed(1)))
      : 0;
  const isCompleted = goal.currentAmountMinor >= goal.targetAmountMinor;

  const nowMs = Date.now();
  const targetMs = new Date(goal.targetDate).getTime();
  const daysRemaining = Math.ceil((targetMs - nowMs) / (1000 * 60 * 60 * 24));

  return {
    ...goal,
    remainingMinor,
    progressPercentage,
    isCompleted,
    daysRemaining,
  };
}

export async function listGoals(req, res, next) {
  try {
    const currency = (req.query.currency || req.user.preferredCurrency || 'INR').toUpperCase();
    const filter = { userId: req.user._id, currency };

    const goals = await SavingsGoal.find(filter).sort({ targetDate: 1 }).lean();
    const enriched = goals.map(enrichGoal);

    const totalTargetMinor = enriched.reduce((s, g) => s + g.targetAmountMinor, 0);
    const totalSavedMinor = enriched.reduce((s, g) => s + g.currentAmountMinor, 0);
    const completedCount = enriched.filter((g) => g.isCompleted).length;
    const overallPercentage =
      totalTargetMinor > 0
        ? Math.min(100, Number(((totalSavedMinor / totalTargetMinor) * 100).toFixed(1)))
        : 0;

    res.status(200).json({
      success: true,
      data: {
        goals: enriched,
        summary: {
          goalCount: enriched.length,
          completedCount,
          totalTargetMinor,
          totalSavedMinor,
          totalRemainingMinor: Math.max(0, totalTargetMinor - totalSavedMinor),
          overallPercentage,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createGoal(req, res, next) {
  try {
    const parsed = createGoalSchema.parse(req.body);

    const goal = await SavingsGoal.create({
      ...parsed,
      userId: req.user._id,
      currency: parsed.currency || req.user.preferredCurrency || 'INR',
    });

    res.status(201).json({
      success: true,
      message: `Savings goal "${goal.name}" created.`,
      data: {
        goal: enrichGoal(goal.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateGoal(req, res, next) {
  try {
    assertValidId(req.params.id);
    const parsed = updateGoalSchema.parse(req.body);

    if (Object.keys(parsed).length === 0) {
      throw new AppError('No valid fields provided to update.', 400);
    }

    const { addAmountMinor, ...setFields } = parsed;

    const filter = { _id: req.params.id, userId: req.user._id };
    const updateOps = {};

    if (Object.keys(setFields).length > 0) {
      updateOps.$set = setFields;
    }

    if (addAmountMinor !== undefined) {
      // Atomic increment prevents lost updates under concurrent contributions
      // while ensuring the result stays within Number.MAX_SAFE_INTEGER.
      delete setFields.currentAmountMinor;
      filter.currentAmountMinor = { $lte: Number.MAX_SAFE_INTEGER - addAmountMinor };
      updateOps.$inc = { currentAmountMinor: addAmountMinor };
    }

    const updated = await SavingsGoal.findOneAndUpdate(filter, updateOps, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      const exists = await SavingsGoal.exists({ _id: req.params.id, userId: req.user._id });
      if (exists && addAmountMinor !== undefined) {
        throw new AppError('Updated saved amount exceeds safe integer range.', 400);
      }
      throw new AppError('Savings goal not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Savings goal updated successfully.',
      data: {
        goal: enrichGoal(updated.toJSON()),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteGoal(req, res, next) {
  try {
    assertValidId(req.params.id);

    const deleted = await SavingsGoal.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deleted) {
      throw new AppError('Savings goal not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Savings goal deleted successfully.',
      data: { id: deleted._id },
    });
  } catch (error) {
    next(error);
  }
}
