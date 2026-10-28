import { CurrencyCode, DateFormatOption, NumberFormatLocale } from '../types/finance';

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

/**
 * Safely parses a user-entered currency string (e.g., "1,250.50", "499", "₹1,200.05")
 * into exact integer paise (minor units) without IEEE-754 floating-point rounding drift.
 * Returns null if the input is invalid, non-finite, or negative (unless allowNegative is true).
 */
export function parseAmountToPaise(
  rawInput: string | number,
  options: { allowZero?: boolean; allowNegative?: boolean } = {}
): number | null {
  const { allowZero = false, allowNegative = false } = options;

  if (typeof rawInput === 'number') {
    if (!Number.isFinite(rawInput)) return null;
    const paise = Math.round(rawInput * 100);
    if (!allowNegative && paise < 0) return null;
    if (!allowZero && paise === 0) return null;
    if (Math.abs(paise) > 99999999999) return null;
    return paise;
  }

  if (typeof rawInput !== 'string') return null;

  // Strip currency symbols, spaces, and thousands separators
  const cleaned = rawInput.replace(/[₹$€£,\s]/g, '').trim();
  if (!cleaned) return null;

  // Match optional sign, digits, and up to 2 decimal places
  const match = /^([+-])?(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;

  const sign = match[1] === '-' ? -1 : 1;
  if (sign < 0 && !allowNegative) return null;

  const wholePartStr = match[2];
  const fractionPartStr = (match[3] || '').padEnd(2, '0');

  // Guard against absurdly large inputs (> 999,999,999.99)
  if (wholePartStr.length > 9) return null;

  const wholeUnits = Number.parseInt(wholePartStr, 10);
  const minorUnits = Number.parseInt(fractionPartStr, 10);

  if (!Number.isSafeInteger(wholeUnits) || !Number.isSafeInteger(minorUnits)) {
    return null;
  }

  const totalPaise = sign * (wholeUnits * 100 + minorUnits);

  if (!allowZero && totalPaise === 0) return null;
  if (!allowNegative && totalPaise < 0) return null;

  return totalPaise;
}

/**
 * Converts integer paise back to a clean editable decimal string (e.g., 125050 -> "1250.50", 50000 -> "500")
 */
export function paiseToInputString(paise: number): string {
  if (!Number.isFinite(paise)) return '';
  const absPaise = Math.abs(Math.round(paise));
  const sign = paise < 0 ? '-' : '';
  const whole = Math.floor(absPaise / 100);
  const fraction = absPaise % 100;
  if (fraction === 0) {
    return `${sign}${whole}`;
  }
  return `${sign}${whole}.${String(fraction).padStart(2, '0')}`;
}

/**
 * Formats integer grouping according to Indian numbering system (1,23,45,678)
 * or international numbering system (12,345,678).
 */
export function formatIntegerGrouping(
  nonNegativeIntStr: string,
  locale: NumberFormatLocale = 'en-IN'
): string {
  if (nonNegativeIntStr.length <= 3) return nonNegativeIntStr;

  if (locale === 'en-IN') {
    const lastThree = nonNegativeIntStr.slice(-3);
    const otherNumbers = nonNegativeIntStr.slice(0, -3);
    const groupedOthers = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return `${groupedOthers},${lastThree}`;
  }

  return nonNegativeIntStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatMoneyOptions {
  currency?: CurrencyCode;
  numberFormat?: NumberFormatLocale;
  showSign?: boolean;
  alwaysShowDecimals?: boolean;
  compact?: boolean;
}

/**
 * Formats integer paise into a human-readable currency string using Indian numbering by default.
 * Example: 12345600 -> "₹1,23,456" | 12345650 -> "₹1,23,456.50"
 */
export function formatMoney(
  paise: number,
  options: FormatMoneyOptions = {}
): string {
  const {
    currency = 'INR',
    numberFormat = 'en-IN',
    showSign = false,
    alwaysShowDecimals = false,
    compact = false,
  } = options;

  if (!Number.isFinite(paise)) {
    return `${CURRENCY_SYMBOLS[currency]}0`;
  }

  const roundedPaise = Math.round(paise);
  const isNegative = roundedPaise < 0;
  const isPositive = roundedPaise > 0;
  const absPaise = Math.abs(roundedPaise);
  const symbol = CURRENCY_SYMBOLS[currency] || '₹';

  const signPrefix = isNegative ? '-' : showSign && isPositive ? '+' : '';

  if (compact) {
    const absRupees = absPaise / 100;
    if (numberFormat === 'en-IN') {
      if (absRupees >= 10000000) {
        return `${signPrefix}${symbol}${(absRupees / 10000000).toFixed(2).replace(/\.?0+$/, '')}Cr`;
      }
      if (absRupees >= 100000) {
        return `${signPrefix}${symbol}${(absRupees / 100000).toFixed(2).replace(/\.?0+$/, '')}L`;
      }
      if (absRupees >= 1000) {
        return `${signPrefix}${symbol}${(absRupees / 1000).toFixed(1).replace(/\.0$/, '')}k`;
      }
    } else {
      if (absRupees >= 1000000) {
        return `${signPrefix}${symbol}${(absRupees / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
      }
      if (absRupees >= 1000) {
        return `${signPrefix}${symbol}${(absRupees / 1000).toFixed(1).replace(/\.0$/, '')}k`;
      }
    }
  }

  const wholeUnits = Math.floor(absPaise / 100);
  const minorUnits = absPaise % 100;

  const formattedWhole = formatIntegerGrouping(String(wholeUnits), numberFormat);

  if (minorUnits === 0 && !alwaysShowDecimals) {
    return `${signPrefix}${symbol}${formattedWhole}`;
  }

  return `${signPrefix}${symbol}${formattedWhole}.${String(minorUnits).padStart(2, '0')}`;
}

/**
 * Formats a YYYY-MM-DD date string reliably without timezone shift bugs.
 */
export function formatDateDisplay(
  dateStr: string,
  format: DateFormatOption = 'DD MMM YYYY'
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr || '';
  }

  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const day = Number(dayStr);

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  if (format === 'YYYY-MM-DD') {
    return dateStr;
  }
  if (format === 'DD/MM/YYYY') {
    return `${dayStr}/${monthStr}/${yearStr}`;
  }
  return `${String(day).padStart(2, '0')} ${monthNames[monthIdx] || monthStr} ${year}`;
}

/**
 * Returns today's local date in YYYY-MM-DD format.
 */
export function getTodayLocalISO(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

