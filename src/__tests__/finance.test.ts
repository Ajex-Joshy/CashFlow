import { describe, it, expect } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  formatMoney,
  parseAmountToPaise,
  paiseToInputString,
  formatDateDisplay,
} from '../lib/money';
import {
  calculateCategoryBreakdown,
  calculatePeriodSummaryMetrics,
  getDateRangeFromPreset,
  buildTimeSeries,
  filterAndSortTransactions,
} from '../lib/analytics';
import {
  isValidISODate,
  validateCategoryPayload,
  validateExpensePayload,
  validateIncomePayload,
} from '../lib/validation';
import { getDb } from '../../server/db';
import { handleApiRequest } from '../../server/apiPlugin';
import type { Category, Transaction } from '../types/finance';

function createMockReqRes(
  method: string,
  url: string,
  body?: unknown,
  headers: Record<string, string> = {}
) {
  const bodyStr = body ? JSON.stringify(body) : '';
  const stream = Readable.from(bodyStr ? [Buffer.from(bodyStr)] : []) as unknown as IncomingMessage;
  stream.method = method;
  stream.url = url;
  stream.headers = {
    'content-type': 'application/json',
    ...headers,
  };

  let statusCode = 200;
  let responseBody = '';
  const resHeaders: Record<string, string> = {};

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(val: number) {
      statusCode = val;
    },
    setHeader(k: string, v: string) {
      resHeaders[k.toLowerCase()] = v;
    },
    end(chunk?: string) {
      if (chunk) responseBody += chunk;
    },
  } as unknown as ServerResponse;

  return {
    req: stream,
    res,
    getStatus: () => statusCode,
    getJson: () => (responseBody ? JSON.parse(responseBody) : null),
  };
}

describe('Money Representation & Indian Formatting', () => {
  it('parses rupee strings into exact integer paise without floating-point drift', () => {
    expect(parseAmountToPaise('19.99')).toBe(1999);
    expect(parseAmountToPaise('1,23,456.50')).toBe(12345650);
    expect(parseAmountToPaise('₹ 500')).toBe(50000);
    expect(parseAmountToPaise('0.05')).toBe(5);
    expect(parseAmountToPaise('0')).toBeNull();
    expect(parseAmountToPaise('0', { allowZero: true })).toBe(0);
    expect(parseAmountToPaise('-250')).toBeNull();
    expect(parseAmountToPaise('abc')).toBeNull();
    expect(parseAmountToPaise('12.345')).toBeNull();
  });

  it('formats integer paise using Indian numbering system (en-IN)', () => {
    expect(formatMoney(0)).toBe('₹0');
    expect(formatMoney(45000)).toBe('₹450');
    expect(formatMoney(12345600)).toBe('₹1,23,456');
    expect(formatMoney(12345675)).toBe('₹1,23,456.75');
    expect(formatMoney(1000000000)).toBe('₹1,00,00,000');
    expect(formatMoney(-250000, { showSign: true })).toBe('-₹2,500');
    expect(formatMoney(250000, { showSign: true })).toBe('+₹2,500');
  });

  it('converts paise back to editable input string', () => {
    expect(paiseToInputString(150000)).toBe('1500');
    expect(paiseToInputString(150050)).toBe('1500.50');
    expect(paiseToInputString(150005)).toBe('1500.05');
  });

  it('formats dates accurately across formats', () => {
    expect(formatDateDisplay('2026-10-29', 'DD MMM YYYY')).toBe('29 Oct 2026');
    expect(formatDateDisplay('2026-10-29', 'DD/MM/YYYY')).toBe('29/10/2026');
    expect(formatDateDisplay('2026-10-29', 'YYYY-MM-DD')).toBe('2026-10-29');
  });
});

describe('Validation Logic', () => {
  it('validates calendar dates including leap years', () => {
    expect(isValidISODate('2026-10-29')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false); // 2026 is not leap year
    expect(isValidISODate('2024-02-29')).toBe(true); // 2024 is leap year
    expect(isValidISODate('2026-13-01')).toBe(false);
  });

  it('validates expense payloads and checks category existence', () => {
    const validCategories = new Set(['cat-food', 'cat-rent']);
    expect(
      validateExpensePayload(
        {
          categoryId: 'cat-food',
          title: 'Lunch at MTR',
          amountPaise: 32000,
          transactionDate: '2026-10-29',
        },
        validCategories
      ).valid
    ).toBe(true);

    expect(
      validateExpensePayload(
        {
          categoryId: 'cat-unknown',
          title: 'Lunch',
          amountPaise: 32000,
          transactionDate: '2026-10-29',
        },
        validCategories
      ).valid
    ).toBe(false);

    expect(
      validateExpensePayload({
        categoryId: 'cat-food',
        title: '',
        amountPaise: -100,
        transactionDate: 'invalid',
      }).valid
    ).toBe(false);
  });

  it('validates income and category payloads', () => {
    expect(
      validateIncomePayload({
        incomeSource: 'Salary',
        amountPaise: 10000000,
        transactionDate: '2026-10-01',
      }).valid
    ).toBe(true);

    expect(
      validateCategoryPayload({
        name: 'Fitness',
        color: '#10B981',
        icon: 'Dumbbell',
        monthlyBudgetPaise: 300000,
      }).valid
    ).toBe(true);
  });
});

describe('Financial & Analytics Calculations', () => {
  const sampleTransactions: Transaction[] = [
    {
      id: 't1',
      userId: 'u1',
      type: 'income',
      title: 'October Salary',
      amountPaise: 10000000, // ₹1,00,000
      transactionDate: '2026-10-01',
      categoryId: null,
      incomeSource: 'Salary',
      paymentMethod: 'Bank Transfer',
      mealSlot: null,
      notes: null,
      createdAt: '2026-10-01T10:00:00Z',
      updatedAt: '2026-10-01T10:00:00Z',
    },
    {
      id: 't2',
      userId: 'u1',
      type: 'expense',
      title: 'Apartment Rent',
      amountPaise: 2500000, // ₹25,000
      transactionDate: '2026-10-05',
      categoryId: 'c-rent',
      categoryName: 'Rent',
      incomeSource: null,
      paymentMethod: 'UPI',
      mealSlot: null,
      notes: null,
      createdAt: '2026-10-05T09:00:00Z',
      updatedAt: '2026-10-05T09:00:00Z',
    },
    {
      id: 't3',
      userId: 'u1',
      type: 'expense',
      title: 'Groceries',
      amountPaise: 500000, // ₹5,000
      transactionDate: '2026-10-12',
      categoryId: 'c-groc',
      categoryName: 'Groceries',
      incomeSource: null,
      paymentMethod: 'UPI',
      mealSlot: null,
      notes: null,
      createdAt: '2026-10-12T12:00:00Z',
      updatedAt: '2026-10-12T12:00:00Z',
    },
    // Previous month transaction
    {
      id: 't4',
      userId: 'u1',
      type: 'expense',
      title: 'September Rent',
      amountPaise: 2500000, // ₹25,000
      transactionDate: '2026-09-05',
      categoryId: 'c-rent',
      categoryName: 'Rent',
      incomeSource: null,
      paymentMethod: 'UPI',
      mealSlot: null,
      notes: null,
      createdAt: '2026-09-05T09:00:00Z',
      updatedAt: '2026-09-05T09:00:00Z',
    },
  ];

  it('distinguishes period net cash flow from cumulative available balance with opening balance', () => {
    const range = getDateRangeFromPreset('this_month', '2026-10-29');
    const summary = calculatePeriodSummaryMetrics(
      sampleTransactions,
      range,
      {
        openingBalancePaise: 5000000, // ₹50,000 opening balance
        openingBalanceDate: '2026-01-01',
      },
      '2026-10-29'
    );

    // Period Income (Oct) = ₹1,00,000
    expect(summary.totalIncomePaise).toBe(10000000);
    // Period Expense (Oct) = ₹25,000 + ₹5,000 = ₹30,000
    expect(summary.totalExpensePaise).toBe(3000000);
    // Period Net Cash Flow = ₹70,000 (Opening balance NOT treated as income)
    expect(summary.netCashFlowPaise).toBe(7000000);
    // Available Balance = ₹50,000 (opening) + ₹1,00,000 (Oct income) - ₹30,000 (Oct exp) - ₹25,000 (Sep exp) = ₹95,000
    expect(summary.availableBalancePaise).toBe(9500000);
    expect(summary.savingsRatePercent).toBe(70);
    // Previous period (Sep) had ₹25,000 expense, Oct has ₹30,000 (+20%)
    expect(summary.previousPeriod?.expenseChangePercent).toBe(20);
    // Previous period had ₹0 income, so incomeChangePercent must be null (no division by zero)
    expect(summary.previousPeriod?.incomeChangePercent).toBeNull();
  });

  it('calculates category breakdown and percentages accurately', () => {
    const categories: Category[] = [
      {
        id: 'c-rent',
        userId: 'u1',
        name: 'Rent',
        slug: 'rent',
        color: '#4F46E5',
        icon: 'Home',
        type: 'expense',
        monthlyBudgetPaise: 2500000,
        isDefault: true,
        isArchived: false,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'c-groc',
        userId: 'u1',
        name: 'Groceries',
        slug: 'groceries',
        color: '#059669',
        icon: 'ShoppingBasket',
        type: 'expense',
        monthlyBudgetPaise: 1000000,
        isDefault: true,
        isArchived: false,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const breakdown = calculateCategoryBreakdown(sampleTransactions, categories, {
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    });

    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].name).toBe('Rent');
    expect(breakdown[0].amountPaise).toBe(2500000);
    expect(breakdown[0].percentageOfTotal).toBe(83.3);
    expect(breakdown[1].name).toBe('Groceries');
    expect(breakdown[1].amountPaise).toBe(500000);
    expect(breakdown[1].percentageOfTotal).toBe(16.7);
  });

  it('filters and sorts transactions and builds time series', () => {
    const filtered = filterAndSortTransactions(sampleTransactions, {
      type: 'expense',
      startDate: '2026-10-01',
      endDate: '2026-10-31',
      sortBy: 'amountPaise',
      sortOrder: 'asc',
    });
    expect(filtered).toHaveLength(2);
    expect(filtered[0].title).toBe('Groceries');
    expect(filtered[1].title).toBe('Apartment Rent');

    const series = buildTimeSeries(
      sampleTransactions,
      { startDate: '2026-10-01', endDate: '2026-10-15' },
      'daily'
    );
    expect(series).toHaveLength(15);
    const oct5 = series.find((p) => p.bucketKey === '2026-10-05');
    expect(oct5?.expensePaise).toBe(2500000);
  });
});

describe('SQLite Database & API CRUD + Per-User Isolation', () => {
  it('supports full transaction and category lifecycle with duplicate & reassignment safeguards', async () => {
    const db = getDb(':memory:');

    // 1. Unauthenticated bootstrap returns user: null (no auto-seeded fake user)
    const unauthBoot = createMockReqRes('GET', '/api/bootstrap');
    await handleApiRequest(unauthBoot.req, unauthBoot.res, db);
    expect(unauthBoot.getStatus()).toBe(200);
    expect(unauthBoot.getJson().user).toBeNull();

    // 2. Register User 1
    const regUser1 = createMockReqRes('POST', '/api/auth/register', {
      email: 'user1@example.com',
      fullName: 'User One',
      password: 'password123',
    });
    await handleApiRequest(regUser1.req, regUser1.res, db);
    expect(regUser1.getStatus()).toBe(201);
    const bootData = regUser1.getJson();
    expect(bootData.categories.length).toBe(12);
    const token = bootData.sessionToken as string;
    const foodCat = bootData.categories.find((c: Category) => c.slug === 'food');
    const miscCat = bootData.categories.find((c: Category) => c.slug === 'miscellaneous');

    // 3. Create an expense (past date, verify created_at is current server UTC timestamp and mealSlot is persisted)
    const createExp = createMockReqRes(
      'POST',
      '/api/transactions',
      {
        type: 'expense',
        categoryId: foodCat.id,
        title: 'Masala Dosa & Filter Coffee',
        amountPaise: 24000,
        transactionDate: '2026-10-15',
        paymentMethod: 'UPI',
        mealSlot: 'morning',
        notes: 'Breakfast',
      },
      { authorization: `Bearer ${token}` }
    );
    await handleApiRequest(createExp.req, createExp.res, db);
    expect(createExp.getStatus()).toBe(201);
    const createdTx = createExp.getJson().transaction as Transaction;
    expect(createdTx.transactionDate).toBe('2026-10-15');
    expect(createdTx.createdAt).not.toBe('2026-10-15');
    expect(createdTx.amountPaise).toBe(24000);
    expect(createdTx.mealSlot).toBe('morning');

    // 3. Duplicate submission detection
    const dupExp = createMockReqRes(
      'POST',
      '/api/transactions',
      {
        type: 'expense',
        categoryId: foodCat.id,
        title: 'Masala Dosa & Filter Coffee',
        amountPaise: 24000,
        transactionDate: '2026-10-15',
      },
      { authorization: `Bearer ${token}` }
    );
    await handleApiRequest(dupExp.req, dupExp.res, db);
    expect(dupExp.getStatus()).toBe(409);
    expect(dupExp.getJson().code).toBe('DUPLICATE_WARNING');

    // 4. Prevent deleting category in use without reassignment
    const delCatBlocked = createMockReqRes(
      'POST',
      `/api/categories/${foodCat.id}/delete`,
      {},
      { authorization: `Bearer ${token}` }
    );
    await handleApiRequest(delCatBlocked.req, delCatBlocked.res, db);
    expect(delCatBlocked.getStatus()).toBe(409);
    expect(delCatBlocked.getJson().code).toBe('CATEGORY_IN_USE');

    // 5. Reassign and delete category safely
    const delCatReassign = createMockReqRes(
      'POST',
      `/api/categories/${foodCat.id}/delete`,
      { reassignToCategoryId: miscCat.id },
      { authorization: `Bearer ${token}` }
    );
    await handleApiRequest(delCatReassign.req, delCatReassign.res, db);
    expect(delCatReassign.getStatus()).toBe(200);
    const reassignedTx = delCatReassign
      .getJson()
      .transactions.find((t: Transaction) => t.id === createdTx.id);
    expect(reassignedTx.categoryId).toBe(miscCat.id);

    // 6. Register a second user and verify complete data isolation
    const regUser2 = createMockReqRes('POST', '/api/auth/register', {
      email: 'priya@example.com',
      fullName: 'Priya Nair',
      password: 'securePassword123',
    });
    await handleApiRequest(regUser2.req, regUser2.res, db);
    expect(regUser2.getStatus()).toBe(201);
    const user2Data = regUser2.getJson();
    expect(user2Data.transactions).toHaveLength(0);
    expect(user2Data.categories).toHaveLength(12);

    // 7. Verify restore backup preserves category budgets and resolves slug / name
    const restoreReq = createMockReqRes(
      'POST',
      '/api/data/restore',
      {
        backup: {
          categories: [
            {
              name: 'Food',
              slug: 'food',
              color: '#D97706',
              icon: 'Utensils',
              type: 'expense',
              monthlyBudgetPaise: 1200000,
            },
          ],
          transactions: [
            {
              type: 'expense',
              title: 'Supermarket Groceries',
              amountPaise: 350000,
              transactionDate: '2026-10-16',
              categoryId: 'food', // slug instead of uuid
            },
          ],
        },
        mode: 'replace',
      },
      { authorization: `Bearer ${token}` }
    );
    await handleApiRequest(restoreReq.req, restoreReq.res, db);
    expect(restoreReq.getStatus()).toBe(200);
    const restoredData = restoreReq.getJson();
    const restoredFood = restoredData.categories.find((c: Category) => c.slug === 'food');
    expect(restoredFood).toBeDefined();
    expect(restoredFood.monthlyBudgetPaise).toBe(1200000);
    const restoredTx = restoredData.transactions.find((t: Transaction) => t.title === 'Supermarket Groceries');
    expect(restoredTx).toBeDefined();
    expect(restoredTx.categoryId).toBe(restoredFood.id);
  });
});

