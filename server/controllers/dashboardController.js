import Transaction from '../models/Transaction.js';
import { SUPPORTED_CURRENCIES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  resolvePeriodRange,
  getDashboardSummaryData,
  getMonthlyTrendsData,
  getCategoryBreakdownData,
} from '../services/dashboardService.js';

function resolveCurrency(req) {
  const requested = req.query.currency;
  if (!requested) {
    return req.user.preferredCurrency || 'INR';
  }
  const upper = String(requested).trim().toUpperCase();
  if (!SUPPORTED_CURRENCIES.includes(upper)) {
    throw new AppError(`Unsupported currency: ${requested}`, 400);
  }
  return upper;
}

export async function getDashboardSummary(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const range = resolvePeriodRange(req.query.period, req.query.startDate, req.query.endDate);
    const data = await getDashboardSummaryData(req.user._id, currency, range);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDashboardTrends(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const range = resolvePeriodRange(req.query.period, req.query.startDate, req.query.endDate);
    const trends = await getMonthlyTrendsData(req.user._id, currency, range);

    res.status(200).json({
      success: true,
      data: {
        currency,
        period: {
          key: range.key,
          label: range.label,
        },
        trends,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getDashboardCategoryBreakdown(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const range = resolvePeriodRange(req.query.period, req.query.startDate, req.query.endDate);
    const breakdown = await getCategoryBreakdownData(
      req.user._id,
      currency,
      range.startDate,
      range.endDate
    );

    res.status(200).json({
      success: true,
      data: {
        currency,
        period: {
          key: range.key,
          label: range.label,
        },
        ...breakdown,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getRecentTransactions(req, res, next) {
  try {
    const requestedLimit = Number(req.query.limit) || 6;
    const limit = Math.min(20, Math.max(1, Math.trunc(requestedLimit)));

    const filter = { userId: req.user._id };
    if (req.query.currency) {
      filter.currency = resolveCurrency(req);
    }

    const transactions = await Transaction.find(filter)
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      data: {
        transactions,
      },
    });
  } catch (error) {
    next(error);
  }
}
