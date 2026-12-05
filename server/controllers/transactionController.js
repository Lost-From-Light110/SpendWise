import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';
import { calculateSummaryFromTotals, escapeRegex } from '../utils/money.js';
import {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema,
} from '../validators/transactionValidator.js';

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid transaction ID.', 400);
  }
}

export async function listTransactions(req, res, next) {
  try {
    const query = listTransactionsQuerySchema.parse(req.query);

    const filter = { userId: req.user._id };

    if (query.type && query.type !== 'all') {
      filter.type = query.type;
    }

    if (query.category && query.category !== 'all') {
      filter.category = query.category;
    }

    if (query.paymentMethod && query.paymentMethod !== 'all') {
      filter.paymentMethod = query.paymentMethod;
    }

    if (query.startDate || query.endDate) {
      filter.transactionDate = {};
      if (query.startDate) {
        const start = new Date(query.startDate);
        if (Number.isNaN(start.getTime())) {
          throw new AppError('Invalid startDate format.', 400);
        }
        start.setUTCHours(0, 0, 0, 0);
        filter.transactionDate.$gte = start;
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        if (Number.isNaN(end.getTime())) {
          throw new AppError('Invalid endDate format.', 400);
        }
        end.setUTCHours(23, 59, 59, 999);
        filter.transactionDate.$lte = end;
      }
    }

    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { category: regex },
        { notes: regex },
      ];
    }

    const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
    const sort = { [query.sortBy]: sortDirection, _id: sortDirection };
    const skip = (query.page - 1) * query.limit;

    const [transactions, total, totalsAgg] = await Promise.all([
      Transaction.find(filter).sort(sort).skip(skip).limit(query.limit).lean(),
      Transaction.countDocuments(filter),
      Transaction.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$type',
            totalMinor: { $sum: '$amountMinor' },
          },
        },
      ]),
    ]);

    let totalIncomeMinor = 0;
    let totalExpenseMinor = 0;
    for (const row of totalsAgg) {
      if (row._id === 'income') totalIncomeMinor = row.totalMinor;
      if (row._id === 'expense') totalExpenseMinor = row.totalMinor;
    }

    const summary = calculateSummaryFromTotals(totalIncomeMinor, totalExpenseMinor);

    res.status(200).json({
      success: true,
      data: {
        transactions,
        pagination: {
          total,
          page: query.page,
          limit: query.limit,
          totalPages: Math.max(1, Math.ceil(total / query.limit)),
        },
        summary,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createTransaction(req, res, next) {
  try {
    const parsed = createTransactionSchema.parse(req.body);

    const transaction = await Transaction.create({
      ...parsed,
      userId: req.user._id,
      currency: parsed.currency || req.user.preferredCurrency || 'INR',
      source: 'manual',
    });

    res.status(201).json({
      success: true,
      message: 'Transaction created successfully.',
      data: {
        transaction: transaction.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getTransactionById(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const transaction = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!transaction) {
      throw new AppError('Transaction not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: {
        transaction: transaction.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const parsed = updateTransactionSchema.parse(req.body);

    if (Object.keys(parsed).length === 0) {
      throw new AppError('No valid fields provided to update.', 400);
    }

    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: parsed },
      { new: true, runValidators: true }
    );

    if (!transaction) {
      throw new AppError('Transaction not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Transaction updated successfully.',
      data: {
        transaction: transaction.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const deleted = await Transaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deleted) {
      throw new AppError('Transaction not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully.',
      data: {
        id: deleted._id,
      },
    });
  } catch (error) {
    next(error);
  }
}
