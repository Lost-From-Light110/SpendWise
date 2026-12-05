import Transaction from '../models/Transaction.js';
import {
  resolvePeriodRange,
  getDashboardSummaryData,
  getMonthlyTrendsData,
  getCategoryBreakdownData,
} from '../services/dashboardService.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const range = resolvePeriodRange(req.query.period, req.query.startDate, req.query.endDate);
    const data = await getDashboardSummaryData(req.user._id, range);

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
    const range = resolvePeriodRange(req.query.period, req.query.startDate, req.query.endDate);
    const trends = await getMonthlyTrendsData(req.user._id, range);

    res.status(200).json({
      success: true,
      data: {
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
    const range = resolvePeriodRange(req.query.period, req.query.startDate, req.query.endDate);
    const breakdown = await getCategoryBreakdownData(
      req.user._id,
      range.startDate,
      range.endDate
    );

    res.status(200).json({
      success: true,
      data: {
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

    const transactions = await Transaction.find({ userId: req.user._id })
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
