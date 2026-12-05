const CURRENCY_LOCALES = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

export const PAYMENT_METHODS = [
  'UPI',
  'Cash',
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
  'Net Banking',
  'Wallet',
  'Other',
];

/**
 * Formats integer minor units (e.g. 10050 paise) into a currency-aware string (e.g. "₹100.50").
 */
export function formatMinorCurrency(amountMinor, currency = 'INR') {
  const safeMinor = Number.isFinite(amountMinor) ? amountMinor : 0;
  const major = safeMinor / 100;
  const locale = CURRENCY_LOCALES[currency] || 'en-IN';

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

/**
 * Formats a date ISO string or Date object in the user's preferred timezone.
 */
export function formatTransactionDate(dateValue, timezone = 'Asia/Kolkata') {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';

  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: timezone,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Converts a Date or ISO string to YYYY-MM-DD for <input type="date">.
 */
export function toDateInputValue(dateValue) {
  const d = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}
