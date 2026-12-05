import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  getUserCategories,
  PREDEFINED_EXPENSE_CATEGORIES,
  PREDEFINED_INCOME_CATEGORIES,
} from '../utils/categories.js';
import { customCategorySchema } from '../validators/transactionValidator.js';

export function listCategories(req, res) {
  res.status(200).json({
    success: true,
    data: getUserCategories(req.user),
  });
}

export async function addCustomCategory(req, res, next) {
  try {
    const { type, name } = customCategorySchema.parse(req.body);
    const predefined =
      type === 'expense' ? PREDEFINED_EXPENSE_CATEGORIES : PREDEFINED_INCOME_CATEGORIES;
    const existingCustom = req.user.customCategories?.[type] || [];

    const allExisting = [...predefined, ...existingCustom].map((c) => c.toLowerCase());
    if (allExisting.includes(name.toLowerCase())) {
      throw new AppError(`Category "${name}" already exists.`, 409);
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $addToSet: { [`customCategories.${type}`]: name } },
      { new: true }
    );

    res.status(201).json({
      success: true,
      message: `Custom ${type} category "${name}" added.`,
      data: getUserCategories(updatedUser),
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteCustomCategory(req, res, next) {
  try {
    const { type, name } = customCategorySchema.parse(req.body);

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { [`customCategories.${type}`]: name } },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: `Custom ${type} category "${name}" removed.`,
      data: getUserCategories(updatedUser),
    });
  } catch (error) {
    next(error);
  }
}
