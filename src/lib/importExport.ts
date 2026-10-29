import { Asset, Category, Liability, MealSlot, Transaction } from '../types/finance';
import { parseAmountToPaise } from './money';

export interface ParsedCSVRow {
  index: number;
  transactionDate: string; // YYYY-MM-DD
  type: 'expense' | 'income';
  title: string;
  amountPaise: number;
  categoryName?: string;
  categoryId?: string;
  incomeSource?: string;
  paymentMethod?: string;
  mealSlot?: MealSlot;
  placeName?: string;
  notes?: string;
  isValid: boolean;
  error?: string;
}

export interface CSVParseResult {
  totalRows: number;
  validRows: ParsedCSVRow[];
  invalidRows: ParsedCSVRow[];
  totalExpensePaise: number;
  totalIncomePaise: number;
}

export interface JSONBackupData {
  exportedAt?: string;
  user?: any;
  categories?: any[];
  transactions?: any[];
  assets?: any[];
  liabilities?: any[];
}

export interface JSONBackupValidation {
  isValid: boolean;
  error?: string;
  exportedAt?: string;
  categoryCount: number;
  transactionCount: number;
  assetCount: number;
  liabilityCount: number;
  data: JSONBackupData;
}

/**
 * Robust CSV line splitter that handles quoted commas and escaped quotes ("").
 */
export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip next quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Normalize dates like YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, YYYY/MM/DD to YYYY-MM-DD
 */
export function normalizeDateToISO(raw: string): string | null {
  if (!raw) return null;
  const clean = raw.trim().split('T')[0].split(' ')[0];

  // Matches YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Matches DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }

  // Fallback to JS Date
  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

/**
 * Parse and validate a CSV string of transactions
 */
export function parseTransactionsCSV(
  csvContent: string,
  categories: Category[]
): CSVParseResult {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      totalExpensePaise: 0,
      totalIncomePaise: 0,
    };
  }

  // Detect header indices
  const headerCells = parseCSVLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (...keywords: string[]) => {
    return headerCells.findIndex((cell) => keywords.some((kw) => cell.includes(kw)));
  };

  const dateIdx = findCol('date', 'txndate', 'transactiondate', 'time');
  const typeIdx = findCol('type', 'txntype', 'transactiontype');
  const titleIdx = findCol('title', 'spendfor', 'description', 'narration', 'merchant', 'name');
  const catIdx = findCol('category', 'categorysource', 'categoryname', 'source');
  const amountInrIdx = findCol('amountinr', 'amount', 'amt');
  const amountPaiseIdx = findCol('amountpaise');
  const debitIdx = findCol('debit', 'withdrawal', 'outflow');
  const creditIdx = findCol('credit', 'deposit', 'inflow');
  const paymentIdx = findCol('paymentmethod', 'payment', 'mode', 'method');
  const notesIdx = findCol('notes', 'note', 'remark', 'remarks');
  const mealIdx = findCol('mealtime', 'mealslot', 'meal');
  const placeIdx = findCol('restaurant', 'theater', 'theatre', 'venue', 'place', 'restauranttheaterplace');

  const validRows: ParsedCSVRow[] = [];
  const invalidRows: ParsedCSVRow[] = [];
  let totalExpensePaise = 0;
  let totalIncomePaise = 0;

  // Active categories map for quick matching
  const catNameMap = new Map<string, Category>();
  categories.forEach((c) => {
    catNameMap.set(c.name.toLowerCase(), c);
    catNameMap.set(c.slug.toLowerCase(), c);
  });

  const defaultCat =
    categories.find((c) => c.slug === 'miscellaneous') ||
    categories.find((c) => c.slug === 'food') ||
    categories[0];

  // Process data lines
  for (let i = 1; i < lines.length; i++) {
    const rawCells = parseCSVLine(lines[i]);
    if (rawCells.length === 0 || rawCells.every((c) => c === '')) continue;

    const rowIdx = i;
    const rawDate = dateIdx !== -1 ? rawCells[dateIdx] : '';
    const isoDate = normalizeDateToISO(rawDate);

    if (!isoDate) {
      invalidRows.push({
        index: rowIdx,
        transactionDate: rawDate || 'Missing',
        type: 'expense',
        title: titleIdx !== -1 ? rawCells[titleIdx] || 'Untitled' : 'Untitled',
        amountPaise: 0,
        isValid: false,
        error: 'Invalid or missing date (Expected YYYY-MM-DD or DD/MM/YYYY)',
      });
      continue;
    }

    // Determine type & amount
    let type: 'expense' | 'income' = 'expense';
    let amountPaise = 0;

    if (amountPaiseIdx !== -1 && rawCells[amountPaiseIdx]) {
      const parsed = parseInt(rawCells[amountPaiseIdx], 10);
      if (!isNaN(parsed) && parsed > 0) {
        amountPaise = parsed;
      }
    }

    if (amountPaise === 0) {
      // Check Debit vs Credit columns first
      if (debitIdx !== -1 && rawCells[debitIdx]) {
        const parsed = parseAmountToPaise(rawCells[debitIdx]);
        if (parsed && parsed > 0) {
          type = 'expense';
          amountPaise = parsed;
        }
      } else if (creditIdx !== -1 && rawCells[creditIdx]) {
        const parsed = parseAmountToPaise(rawCells[creditIdx]);
        if (parsed && parsed > 0) {
          type = 'income';
          amountPaise = parsed;
        }
      } else if (amountInrIdx !== -1 && rawCells[amountInrIdx]) {
        const rawAmt = rawCells[amountInrIdx];
        const isNegative = rawAmt.includes('-');
        const parsed = parseAmountToPaise(rawAmt.replace('-', ''));
        if (parsed && parsed > 0) {
          amountPaise = parsed;
          if (isNegative) {
            type = 'expense';
          }
        }
      }
    }

    // Check explicit type column
    if (typeIdx !== -1 && rawCells[typeIdx]) {
      const t = rawCells[typeIdx].toLowerCase();
      if (t.includes('inc') || t.includes('credit') || t.includes('deposit')) {
        type = 'income';
      } else if (t.includes('exp') || t.includes('debit') || t.includes('spend')) {
        type = 'expense';
      }
    }

    if (amountPaise <= 0) {
      invalidRows.push({
        index: rowIdx,
        transactionDate: isoDate,
        type,
        title: titleIdx !== -1 ? rawCells[titleIdx] || 'Untitled' : 'Untitled',
        amountPaise: 0,
        isValid: false,
        error: 'Invalid or missing amount',
      });
      continue;
    }

    const title =
      (titleIdx !== -1 ? rawCells[titleIdx] : '') ||
      (catIdx !== -1 ? rawCells[catIdx] : '') ||
      (type === 'income' ? 'Income' : 'Expense');

    const catOrSource = catIdx !== -1 ? rawCells[catIdx] : '';
    let categoryId: string | undefined;
    let categoryName: string | undefined;
    let incomeSource: string | undefined;

    if (type === 'expense') {
      const matched = catOrSource ? catNameMap.get(catOrSource.toLowerCase()) : null;
      if (matched) {
        categoryId = matched.id;
        categoryName = matched.name;
      } else if (defaultCat) {
        categoryId = defaultCat.id;
        categoryName = defaultCat.name;
      }
    } else {
      incomeSource = catOrSource || title || 'Other Income';
    }

    const paymentMethod = paymentIdx !== -1 ? rawCells[paymentIdx] : undefined;
    const notes = notesIdx !== -1 ? rawCells[notesIdx] : undefined;
    const placeName = placeIdx !== -1 && rawCells[placeIdx] ? rawCells[placeIdx].trim() : undefined;

    let mealSlot: MealSlot | undefined;
    if (mealIdx !== -1 && rawCells[mealIdx]) {
      const m = rawCells[mealIdx].toLowerCase();
      if (m.includes('break') || m.includes('morn')) mealSlot = 'morning';
      else if (m.includes('lunch') || m.includes('noon')) mealSlot = 'noon';
      else if (m.includes('snack') || m.includes('even')) mealSlot = 'evening';
      else if (m.includes('din') || m.includes('night')) mealSlot = 'night';
      else if (m.includes('mess')) mealSlot = 'mess';
    }

    validRows.push({
      index: rowIdx,
      transactionDate: isoDate,
      type,
      title: title.slice(0, 100),
      amountPaise,
      categoryId,
      categoryName,
      incomeSource,
      paymentMethod: paymentMethod || undefined,
      mealSlot,
      placeName: placeName || undefined,
      notes: notes || undefined,
      isValid: true,
    });

    if (type === 'expense') {
      totalExpensePaise += amountPaise;
    } else {
      totalIncomePaise += amountPaise;
    }
  }

  return {
    totalRows: validRows.length + invalidRows.length,
    validRows,
    invalidRows,
    totalExpensePaise,
    totalIncomePaise,
  };
}

/**
 * Validate a JSON backup file content
 */
export function validateJSONBackup(jsonString: string): JSONBackupValidation {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object') {
      return {
        isValid: false,
        error: 'Invalid JSON: Expected a JSON object.',
        categoryCount: 0,
        transactionCount: 0,
        assetCount: 0,
        liabilityCount: 0,
        data: {},
      };
    }

    const transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const categories = Array.isArray(parsed.categories) ? parsed.categories : [];
    const assets = Array.isArray(parsed.assets) ? parsed.assets : [];
    const liabilities = Array.isArray(parsed.liabilities) ? parsed.liabilities : [];

    if (transactions.length === 0 && categories.length === 0 && assets.length === 0) {
      return {
        isValid: false,
        error: 'Backup file contains no transactions, categories, or assets.',
        categoryCount: 0,
        transactionCount: 0,
        assetCount: 0,
        liabilityCount: 0,
        data: {},
      };
    }

    return {
      isValid: true,
      exportedAt: parsed.exportedAt || undefined,
      categoryCount: categories.length,
      transactionCount: transactions.length,
      assetCount: assets.length,
      liabilityCount: liabilities.length,
      data: {
        exportedAt: parsed.exportedAt,
        user: parsed.user,
        categories,
        transactions,
        assets,
        liabilities,
      },
    };
  } catch (err: any) {
    return {
      isValid: false,
      error: `Failed to parse JSON: ${err?.message || 'Syntax error'}`,
      categoryCount: 0,
      transactionCount: 0,
      assetCount: 0,
      liabilityCount: 0,
      data: {},
    };
  }
}
