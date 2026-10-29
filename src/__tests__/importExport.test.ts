import { describe, expect, it } from 'vitest';
import {
  normalizeDateToISO,
  parseCSVLine,
  parseTransactionsCSV,
  validateJSONBackup,
} from '../lib/importExport';
import { Category } from '../types/finance';

const mockCategories: Category[] = [
  {
    id: 'cat-food',
    userId: 'u1',
    name: 'Food',
    slug: 'food',
    color: '#D97706',
    icon: 'Utensils',
    type: 'expense',
    monthlyBudgetPaise: 1200000,
    isDefault: true,
    isArchived: false,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'cat-petrol',
    userId: 'u1',
    name: 'Petrol & Transport',
    slug: 'petrol-transport',
    color: '#2563EB',
    icon: 'Fuel',
    type: 'expense',
    monthlyBudgetPaise: 600000,
    isDefault: true,
    isArchived: false,
    createdAt: '',
    updatedAt: '',
  },
];

describe('importExport utilities', () => {
  it('parses CSV line with quotes and escaped commas', () => {
    const line = 'tx-1,2026-10-29,EXPENSE,"Lunch with team, pizza",Food,150.50,15050,UPI,"Work notes"';
    const cells = parseCSVLine(line);
    expect(cells).toEqual([
      'tx-1',
      '2026-10-29',
      'EXPENSE',
      'Lunch with team, pizza',
      'Food',
      '150.50',
      '15050',
      'UPI',
      'Work notes',
    ]);
  });

  it('normalizes various date formats to YYYY-MM-DD', () => {
    expect(normalizeDateToISO('2026-10-29')).toBe('2026-10-29');
    expect(normalizeDateToISO('29-10-2026')).toBe('2026-10-29');
    expect(normalizeDateToISO('29/10/2026')).toBe('2026-10-29');
    expect(normalizeDateToISO('2026/10/29')).toBe('2026-10-29');
    expect(normalizeDateToISO('invalid-date')).toBeNull();
  });

  it('parses standard CashFlow exported transactions CSV', () => {
    const csv = `Transaction ID,Date,Type,Title / Spend For,Category / Source,Meal Time (Food),Amount (INR),Amount (Paise),Payment Method,Notes,Created At (UTC)
tx-1,2026-10-29,EXPENSE,Dosa Corner,Food,Breakfast,120.00,12000,UPI,Tasty,2026-10-29T08:00:00Z
tx-2,2026-10-28,INCOME,Freelance Project,Consulting,,50000.00,5000000,Bank Transfer,Client A,2026-10-28T10:00:00Z`;

    const res = parseTransactionsCSV(csv, mockCategories);
    expect(res.totalRows).toBe(2);
    expect(res.validRows.length).toBe(2);
    expect(res.invalidRows.length).toBe(0);

    // Row 1
    expect(res.validRows[0].type).toBe('expense');
    expect(res.validRows[0].title).toBe('Dosa Corner');
    expect(res.validRows[0].categoryId).toBe('cat-food');
    expect(res.validRows[0].amountPaise).toBe(12000);
    expect(res.validRows[0].mealSlot).toBe('morning');

    // Row 2
    expect(res.validRows[1].type).toBe('income');
    expect(res.validRows[1].incomeSource).toBe('Consulting');
    expect(res.validRows[1].amountPaise).toBe(5000000);
    expect(res.totalExpensePaise).toBe(12000);
    expect(res.totalIncomePaise).toBe(5000000);
  });

  it('validates JSON backup data', () => {
    const validJson = JSON.stringify({
      exportedAt: '2026-10-29T12:00:00Z',
      categories: [{ id: 'c1', name: 'Food' }],
      transactions: [{ id: 't1', title: 'Coffee', amountPaise: 2000 }],
    });

    const res = validateJSONBackup(validJson);
    expect(res.isValid).toBe(true);
    expect(res.categoryCount).toBe(1);
    expect(res.transactionCount).toBe(1);

    const invalidJson = 'not a json';
    const badRes = validateJSONBackup(invalidJson);
    expect(badRes.isValid).toBe(false);
  });
});
