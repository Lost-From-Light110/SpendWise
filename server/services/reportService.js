import PDFDocument from 'pdfkit';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import {
  resolvePeriodRange,
  getDashboardSummaryData,
  getMonthlyTrendsData,
  getCategoryBreakdownData,
} from './dashboardService.js';
import { calculateSummaryFromTotals } from '../utils/money.js';

function formatMoney(amountMinor, currency = 'INR') {
  const prefix =
    currency === 'INR' ? 'INR ' : currency === 'USD' ? '$' : currency === 'EUR' ? 'EUR ' : 'GBP ';
  return `${prefix}${(amountMinor / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Escapes a CSV cell per RFC-4180 and neutralizes spreadsheet formula injection
 * (including formulas preceded by leading whitespace/tabs).
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[\s]*[=+\-@]/.test(str) || /^[\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Computes full budget performance across ALL budgets in every (year, month) spanned by `range`.
 * Unlike the compact dashboard widget, no 4-item cap is applied.
 */
async function getPeriodBudgetPerformance(userId, currency, range) {
  const monthPairs = [];
  const cursor = new Date(
    Date.UTC(range.startDate.getUTCFullYear(), range.startDate.getUTCMonth(), 1)
  );
  const endMonth = new Date(
    Date.UTC(range.endDate.getUTCFullYear(), range.endDate.getUTCMonth(), 1)
  );

  while (cursor <= endMonth) {
    monthPairs.push({
      year: cursor.getUTCFullYear(),
      month: cursor.getUTCMonth() + 1,
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  if (monthPairs.length === 0) {
    return {
      budgetCount: 0,
      totalBudgetMinor: 0,
      totalSpentOnBudgetedMinor: 0,
      overallPercentage: 0,
      items: [],
    };
  }

  const [budgets, spendingAgg] = await Promise.all([
    Budget.find({ userId, currency, $or: monthPairs }).lean(),
    Transaction.aggregate([
      {
        $match: {
          userId,
          currency,
          type: 'expense',
          transactionDate: { $gte: range.startDate, $lte: range.endDate },
        },
      },
      {
        $group: {
          _id: {
            category: '$category',
            year: { $year: '$transactionDate' },
            month: { $month: '$transactionDate' },
          },
          spentMinor: { $sum: '$amountMinor' },
        },
      },
    ]),
  ]);

  const spentByKey = new Map(
    spendingAgg.map((r) => [`${r._id.category}|${r._id.year}|${r._id.month}`, r.spentMinor])
  );

  // Aggregate allocated & spent per category across all matching budgeted months in the period
  const byCategory = new Map();
  for (const b of budgets) {
    const key = `${b.category}|${b.year}|${b.month}`;
    const spent = spentByKey.get(key) || 0;
    const entry = byCategory.get(b.category) || {
      _id: `${b.category}-${range.key}`,
      category: b.category,
      monthlyLimitMinor: 0,
      spentMinor: 0,
      monthsCovered: 0,
    };
    entry.monthlyLimitMinor += b.monthlyLimitMinor;
    entry.spentMinor += spent;
    entry.monthsCovered += 1;
    byCategory.set(b.category, entry);
  }

  const items = Array.from(byCategory.values())
    .map((entry) => ({
      ...entry,
      remainingMinor: entry.monthlyLimitMinor - entry.spentMinor,
      percentage:
        entry.monthlyLimitMinor > 0
          ? Number(((entry.spentMinor / entry.monthlyLimitMinor) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.percentage - a.percentage);

  const totalBudgetMinor = items.reduce((s, b) => s + b.monthlyLimitMinor, 0);
  const totalSpentOnBudgetedMinor = items.reduce((s, b) => s + b.spentMinor, 0);

  return {
    budgetCount: items.length,
    totalBudgetMinor,
    totalSpentOnBudgetedMinor,
    overallPercentage:
      totalBudgetMinor > 0
        ? Number(((totalSpentOnBudgetedMinor / totalBudgetMinor) * 100).toFixed(1))
        : 0,
    items,
  };
}

export async function getMonthlyReportData(userId, currency, range) {
  const trends = await getMonthlyTrendsData(userId, currency, range);
  const totalIncomeMinor = trends.reduce((s, m) => s + m.incomeMinor, 0);
  const totalExpenseMinor = trends.reduce((s, m) => s + m.expenseMinor, 0);
  const totals = calculateSummaryFromTotals(totalIncomeMinor, totalExpenseMinor);

  const months = trends.map((m) => ({
    ...m,
    savingsRate:
      m.incomeMinor > 0 ? Number(((m.netSavingsMinor / m.incomeMinor) * 100).toFixed(1)) : 0,
  }));

  return {
    currency,
    period: {
      key: range.key,
      label: range.label,
      startDate: range.startDate.toISOString(),
      endDate: range.endDate.toISOString(),
    },
    totals,
    months,
  };
}

export async function getCategoriesReportData(userId, currency, range) {
  const [expenseBreakdown, incomeAgg, summary, budgetPerformance] = await Promise.all([
    getCategoryBreakdownData(userId, currency, range.startDate, range.endDate),
    Transaction.aggregate([
      {
        $match: {
          userId,
          currency,
          type: 'income',
          transactionDate: { $gte: range.startDate, $lte: range.endDate },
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
    ]),
    getDashboardSummaryData(userId, currency, range),
    getPeriodBudgetPerformance(userId, currency, range),
  ]);

  const totalIncomeMinor = incomeAgg.reduce((s, r) => s + r.amountMinor, 0);
  const incomeCategories = incomeAgg.map((r) => ({
    category: r._id,
    amountMinor: r.amountMinor,
    count: r.count,
    percentage:
      totalIncomeMinor > 0 ? Number(((r.amountMinor / totalIncomeMinor) * 100).toFixed(1)) : 0,
  }));

  return {
    currency,
    availableCurrencies: summary.availableCurrencies,
    period: summary.period,
    totalExpenseMinor: expenseBreakdown.totalExpenseMinor,
    totalIncomeMinor,
    expenseCategories: expenseBreakdown.categories,
    incomeCategories,
    budgetPerformance,
    recurringSummary: summary.recurringSummary,
  };
}

export async function getComparisonReportData(userId, currency, range) {
  const [summary, currentBreakdown, previousBreakdown] = await Promise.all([
    getDashboardSummaryData(userId, currency, range),
    getCategoryBreakdownData(userId, currency, range.startDate, range.endDate),
    getCategoryBreakdownData(userId, currency, range.prevStartDate, range.prevEndDate),
  ]);

  const allCats = new Set([
    ...currentBreakdown.categories.map((c) => c.category),
    ...previousBreakdown.categories.map((c) => c.category),
  ]);

  const curMap = new Map(currentBreakdown.categories.map((c) => [c.category, c.amountMinor]));
  const prevMap = new Map(previousBreakdown.categories.map((c) => [c.category, c.amountMinor]));

  const categoryComparison = Array.from(allCats)
    .map((category) => {
      const currentMinor = curMap.get(category) || 0;
      const previousMinor = prevMap.get(category) || 0;
      const diffMinor = currentMinor - previousMinor;
      const changePercentage =
        previousMinor > 0 ? Number(((diffMinor / previousMinor) * 100).toFixed(1)) : null;

      return {
        category,
        currentMinor,
        previousMinor,
        diffMinor,
        changePercentage,
      };
    })
    .sort((a, b) => Math.max(b.currentMinor, b.previousMinor) - Math.max(a.currentMinor, a.previousMinor));

  const calcDelta = (cur, prev) =>
    prev > 0 ? Number((((cur - prev) / prev) * 100).toFixed(1)) : null;

  return {
    currency,
    period: summary.period,
    currentTotals: summary.totals,
    previousTotals: summary.previousTotals,
    deltas: {
      incomeChangePct: calcDelta(
        summary.totals.totalIncomeMinor,
        summary.previousTotals.totalIncomeMinor
      ),
      expenseChangePct: calcDelta(
        summary.totals.totalExpenseMinor,
        summary.previousTotals.totalExpenseMinor
      ),
      netSavingsDiffMinor:
        summary.totals.netSavingsMinor - summary.previousTotals.netSavingsMinor,
    },
    categoryComparison,
  };
}

export async function buildTransactionsCsv(userId, currency, range) {
  const rows = await Transaction.find({
    userId,
    currency,
    transactionDate: { $gte: range.startDate, $lte: range.endDate },
  })
    .sort({ transactionDate: -1 })
    .lean();

  const header = [
    'Date',
    'Title',
    'Type',
    'Category',
    'Amount',
    'Currency',
    'Payment Method',
    'Description',
    'Notes',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];

  for (const tx of rows) {
    lines.push(
      [
        new Date(tx.transactionDate).toISOString().slice(0, 10),
        tx.title,
        tx.type,
        tx.category,
        (tx.amountMinor / 100).toFixed(2),
        tx.currency,
        tx.paymentMethod,
        tx.description || '',
        tx.notes || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export async function buildSummaryCsv(userId, currency, range) {
  const [monthly, categories] = await Promise.all([
    getMonthlyReportData(userId, currency, range),
    getCategoriesReportData(userId, currency, range),
  ]);

  const lines = [
    ['SpendWise Financial Summary Report', range.label, currency].map(escapeCsvCell).join(','),
    '',
    ['Metric', 'Value'].join(','),
    ['Total Income', (monthly.totals.totalIncomeMinor / 100).toFixed(2)].map(escapeCsvCell).join(','),
    ['Total Expenses', (monthly.totals.totalExpenseMinor / 100).toFixed(2)].map(escapeCsvCell).join(','),
    ['Net Savings', (monthly.totals.netSavingsMinor / 100).toFixed(2)].map(escapeCsvCell).join(','),
    ['Savings Rate (%)', monthly.totals.savingsRate].map(escapeCsvCell).join(','),
    '',
    ['Expense Category', 'Amount', 'Share (%)', 'Transactions'].map(escapeCsvCell).join(','),
    ...categories.expenseCategories.map((c) =>
      [c.category, (c.amountMinor / 100).toFixed(2), c.percentage, c.count]
        .map(escapeCsvCell)
        .join(',')
    ),
    '',
    ['Month', 'Income', 'Expenses', 'Net Savings', 'Savings Rate (%)']
      .map(escapeCsvCell)
      .join(','),
    ...monthly.months.map((m) =>
      [
        m.label,
        (m.incomeMinor / 100).toFixed(2),
        (m.expenseMinor / 100).toFixed(2),
        (m.netSavingsMinor / 100).toFixed(2),
        m.savingsRate,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return lines.join('\r\n');
}

export async function buildFinancialReportPdfBuffer(user, currency, range) {
  const [monthly, categories] = await Promise.all([
    getMonthlyReportData(user._id, currency, range),
    getCategoriesReportData(user._id, currency, range),
  ]);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(20).fillColor('#0F172A').text('SpendWise Financial Report');
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(
        `Prepared for: ${user.name} (${user.email})  |  Period: ${range.label}  |  Currency: ${currency}`
      );
    doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`);
    doc.moveDown(1.2);

    // KPI Summary
    doc.fontSize(13).fillColor('#0F172A').text('1. Executive Summary');
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#1E293B');
    doc.text(`Total Income: ${formatMoney(monthly.totals.totalIncomeMinor, currency)}`);
    doc.text(`Total Expenses: ${formatMoney(monthly.totals.totalExpenseMinor, currency)}`);
    doc.text(`Net Savings: ${formatMoney(monthly.totals.netSavingsMinor, currency)}`);
    doc.text(`Savings Rate: ${monthly.totals.savingsRate}%`);
    doc.moveDown(1);

    // Category Breakdown
    doc.fontSize(13).fillColor('#0F172A').text('2. Expense Category Breakdown');
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#1E293B');
    if (categories.expenseCategories.length === 0) {
      doc.fillColor('#64748B').text('No expenses recorded during this period.');
    } else {
      for (const c of categories.expenseCategories.slice(0, 15)) {
        doc.text(
          `- ${c.category}: ${formatMoney(c.amountMinor, currency)} (${c.percentage}%, ${c.count} txns)`
        );
      }
    }
    doc.moveDown(1);

    // Monthly Breakdown
    doc.fontSize(13).fillColor('#0F172A').text('3. Monthly Income vs Expenses');
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#1E293B');
    for (const m of monthly.months) {
      doc.text(
        `${m.label}: Income ${formatMoney(m.incomeMinor, currency)}  |  Expenses ${formatMoney(
          m.expenseMinor,
          currency
        )}  |  Net ${formatMoney(m.netSavingsMinor, currency)} (${m.savingsRate}%)`
      );
    }
    doc.moveDown(1);

    // Budget Performance
    doc.fontSize(13).fillColor('#0F172A').text('4. Monthly Budget Performance');
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#1E293B');
    if (categories.budgetPerformance.items.length === 0) {
      doc.fillColor('#64748B').text('No monthly budgets configured for this period.');
    } else {
      for (const b of categories.budgetPerformance.items) {
        doc.text(
          `- ${b.category}: ${formatMoney(b.spentMinor, currency)} / ${formatMoney(
            b.monthlyLimitMinor,
            currency
          )} (${b.percentage}% used)`
        );
      }
    }
    doc.moveDown(1);

    // Recurring Summary
    doc.fontSize(13).fillColor('#0F172A').text('5. Recurring Commitments');
    doc.moveDown(0.4);
    doc
      .fontSize(10)
      .fillColor('#1E293B')
      .text(
        `Active Commitments: ${categories.recurringSummary.activeCount}  |  Estimated Monthly Total: ${formatMoney(
          categories.recurringSummary.estimatedMonthlyMinor,
          currency
        )}`
      );

    doc.moveDown(1.5);
    doc
      .fontSize(8)
      .fillColor('#64748B')
      .text(
        'Disclaimer: SpendWise is a personal finance tracking and informational tool. This report does not constitute professional investment, tax, or financial advice.'
      );

    doc.end();
  });
}

export { resolvePeriodRange };
