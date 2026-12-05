/**
 * Exact monetary conversion & calculation utilities using integer minor units (e.g. paise).
 * Never uses floating-point arithmetic for storing or summing currency values.
 */

/**
 * Converts a major-unit string or number (e.g. "100.50" or 100.5) to integer minor units (10050).
 * Rejects negative values, NaN, Infinity, or more than 2 decimal places.
 */
export function majorToMinor(value) {
  if (value === null || value === undefined || value === '') {
    throw new Error('Amount is required');
  }

  const raw = typeof value === 'number' ? value.toString() : String(value).trim();
  const cleaned = raw.replace(/,/g, '');

  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error('Amount must be a valid non-negative number with up to 2 decimal places');
  }

  const [wholePart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = fracPart.padEnd(2, '0');
  const minor = Number(wholePart) * 100 + Number(paddedFrac);

  if (!Number.isSafeInteger(minor) || minor < 0) {
    throw new Error('Amount is out of valid range');
  }

  return minor;
}

/**
 * Converts safe integer minor units (e.g. 10050) to major-unit decimal number (100.5).
 */
export function minorToMajor(amountMinor) {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error('amountMinor must be a safe integer');
  }
  return amountMinor / 100;
}

/**
 * Calculates authoritative net savings and savings rate from integer minor totals.
 * Handles zero-income edge cases cleanly without NaN or Infinity.
 */
export function calculateSummaryFromTotals(totalIncomeMinor = 0, totalExpenseMinor = 0) {
  const income = Math.trunc(totalIncomeMinor);
  const expense = Math.trunc(totalExpenseMinor);
  const netSavingsMinor = income - expense;

  let savingsRate = 0;
  if (income > 0) {
    savingsRate = Number(((netSavingsMinor / income) * 100).toFixed(1));
  }

  return {
    totalIncomeMinor: income,
    totalExpenseMinor: expense,
    netSavingsMinor,
    savingsRate,
  };
}

/**
 * Escapes special regex characters for safe MongoDB search queries.
 */
export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
