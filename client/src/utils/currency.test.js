import { describe, it, expect } from 'vitest';
import {
  formatMinorCurrency,
  formatTransactionDate,
  toDateInputValue,
} from './currency';

describe('Frontend Currency & Date Utilities', () => {
  it('formats INR minor units accurately', () => {
    const formatted = formatMinorCurrency(10050, 'INR');
    expect(formatted).toContain('100.50');
    expect(formatted).toContain('₹');
  });

  it('formats USD and zero values cleanly', () => {
    expect(formatMinorCurrency(25000, 'USD')).toBe('$250.00');
    expect(formatMinorCurrency(0, 'INR')).toContain('0.00');
  });

  it('formats transaction dates and handles invalid inputs safely', () => {
    const out = formatTransactionDate('2026-12-05T12:00:00.000Z', 'Asia/Kolkata');
    expect(out).toContain('2026');
    expect(formatTransactionDate('invalid-date')).toBe('—');
  });

  it('converts dates to YYYY-MM-DD input values', () => {
    expect(toDateInputValue('2026-12-05T12:00:00.000Z')).toBe('2026-12-05');
  });
});
