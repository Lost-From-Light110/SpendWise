import mongoose from 'mongoose';
import {
  resolvePeriodRange,
  getDashboardSummaryData,
  getCategoryBreakdownData,
  getMonthlyTrendsData,
} from './dashboardService.js';
import { getAIProvider } from './aiService.js';

function formatMoneyForPrompt(amountMinor, currency = 'INR') {
  const symbol =
    currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
  return `${symbol}${(amountMinor / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Collects exact authoritative currency amounts (in minor units) and percentages (in tenths)
 * from the DB snapshot so free-text LLM claims can be verified without loose tolerances.
 */
function collectVerifiedNumbers(ctx) {
  const exactMinorAmounts = new Set([0]);
  const roundedWholeMinorAmounts = new Set([0]);
  const exactTenthsPercentages = new Set([0]);
  const roundedWholeTenthsPercentages = new Set([0]);

  const addMinor = (minor) => {
    if (!Number.isSafeInteger(minor)) return;
    const abs = Math.abs(minor);
    exactMinorAmounts.add(abs);
    roundedWholeMinorAmounts.add(Math.round(abs / 100) * 100);
  };

  const addPct = (pct) => {
    if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return;
    const abs = Math.abs(Number(pct));
    exactTenthsPercentages.add(Math.round(abs * 10));
    roundedWholeTenthsPercentages.add(Math.round(abs) * 10);
  };

  addMinor(ctx.totals.totalIncomeMinor);
  addMinor(ctx.totals.totalExpenseMinor);
  addMinor(ctx.totals.netSavingsMinor);
  addMinor(ctx.previousTotals.totalIncomeMinor);
  addMinor(ctx.previousTotals.totalExpenseMinor);
  addMinor(ctx.previousTotals.netSavingsMinor);
  addMinor(ctx.avgMonthlySavingsMinor);
  addMinor(ctx.recurringSummary.estimatedMonthlyMinor);
  addMinor(ctx.budgetUtilisation.totalBudgetMinor);
  addMinor(ctx.budgetUtilisation.totalSpentOnBudgetedMinor);
  addMinor(ctx.savingsOverview.totalTargetMinor);
  addMinor(ctx.savingsOverview.totalSavedMinor);

  addPct(ctx.totals.savingsRate);
  addPct(ctx.expenseChangePct);
  addPct(ctx.budgetUtilisation.overallPercentage);
  addPct(ctx.savingsOverview.overallPercentage);

  for (const c of ctx.categoryComparisons) {
    addMinor(c.amountMinor);
    addMinor(c.previousAmountMinor);
    addPct(c.percentageOfSpending);
    addPct(c.changePercentage);
  }

  for (const b of ctx.budgetUtilisation.items) {
    addMinor(b.monthlyLimitMinor);
    addMinor(b.spentMinor);
    addMinor(b.remainingMinor);
    addPct(b.percentage);
  }

  for (const r of ctx.recurringSummary.upcoming) {
    addMinor(r.amountMinor);
  }

  return {
    exactMinorAmounts,
    roundedWholeMinorAmounts,
    exactTenthsPercentages,
    roundedWholeTenthsPercentages,
  };
}

/**
 * Verifies that every currency amount and percentage mentioned in free-text LLM output
 * matches an exact authoritative figure in `ctx` (no loose tolerance window).
 */
export function isTextGroundedInContext(text, ctx) {
  if (!text || typeof text !== 'string') return false;
  const {
    exactMinorAmounts,
    roundedWholeMinorAmounts,
    exactTenthsPercentages,
    roundedWholeTenthsPercentages,
  } = collectVerifiedNumbers(ctx);

  // Check currency amounts (e.g. ₹4,500, $500.00, INR 1,00,000)
  const currencyRegex = /(?:[₹$€£]|(?:INR|USD|EUR|GBP|Rs\.?)\s*)\s*([\d,]+(?:\.\d+)?)/gi;
  for (const match of text.matchAll(currencyRegex)) {
    const rawNum = match[1].replace(/,/g, '');
    const val = Number(rawNum);
    if (!Number.isFinite(val)) return false;
    const minor = Math.round(val * 100);
    const hasDecimal = rawNum.includes('.');
    const matched = hasDecimal
      ? exactMinorAmounts.has(minor)
      : exactMinorAmounts.has(minor) || roundedWholeMinorAmounts.has(minor);
    if (!matched) return false;
  }

  // Check percentages (e.g. 50%, -18.5%, 95.5%)
  const pctRegex = /([+-]?[\d,]+(?:\.\d+)?)\s*%/g;
  for (const match of text.matchAll(pctRegex)) {
    const rawNum = match[1].replace(/,/g, '');
    const val = Math.abs(Number(rawNum));
    if (!Number.isFinite(val)) return false;
    const tenths = Math.round(val * 10);
    const hasDecimal = rawNum.includes('.');
    const matched = hasDecimal
      ? exactTenthsPercentages.has(tenths)
      : exactTenthsPercentages.has(tenths) || roundedWholeTenthsPercentages.has(tenths);
    if (!matched) return false;
  }

  return true;
}

/**
 * Builds an authoritative, anonymised financial snapshot strictly from MongoDB records.
 * Never includes credentials, account numbers, or raw bank statements.
 */
export async function buildAuthoritativeFinancialContext(userId, currency, period = 'current_month') {
  const ownerId = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
  const range = resolvePeriodRange(period);
  const [summary, currentBreakdown, previousBreakdown, trends] = await Promise.all([
    getDashboardSummaryData(ownerId, currency, range),
    getCategoryBreakdownData(ownerId, currency, range.startDate, range.endDate),
    getCategoryBreakdownData(ownerId, currency, range.prevStartDate, range.prevEndDate),
    getMonthlyTrendsData(ownerId, currency, range),
  ]);

  const prevCatMap = new Map(previousBreakdown.categories.map((c) => [c.category, c.amountMinor]));
  const categoryComparisons = currentBreakdown.categories.map((c) => {
    const prevMinor = prevCatMap.get(c.category) || 0;
    let changePercentage = null;
    if (prevMinor > 0) {
      changePercentage = Math.round(((c.amountMinor - prevMinor) / prevMinor) * 100);
    }
    return {
      category: c.category,
      amountMinor: c.amountMinor,
      amountFormatted: formatMoneyForPrompt(c.amountMinor, currency),
      percentageOfSpending: c.percentage,
      previousAmountMinor: prevMinor,
      changePercentage,
      count: c.count,
    };
  });

  // Identify anomalies: categories that jumped >= 30% vs previous period
  const anomalies = categoryComparisons
    .filter((c) => c.changePercentage !== null && c.changePercentage >= 30)
    .map((c) => ({
      category: c.category,
      changePercentage: c.changePercentage,
      description: `${c.category} spending increased by ${c.changePercentage}% compared to the previous period (${formatMoneyForPrompt(c.previousAmountMinor, currency)} to ${c.amountFormatted}).`,
    }));

  // 6-month average net savings from trends
  const activeTrendMonths = trends.filter((t) => t.incomeMinor > 0 || t.expenseMinor > 0);
  const avgMonthlySavingsMinor =
    activeTrendMonths.length > 0
      ? Math.round(
          activeTrendMonths.reduce((s, t) => s + t.netSavingsMinor, 0) / activeTrendMonths.length
        )
      : 0;

  // Overall expense change vs previous period
  const prevExpense = summary.previousTotals.totalExpenseMinor;
  const expenseChangePct =
    prevExpense > 0
      ? Math.round(((summary.totals.totalExpenseMinor - prevExpense) / prevExpense) * 100)
      : null;

  return {
    currency,
    period: summary.period,
    totals: {
      ...summary.totals,
      incomeFormatted: formatMoneyForPrompt(summary.totals.totalIncomeMinor, currency),
      expenseFormatted: formatMoneyForPrompt(summary.totals.totalExpenseMinor, currency),
      netSavingsFormatted: formatMoneyForPrompt(summary.totals.netSavingsMinor, currency),
    },
    previousTotals: {
      ...summary.previousTotals,
      expenseFormatted: formatMoneyForPrompt(summary.previousTotals.totalExpenseMinor, currency),
    },
    expenseChangePct,
    avgMonthlySavingsMinor,
    avgMonthlySavingsFormatted: formatMoneyForPrompt(avgMonthlySavingsMinor, currency),
    categoryComparisons,
    anomalies,
    budgetUtilisation: summary.budgetUtilisation,
    recurringSummary: {
      ...summary.recurringSummary,
      estimatedMonthlyFormatted: formatMoneyForPrompt(
        summary.recurringSummary.estimatedMonthlyMinor,
        currency
      ),
    },
    savingsOverview: summary.savingsOverview,
  };
}

/**
 * Deterministic rule-based insights fallback when Gemini is unavailable or fails.
 */
export function buildRuleBasedInsights(ctx) {
  const observations = [];
  const recommendations = [];

  if (ctx.totals.transactionCount === 0) {
    return {
      summary: `No transactions recorded in ${ctx.currency} for ${ctx.period.label} yet.`,
      observations: [],
      recommendations: [
        'Add your income and expense transactions or import a CSV bank statement to unlock personalised insights.',
      ],
      source: 'rule_based',
    };
  }

  let summaryParts = [
    `During ${ctx.period.label}, you recorded ${ctx.totals.incomeFormatted} in income and ${ctx.totals.expenseFormatted} in expenses.`,
  ];

  if (ctx.totals.totalIncomeMinor > 0) {
    summaryParts.push(`You saved ${ctx.totals.savingsRate}% of your recorded income.`);
  }

  if (ctx.expenseChangePct !== null) {
    if (ctx.expenseChangePct > 0) {
      summaryParts.push(
        `Total spending increased by ${ctx.expenseChangePct}% compared to the previous period.`
      );
    } else if (ctx.expenseChangePct < 0) {
      summaryParts.push(
        `Total spending decreased by ${Math.abs(ctx.expenseChangePct)}% compared to the previous period.`
      );
    }
  }

  // Top category observation
  if (ctx.categoryComparisons.length > 0) {
    const top = ctx.categoryComparisons[0];
    observations.push({
      category: top.category,
      changePercentage: top.changePercentage ?? 0,
      description: `${top.category} is your largest expense at ${top.amountFormatted} (${top.percentageOfSpending}% of total spending).`,
    });
  }

  // Anomalies
  for (const anomaly of ctx.anomalies.slice(0, 3)) {
    observations.push(anomaly);
    recommendations.push(
      `Review recent ${anomaly.category} transactions to see what drove the ${anomaly.changePercentage}% increase.`
    );
  }

  // Budget observations
  for (const b of ctx.budgetUtilisation.items) {
    if (b.percentage >= 70) {
      observations.push({
        category: b.category,
        changePercentage: Math.round(b.percentage),
        description:
          b.percentage >= 100
            ? `You exceeded your ${b.category} monthly budget (${b.percentage}% used).`
            : `You have used ${b.percentage}% of your monthly ${b.category} budget.`,
      });
      if (b.percentage >= 90) {
        recommendations.push(`Slow down discretionary spending in ${b.category} for the rest of the month.`);
      }
    }
  }

  // Recurring observation
  if (ctx.recurringSummary.activeCount > 0) {
    observations.push({
      category: 'Recurring Expenses',
      changePercentage: 0,
      description: `Your ${ctx.recurringSummary.activeCount} active recurring commitment(s) account for ${ctx.recurringSummary.estimatedMonthlyFormatted} per month.`,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push(
      'Keep tracking transactions consistently and set category budgets to spot spending shifts early.'
    );
  }

  return {
    summary: summaryParts.join(' '),
    observations,
    recommendations,
    source: 'rule_based',
  };
}

/**
 * Generates structured AI financial insights via Gemini with strict privacy & rule-based fallback.
 */
export async function generateFinancialInsights(ctx, providerOverride = null) {
  if (ctx.totals.transactionCount === 0) {
    return buildRuleBasedInsights(ctx);
  }

  const provider = providerOverride || getAIProvider();
  if (!provider || !provider.isAvailable()) {
    return buildRuleBasedInsights(ctx);
  }

  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      observations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            category: { type: 'string' },
            changePercentage: { type: 'number' },
            description: { type: 'string' },
          },
          required: ['category', 'changePercentage', 'description'],
        },
      },
      recommendations: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: ['summary', 'observations', 'recommendations'],
  };

  // Strictly anonymised statistics only
  const anonymisedStats = {
    currency: ctx.currency,
    period: ctx.period.label,
    income: ctx.totals.incomeFormatted,
    expenses: ctx.totals.expenseFormatted,
    netSavings: ctx.totals.netSavingsFormatted,
    savingsRatePercent: ctx.totals.savingsRate,
    expenseChangeVsPreviousPercent: ctx.expenseChangePct,
    categories: ctx.categoryComparisons.slice(0, 8).map((c) => ({
      category: c.category,
      spent: c.amountFormatted,
      sharePercent: c.percentageOfSpending,
      changeVsPreviousPercent: c.changePercentage,
    })),
    anomalies: ctx.anomalies,
    budgets: ctx.budgetUtilisation.items.map((b) => ({
      category: b.category,
      usedPercent: b.percentage,
    })),
    recurringMonthlyEstimate: ctx.recurringSummary.estimatedMonthlyFormatted,
    activeRecurringCount: ctx.recurringSummary.activeCount,
  };

  const prompt = [
    'Analyze these verified personal finance statistics and generate a concise, helpful report.',
    'Rules:',
    '- Use ONLY the numbers provided. Never invent or recalculate figures.',
    '- Do NOT provide investment advice, tax advice, or guaranteed financial predictions.',
    '- Keep language simple and friendly for non-financial users.',
    `Statistics: ${JSON.stringify(anonymisedStats)}`,
  ].join('\n');

  try {
    const parsed = await provider.generateStructuredJson({
      prompt,
      schema,
      systemInstruction:
        'You are SpendWise, a clear, privacy-respecting personal finance insights assistant. Return strictly valid JSON matching the schema.',
    });

    if (
      !parsed ||
      typeof parsed.summary !== 'string' ||
      !Array.isArray(parsed.observations) ||
      !Array.isArray(parsed.recommendations) ||
      !isTextGroundedInContext(parsed.summary, ctx)
    ) {
      return buildRuleBasedInsights(ctx);
    }

    const categoryChangeMap = new Map(
      ctx.categoryComparisons.map((c) => [c.category.toLowerCase(), c.changePercentage ?? 0])
    );
    const budgetPctMap = new Map(
      ctx.budgetUtilisation.items.map((b) => [b.category.toLowerCase(), Math.round(b.percentage)])
    );

    const groundedObservations = parsed.observations
      .filter((o) => o && typeof o.description === 'string' && isTextGroundedInContext(o.description, ctx))
      .map((o) => {
        const cat = String(o.category || 'General').trim();
        const key = cat.toLowerCase();
        // Ground changePercentage strictly in backend-calculated figures (never LLM-invented)
        const verifiedChange = categoryChangeMap.has(key)
          ? categoryChangeMap.get(key)
          : budgetPctMap.has(key)
            ? budgetPctMap.get(key)
            : 0;
        return {
          category: cat,
          changePercentage: verifiedChange,
          description: o.description.trim(),
        };
      });

    const groundedRecommendations = parsed.recommendations
      .filter((r) => typeof r === 'string' && r.trim() && isTextGroundedInContext(r, ctx))
      .map((r) => r.trim());

    if (parsed.observations.length > 0 && groundedObservations.length === 0) {
      return buildRuleBasedInsights(ctx);
    }

    return {
      summary: parsed.summary.trim(),
      observations: groundedObservations,
      recommendations: groundedRecommendations,
      source: 'gemini',
    };
  } catch {
    return buildRuleBasedInsights(ctx);
  }
}

/**
 * Deterministic rule-based Q&A fallback for common natural-language finance questions.
 */
export function buildRuleBasedAnswer(question, ctx) {
  const q = String(question || '').toLowerCase();

  if (ctx.totals.transactionCount === 0 && ctx.recurringSummary.activeCount === 0) {
    return {
      answer: `I don't see any recorded transactions in ${ctx.currency} for ${ctx.period.label} yet. Add transactions or import a CSV statement and ask again!`,
      supportingFacts: [],
      source: 'rule_based',
    };
  }

  // Check if asking about a specific category
  const matchedCat = ctx.categoryComparisons.find((c) => {
    const words = c.category.toLowerCase().split(/[\s&]+/).filter((w) => w.length > 2);
    return words.some((w) => q.includes(w));
  });

  if (matchedCat && (q.includes('how much') || q.includes('spend') || q.includes('spent'))) {
    return {
      answer: `You spent ${matchedCat.amountFormatted} on ${matchedCat.category} during ${ctx.period.label}, which accounts for ${matchedCat.percentageOfSpending}% of your total spending (${matchedCat.count} transaction${matchedCat.count === 1 ? '' : 's'}).`,
      supportingFacts: [
        `${matchedCat.category}: ${matchedCat.amountFormatted} (${matchedCat.percentageOfSpending}% share)`,
      ],
      source: 'rule_based',
    };
  }

  if (q.includes('recurring') || q.includes('subscription')) {
    const topRecurring = ctx.recurringSummary.upcoming
      .slice(0, 3)
      .map((r) => `${r.title} (${formatMoneyForPrompt(r.amountMinor, ctx.currency)}, ${r.frequency})`);
    return {
      answer:
        ctx.recurringSummary.activeCount > 0
          ? `You have ${ctx.recurringSummary.activeCount} active recurring expense(s) totalling an estimated ${ctx.recurringSummary.estimatedMonthlyFormatted} per month.`
          : 'You currently have no active recurring expenses tracked.',
      supportingFacts: topRecurring,
      source: 'rule_based',
    };
  }

  if (q.includes('increase') || q.includes('grew') || q.includes('spike')) {
    const sorted = [...ctx.categoryComparisons]
      .filter((c) => c.changePercentage !== null)
      .sort((a, b) => b.changePercentage - a.changePercentage);
    if (sorted.length > 0 && sorted[0].changePercentage > 0) {
      const top = sorted[0];
      return {
        answer: `${top.category} increased the most compared to the previous period, rising by ${top.changePercentage}% to ${top.amountFormatted}.`,
        supportingFacts: [
          `${top.category}: +${top.changePercentage}% (${top.amountFormatted})`,
        ],
        source: 'rule_based',
      };
    }
    return {
      answer: `No categories showed a measurable increase compared to the previous period in ${ctx.period.label}.`,
      supportingFacts: [],
      source: 'rule_based',
    };
  }

  if (q.includes('compare') || q.includes('last month') || q.includes('previous')) {
    return {
      answer: `Your total expenses for ${ctx.period.label} are ${ctx.totals.expenseFormatted}, compared to ${ctx.previousTotals.expenseFormatted} in the previous period${
        ctx.expenseChangePct !== null
          ? ` (${ctx.expenseChangePct > 0 ? '+' : ''}${ctx.expenseChangePct}%).`
          : '.'
      }`,
      supportingFacts: [
        `Current period expenses: ${ctx.totals.expenseFormatted}`,
        `Previous period expenses: ${ctx.previousTotals.expenseFormatted}`,
      ],
      source: 'rule_based',
    };
  }

  if (q.includes('save') || q.includes('saving')) {
    return {
      answer: `During ${ctx.period.label}, your net savings are ${ctx.totals.netSavingsFormatted} (${ctx.totals.savingsRate}% of recorded income). Your recent monthly average net savings is ${ctx.avgMonthlySavingsFormatted}.`,
      supportingFacts: [
        `Net savings (${ctx.period.label}): ${ctx.totals.netSavingsFormatted}`,
        `Average monthly savings: ${ctx.avgMonthlySavingsFormatted}`,
      ],
      source: 'rule_based',
    };
  }

  // Default: top spending breakdown
  const topCat = ctx.categoryComparisons[0];
  return {
    answer: topCat
      ? `In ${ctx.period.label}, most of your money went to ${topCat.category} (${topCat.amountFormatted}, ${topCat.percentageOfSpending}% of your ${ctx.totals.expenseFormatted} total expenses).`
      : `In ${ctx.period.label}, your recorded income is ${ctx.totals.incomeFormatted} and total expenses are ${ctx.totals.expenseFormatted}.`,
    supportingFacts: ctx.categoryComparisons
      .slice(0, 3)
      .map((c) => `${c.category}: ${c.amountFormatted} (${c.percentageOfSpending}%)`),
    source: 'rule_based',
  };
}

/**
 * Builds backend-verified supporting facts strictly from MongoDB aggregates.
 */
function buildVerifiedSupportingFacts(question, ctx) {
  const q = String(question || '').toLowerCase();
  const facts = [];

  const matchedCat = ctx.categoryComparisons.find((c) => {
    const words = c.category.toLowerCase().split(/[\s&]+/).filter((w) => w.length > 2);
    return words.some((w) => q.includes(w));
  });
  if (matchedCat) {
    facts.push(
      `${matchedCat.category}: ${matchedCat.amountFormatted} (${matchedCat.percentageOfSpending}% share)`
    );
  }

  if (q.includes('recurring') || q.includes('subscription')) {
    facts.push(
      `Active recurring (${ctx.recurringSummary.activeCount}): ${ctx.recurringSummary.estimatedMonthlyFormatted}/mo`
    );
  }

  if (q.includes('compare') || q.includes('last month') || q.includes('previous') || q.includes('increase')) {
    facts.push(`Current expenses: ${ctx.totals.expenseFormatted}`);
    facts.push(`Previous expenses: ${ctx.previousTotals.expenseFormatted}`);
  }

  if (q.includes('save') || q.includes('saving')) {
    facts.push(`Net savings: ${ctx.totals.netSavingsFormatted} (${ctx.totals.savingsRate}%)`);
    facts.push(`Avg monthly savings: ${ctx.avgMonthlySavingsFormatted}`);
  }

  if (facts.length === 0) {
    facts.push(`Income: ${ctx.totals.incomeFormatted}`);
    facts.push(`Expenses: ${ctx.totals.expenseFormatted}`);
    if (ctx.categoryComparisons[0]) {
      const top = ctx.categoryComparisons[0];
      facts.push(`Top category: ${top.category} (${top.amountFormatted})`);
    }
  }

  return facts;
}

/**
 * Natural-language finance assistant backed by authoritative backend DB calculations.
 * Sends ONLY anonymised category/frequency aggregates — never user-entered titles or descriptions.
 */
export async function answerFinanceQuestion(question, ctx, providerOverride = null) {
  const provider = providerOverride || getAIProvider();
  if (!provider || !provider.isAvailable()) {
    return buildRuleBasedAnswer(question, ctx);
  }

  const schema = {
    type: 'object',
    properties: {
      answer: { type: 'string' },
    },
    required: ['answer'],
  };

  // Anonymise recurring expenses by category & frequency (never send user-entered titles)
  const recurringByCatMap = new Map();
  for (const r of ctx.recurringSummary.upcoming) {
    const key = `${r.category}|${r.frequency}`;
    const existing = recurringByCatMap.get(key) || {
      category: r.category,
      frequency: r.frequency,
      count: 0,
      totalMinor: 0,
    };
    existing.count += 1;
    existing.totalMinor += r.amountMinor;
    recurringByCatMap.set(key, existing);
  }

  const contextPayload = {
    currency: ctx.currency,
    period: ctx.period.label,
    income: ctx.totals.incomeFormatted,
    expenses: ctx.totals.expenseFormatted,
    netSavings: ctx.totals.netSavingsFormatted,
    savingsRatePercent: ctx.totals.savingsRate,
    previousPeriodExpenses: ctx.previousTotals.expenseFormatted,
    expenseChangePercent: ctx.expenseChangePct,
    averageMonthlySavings: ctx.avgMonthlySavingsFormatted,
    categories: ctx.categoryComparisons.map((c) => ({
      category: c.category,
      spent: c.amountFormatted,
      sharePercent: c.percentageOfSpending,
      changeVsPreviousPercent: c.changePercentage,
      transactions: c.count,
    })),
    recurringMonthlyTotal: ctx.recurringSummary.estimatedMonthlyFormatted,
    activeRecurringCount: ctx.recurringSummary.activeCount,
    recurringByCategory: Array.from(recurringByCatMap.values()).map((r) => ({
      category: r.category,
      frequency: r.frequency,
      count: r.count,
      total: formatMoneyForPrompt(r.totalMinor, ctx.currency),
    })),
    budgets: ctx.budgetUtilisation.items.map((b) => ({
      category: b.category,
      usedPercent: b.percentage,
    })),
  };

  const prompt = [
    `User question: "${String(question).slice(0, 300)}"`,
    'Answer strictly using the authoritative financial figures below.',
    'Rules:',
    '- Never invent numbers or claim data that is not present.',
    '- Do NOT provide investment, tax, or professional financial advice.',
    '- Be concise, accurate, and easy to understand.',
    `Verified Data: ${JSON.stringify(contextPayload)}`,
  ].join('\n');

  try {
    const parsed = await provider.generateStructuredJson({
      prompt,
      schema,
      systemInstruction:
        'You are SpendWise, a helpful personal finance Q&A assistant. Interpret verified numbers accurately and return strictly valid JSON.',
    });

    if (
      !parsed ||
      typeof parsed.answer !== 'string' ||
      !parsed.answer.trim() ||
      !isTextGroundedInContext(parsed.answer, ctx)
    ) {
      return buildRuleBasedAnswer(question, ctx);
    }

    return {
      answer: parsed.answer.trim(),
      // Supporting facts are always supplied directly by the backend from verified DB figures
      supportingFacts: buildVerifiedSupportingFacts(question, ctx),
      source: 'gemini',
    };
  } catch {
    return buildRuleBasedAnswer(question, ctx);
  }
}
