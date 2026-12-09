/**
 * Currency Formatting Utilities for Cambodian Riel (KHR ៛) and US Dollar ($)
 */

export const DEFAULT_CURRENCY = 'KHR';

export function getActiveCurrency() {
  try {
    return localStorage.getItem('foodshop_currency') || 'KHR';
  } catch {
    return 'KHR';
  }
}

export function setActiveCurrency(curr) {
  try {
    if (curr) {
      localStorage.setItem('foodshop_currency', String(curr).toUpperCase());
    }
  } catch {}
}

export function getCurrencySymbol(curr = null) {
  const target = String(curr || getActiveCurrency()).toUpperCase();
  return target === 'USD' ? '$' : '៛';
}

export const CURRENCY_SYMBOL = '៛';

/**
 * Format any numeric price or amount according to the target currency
 * For KHR: integer formatted with comma separators, e.g. ៛4,000, ៛10,000, ៛25,000 (no decimals)
 * For USD: $ formatted with 2 decimal places, e.g. $2.50, $10.00
 */
export function formatCurrency(amount, currency = null) {
  const num = parseFloat(amount) || 0;
  const curr = String(currency || getActiveCurrency()).toUpperCase();

  if (curr === 'USD') {
    return `$${num.toFixed(2)}`;
  }

  // Cambodian Riel (KHR ៛)
  return `៛${Math.round(num).toLocaleString('en-US')}`;
}

/**
 * Convenience alias for formatCurrency
 */
export function formatPrice(amount, currency = null) {
  return formatCurrency(amount, currency);
}
