import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import SavingsGoal from '../models/SavingsGoal.js';
import RecurringExpense from '../models/RecurringExpense.js';
import { AppError } from '../utils/AppError.js';
import { calculateSummaryFromTotals } from '../utils/money.js';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Resolves a reporting period key into exact UTC start/end boundaries,
 * a human-readable label, and a matching previous comparison window.
 */
export function resolvePeriodRange(period = 'current_month', startDateParam, endDateParam) {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();

  let startDate;
  let endDate;
  let prevStartDate;
  let prevEndDate;
  let label;

  switch (period) {
    case 'previous_month': {
      startDate = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
      prevStartDate = new Date(Date.UTC(y, m - 2, 1, 0, 0, 0, 0));
      prevEndDate = new Date(Date.UTC(y, m - 1, 0, 23, 59, 59, 999));
      label = `${MONTH_NAMES[startDate.getUTCMonth()]} ${startDate.getUTCFullYear()}`;
      break;
    }
    case 'last_3_months': {
      startDate = new Date(Date.UTC(y, m - 2, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      prevStartDate = new Date(Date.UTC(y, m - 5, 1, 0, 0, 0, 0));
      prevEndDate = new Date(Date.UTC(y, m - 2, 0, 23, 59, 59, 999));
      label = 'Last 3 Months';
      break;
    }
    case 'last_6_months': {
      startDate = new Date(Date.UTC(y, m - 5, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      prevStartDate = new Date(Date.UTC(y, m - 11, 1, 0, 0, 0, 0));
      prevEndDate = new Date(Date.UTC(y, m - 5, 0, 23, 59, 59, 999));
      label = 'Last 6 Months';
      break;
    }
    case 'last_12_months': {
      startDate = new Date(Date.UTC(y, m - 11, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      prevStartDate = new Date(Date.UTC(y, m - 23, 1, 0, 0, 0, 0));
      prevEndDate = new Date(Date.UTC(y, m - 11, 0, 23, 59, 59, 999));
      label = 'Last 12 Months';
      break;
    }
    case 'custom': {
      if (!startDateParam || !endDateParam) {
        throw new AppError('startDate and endDate are required for custom period.', 400);
      }
      startDate = new Date(startDateParam);
      endDate = new Date(endDateParam);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        throw new AppError('Invalid custom date range.', 400);
      }
      startDate.setUTCHours(0, 0, 0, 0);
      endDate.setUTCHours(23, 59, 59, 999);
      if (startDate > endDate) {
        throw new AppError('startDate cannot be after endDate.', 400);
      }
      const durationMs = endDate.getTime() - startDate.getTime() + 1;
      prevEndDate = new Date(startDate.getTime() - 1);
      prevStartDate = new Date(prevEndDate.getTime() - durationMs + 1);
      label = `${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`;
      break;
    }
    case 'current_month':
    default: {
      startDate = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      prevStartDate = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
      prevEndDate = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
      label = `${MONTH_NAMES[m]} ${y}`;
      period = 'current_month';
      break;
    }
  }

  return {
    key: period,
    label,
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
  };
}

/**
 * Converts a recurring expense amount into an estimated monthly minor-unit cost.
 */
export function estimateMonthlyMinor(amountMinor, frequency) {
  switch (frequency) {
    case 'weekly':
      return Math.round((amountMinor * 52) / 12);
    case 'quarterly':
      return Math.round(amountMinor / 3);
    case 'yearly':
      return Math.round(amountMinor / 12);
    case 'monthly':
    default:
      return amountMinor;
  }
}

async function aggregateTotalsForWindow(userId, currency, startDate, endDate) {
  const rows = await Transaction.aggregate([
    {
      $match: {
        userId,
        currency,
        transactionDate: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: '$type',
        totalMinor: { $sum: '$amountMinor' },
        count: { $sum: 1 },
      },
    },
  ]);

  let totalIncomeMinor = 0;
  let totalExpenseMinor = 0;
  let transactionCount = 0;

  for (const row of rows) {
    transactionCount += row.count;
    if (row._id === 'income') totalIncomeMinor = row.totalMinor;
    if (row._id === 'expense') totalExpenseMinor = row.totalMinor;
  }

  return {
    ...calculateSummaryFromTotals(totalIncomeMinor, totalExpenseMinor),
    transactionCount,
  };
}

export async function getCategoryBreakdownData(userId, currency, startDate, endDate) {
  const rows = await Transaction.aggregate([
    {
      $match: {
        userId,
        currency,
        type: 'expense',
        transactionDate: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: '$category',
        amountMinor: { $sum: '$amountMinor' },
        count: { $sum: 1 },
      },
    },
    { $sort: { amountMinor: -1 } },
  ]);

  const totalExpenseMinor = rows.reduce((sum, r) => sum + r.amountMinor, 0);

  const categories = rows.map((row) => ({
    category: row._id,
    amountMinor: row.amountMinor,
    count: row.count,
    percentage:
      totalExpenseMinor > 0
        ? Number(((row.amountMinor / totalExpenseMinor) * 100).toFixed(1))
        : 0,
  }));

  return {
    totalExpenseMinor,
    categories,
  };
}

export async function getMonthlyTrendsData(userId, currency, range) {
  // Always show at least 6 months of trend context when viewing a single month
  let trendStart = range.startDate;
  const trendEnd = range.endDate;

  if (range.key === 'current_month' || range.key === 'previous_month') {
    trendStart = new Date(
      Date.UTC(trendEnd.getUTCFullYear(), trendEnd.getUTCMonth() - 5, 1, 0, 0, 0, 0)
    );
  }

  const rows = await Transaction.aggregate([
    {
      $match: {
        userId,
        currency,
        transactionDate: { $gte: trendStart, $lte: trendEnd },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          type: '$type',
        },
        totalMinor: { $sum: '$amountMinor' },
      },
    },
  ]);

  // Build ordered month buckets covering the entire window
  const bucketMap = new Map();
  const cursor = new Date(Date.UTC(trendStart.getUTCFullYear(), trendStart.getUTCMonth(), 1));
  const endMonth = new Date(Date.UTC(trendEnd.getUTCFullYear(), trendEnd.getUTCMonth(), 1));

  while (cursor <= endMonth) {
    const yr = cursor.getUTCFullYear();
    const mo = cursor.getUTCMonth() + 1;
    const key = `${yr}-${String(mo).padStart(2, '0')}`;
    bucketMap.set(key, {
      monthKey: key,
      label: `${MONTH_NAMES[mo - 1]} ${String(yr).slice(-2)}`,
      incomeMinor: 0,
      expenseMinor: 0,
      netSavingsMinor: 0,
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  for (const row of rows) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    if (row._id.type === 'income') bucket.incomeMinor = row.totalMinor;
    if (row._id.type === 'expense') bucket.expenseMinor = row.totalMinor;
  }

  const trends = Array.from(bucketMap.values()).map((b) => ({
    ...b,
    netSavingsMinor: b.incomeMinor - b.expenseMinor,
  }));

  return trends;
}

export async function getDashboardSummaryData(userId, currency, range) {
  const targetYear = range.endDate.getUTCFullYear();
  const targetMonth = range.endDate.getUTCMonth() + 1;

  // Month boundaries for budget tracking (budgets are monthly)
  const budgetMonthStart = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0, 0));
  const budgetMonthEnd = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

  const [
    totals,
    previousTotals,
    currentBreakdown,
    previousBreakdown,
    budgets,
    budgetMonthSpending,
    goalTotalsAgg,
    topGoals,
    recurringRecords,
    distinctCurrencies,
  ] = await Promise.all([
    aggregateTotalsForWindow(userId, currency, range.startDate, range.endDate),
    aggregateTotalsForWindow(userId, currency, range.prevStartDate, range.prevEndDate),
    getCategoryBreakdownData(userId, currency, range.startDate, range.endDate),
    getCategoryBreakdownData(userId, currency, range.prevStartDate, range.prevEndDate),
    Budget.find({ userId, currency, month: targetMonth, year: targetYear }).lean(),
    Transaction.aggregate([
      {
        $match: {
          userId,
          currency,
          type: 'expense',
          transactionDate: { $gte: budgetMonthStart, $lte: budgetMonthEnd },
        },
      },
      {
        $group: {
          _id: '$category',
          spentMinor: { $sum: '$amountMinor' },
        },
      },
    ]),
    SavingsGoal.aggregate([
      { $match: { userId, currency } },
      {
        $group: {
          _id: null,
          goalCount: { $sum: 1 },
          totalTargetMinor: { $sum: '$targetAmountMinor' },
          totalSavedMinor: { $sum: '$currentAmountMinor' },
        },
      },
    ]),
    SavingsGoal.find({ userId, currency }).sort({ targetDate: 1 }).limit(5).lean(),
    RecurringExpense.find({ userId, currency, isActive: true })
      .sort({ nextExpectedDate: 1 })
      .lean(),
    Transaction.distinct('currency', { userId }),
  ]);

  // Budget utilisation
  const spentByCat = new Map(budgetMonthSpending.map((r) => [r._id, r.spentMinor]));
  const budgetItems = budgets.map((b) => {
    const spentMinor = spentByCat.get(b.category) || 0;
    const percentage =
      b.monthlyLimitMinor > 0
        ? Number(((spentMinor / b.monthlyLimitMinor) * 100).toFixed(1))
        : 0;
    return {
      _id: b._id,
      category: b.category,
      monthlyLimitMinor: b.monthlyLimitMinor,
      spentMinor,
      remainingMinor: b.monthlyLimitMinor - spentMinor,
      percentage,
    };
  });

  const totalBudgetMinor = budgetItems.reduce((s, b) => s + b.monthlyLimitMinor, 0);
  const totalSpentOnBudgetedMinor = budgetItems.reduce((s, b) => s + b.spentMinor, 0);

  const budgetUtilisation = {
    month: targetMonth,
    year: targetYear,
    budgetCount: budgetItems.length,
    totalBudgetMinor,
    totalSpentOnBudgetedMinor,
    overallPercentage:
      totalBudgetMinor > 0
        ? Number(((totalSpentOnBudgetedMinor / totalBudgetMinor) * 100).toFixed(1))
        : 0,
    items: budgetItems.sort((a, b) => b.percentage - a.percentage).slice(0, 4),
  };

  // Savings goals overview (totals across ALL matching goals; widget shows top 5)
  const goalTotals = goalTotalsAgg[0] || {
    goalCount: 0,
    totalTargetMinor: 0,
    totalSavedMinor: 0,
  };
  const { goalCount, totalTargetMinor, totalSavedMinor } = goalTotals;
  const savingsOverview = {
    goalCount,
    totalTargetMinor,
    totalSavedMinor,
    overallPercentage:
      totalTargetMinor > 0
        ? Number(((totalSavedMinor / totalTargetMinor) * 100).toFixed(1))
        : 0,
    goals: topGoals.map((g) => ({
      _id: g._id,
      name: g.name,
      targetAmountMinor: g.targetAmountMinor,
      currentAmountMinor: g.currentAmountMinor,
      targetDate: g.targetDate,
      percentage:
        g.targetAmountMinor > 0
          ? Math.min(100, Number(((g.currentAmountMinor / g.targetAmountMinor) * 100).toFixed(1)))
          : 0,
    })),
  };

  // Recurring expenses summary
  const estimatedMonthlyMinor = recurringRecords.reduce(
    (s, r) => s + estimateMonthlyMinor(r.amountMinor, r.frequency),
    0
  );
  const recurringSummary = {
    activeCount: recurringRecords.length,
    estimatedMonthlyMinor,
    upcoming: recurringRecords.slice(0, 4).map((r) => ({
      _id: r._id,
      title: r.title,
      amountMinor: r.amountMinor,
      frequency: r.frequency,
      category: r.category,
      nextExpectedDate: r.nextExpectedDate,
    })),
  };

  // Data-backed Dashboard Insights (strictly derived from real DB numbers)
  const insights = [];

  if (currentBreakdown.categories.length > 0) {
    const top = currentBreakdown.categories[0];
    insights.push({
      type: 'category_share',
      tone: 'neutral',
      text: `Your ${top.category} expenses account for ${top.percentage}% of your total spending this period.`,
    });

    const prevMap = new Map(previousBreakdown.categories.map((c) => [c.category, c.amountMinor]));
    const prevTopAmount = prevMap.get(top.category) || 0;
    if (prevTopAmount > 0) {
      const pctChange = Math.round(((top.amountMinor - prevTopAmount) / prevTopAmount) * 100);
      if (pctChange > 0) {
        insights.push({
          type: 'category_change',
          tone: 'warning',
          text: `You spent ${pctChange}% more on ${top.category} compared to the previous period.`,
        });
      } else if (pctChange < 0) {
        insights.push({
          type: 'category_change',
          tone: 'positive',
          text: `You spent ${Math.abs(pctChange)}% less on ${top.category} compared to the previous period.`,
        });
      }
    }
  }

  const highBudget = budgetItems.find((b) => b.percentage >= 70);
  if (highBudget) {
    insights.push({
      type: 'budget_alert',
      tone: highBudget.percentage >= 100 ? 'danger' : 'warning',
      text:
        highBudget.percentage >= 100
          ? `You have exceeded your monthly ${highBudget.category} budget (${highBudget.percentage}% used).`
          : `You have used ${highBudget.percentage}% of your monthly ${highBudget.category} budget.`,
    });
  }

  if (totals.totalIncomeMinor > 0) {
    insights.push({
      type: 'savings_rate',
      tone: totals.savingsRate >= 20 ? 'positive' : 'neutral',
      text: `You saved ${totals.savingsRate}% of your recorded income during ${range.label}.`,
    });
  }

  const availableCurrencies = [...new Set([currency, ...distinctCurrencies])].sort();

  return {
    currency,
    availableCurrencies,
    period: {
      key: range.key,
      label: range.label,
      startDate: range.startDate.toISOString(),
      endDate: range.endDate.toISOString(),
    },
    totals,
    previousTotals,
    budgetUtilisation,
    savingsOverview,
    recurringSummary,
    insights,
  };
}
