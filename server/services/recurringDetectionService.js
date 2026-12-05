import Transaction from '../models/Transaction.js';
import { estimateMonthlyMinor } from './dashboardService.js';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function normalizeKey(title = '') {
  return String(title)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|20\d{2})\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyIntervalDays(avgDays) {
  if (avgDays >= 5 && avgDays <= 9) return 'weekly';
  if (avgDays >= 26 && avgDays <= 35) return 'monthly';
  if (avgDays >= 80 && avgDays <= 100) return 'quarterly';
  if (avgDays >= 350 && avgDays <= 380) return 'yearly';
  return null;
}

export function addMonthsClamped(date, monthsToAdd) {
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const day = d.getUTCDate();

  const totalMonths = year * 12 + month + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      d.getUTCHours(),
      d.getUTCMinutes(),
      d.getUTCSeconds(),
      d.getUTCMilliseconds()
    )
  );
}

export function advanceDate(lastDate, frequency) {
  const next = new Date(lastDate);
  switch (frequency) {
    case 'weekly':
      next.setUTCDate(next.getUTCDate() + 7);
      return next;
    case 'quarterly':
      return addMonthsClamped(next, 3);
    case 'yearly':
      return addMonthsClamped(next, 12);
    case 'monthly':
    default:
      return addMonthsClamped(next, 1);
  }
}

/**
 * Detects recurring expense candidates from actual transaction history
 * (similar normalized titles, amounts within ±10%, regular intervals).
 * Excludes items already tracked in `existingRecurring`.
 */
export async function detectRecurringCandidates(userId, currency, existingRecurring = []) {
  const existingTitles = new Set(existingRecurring.map((r) => normalizeKey(r.title)));

  const expenses = await Transaction.find({
    userId,
    currency,
    type: 'expense',
  })
    .sort({ transactionDate: 1 })
    .select('title amountMinor category transactionDate')
    .lean();

  const groups = new Map();
  for (const tx of expenses) {
    const key = normalizeKey(tx.title);
    if (!key || existingTitles.has(key)) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(tx);
  }

  const candidates = [];

  for (const [key, list] of groups.entries()) {
    if (list.length < 2) continue;

    // Check amount consistency (within ±10% of median/average)
    const amounts = list.map((t) => t.amountMinor);
    const avgAmount = Math.round(amounts.reduce((s, a) => s + a, 0) / amounts.length);
    if (avgAmount <= 0) continue;

    const amountConsistent = amounts.every(
      (a) => Math.abs(a - avgAmount) / avgAmount <= 0.1
    );
    if (!amountConsistent) continue;

    // Compute consecutive intervals in days
    const intervals = [];
    for (let i = 1; i < list.length; i += 1) {
      const diffDays =
        (new Date(list[i].transactionDate).getTime() -
          new Date(list[i - 1].transactionDate).getTime()) /
        MS_PER_DAY;
      if (diffDays >= 1) {
        intervals.push(diffDays);
      }
    }
    if (intervals.length === 0) continue;

    const avgInterval = intervals.reduce((s, d) => s + d, 0) / intervals.length;
    const frequency = classifyIntervalDays(avgInterval);
    if (!frequency) continue;

    // Ensure every interval matches the same frequency bucket
    const regularIntervals = intervals.every((d) => classifyIntervalDays(d) === frequency);
    if (!regularIntervals) continue;

    const latest = list[list.length - 1];
    const nextExpectedDate = advanceDate(latest.transactionDate, frequency);

    candidates.push({
      candidateKey: key,
      title: latest.title,
      amountMinor: latest.amountMinor,
      currency,
      category: latest.category,
      frequency,
      occurrenceCount: list.length,
      lastTransactionDate: latest.transactionDate,
      nextExpectedDate: nextExpectedDate.toISOString(),
      estimatedMonthlyMinor: estimateMonthlyMinor(latest.amountMinor, frequency),
    });
  }

  return candidates.sort((a, b) => b.occurrenceCount - a.occurrenceCount);
}
