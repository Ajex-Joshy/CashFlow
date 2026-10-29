import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { ExpenseModal } from '../components/modals/ExpenseModal';
import * as FinanceContext from '../context/FinanceContext';

describe('ExpenseModal SSR render test', () => {
  it('renders open ExpenseModal with user and categories without crashing', () => {
    const mockCategories = [
      {
        id: 'cat-1',
        userId: 'u1',
        name: 'Food',
        slug: 'food',
        color: '#D97706',
        icon: 'Utensils',
        type: 'expense' as const,
        monthlyBudgetPaise: null,
        isDefault: true,
        isArchived: false,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      {
        id: 'cat-2',
        userId: 'u1',
        name: 'Petrol',
        slug: 'petrol-transport',
        color: '#2563EB',
        icon: 'Fuel',
        type: 'expense' as const,
        monthlyBudgetPaise: null,
        isDefault: true,
        isArchived: false,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ];

    const mockUser = {
      id: 'u1',
      email: 'ajex@example.com',
      fullName: 'Ajex Joshy',
      avatarUrl: null,
      currency: 'INR' as const,
      numberFormat: 'en-IN' as const,
      dateFormat: 'DD MMM YYYY' as const,
      theme: 'light' as const,
      openingBalancePaise: 0,
      openingBalanceDate: '2026-01-01',
      quickExpenseSuggestions: [
        { title: 'Breakfast', categorySlug: 'food', mealSlot: 'morning' as const },
        { title: 'Lunch', categorySlug: 'food', mealSlot: 'noon' as const },
      ],
      incomeSources: ['Salary', 'Freelance'],
      enablePaymentMethod: false,
      enableDepositMethod: false,
      paymentMethods: ['UPI', 'Cash'],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    vi.spyOn(FinanceContext, 'useFinance').mockReturnValue({
      user: mockUser,
      categories: mockCategories,
      activeCategories: mockCategories,
      expenseModal: {
        open: true,
        editingTransaction: null,
        defaultCategoryId: undefined,
      },
      closeExpenseModal: vi.fn(),
      createExpense: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (paise: number) => `₹${paise / 100}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const html = ReactDOMServer.renderToString(<ExpenseModal />);
    expect(html).toContain('Add Expense');
    expect(html).toContain('Breakfast');
    expect(html).toContain('Lunch');
  });

  it('renders null when open is false, and renders modal when open is true without hook order violations', () => {
    const useFinanceSpy = vi.spyOn(FinanceContext, 'useFinance');

    // First render with open: false
    useFinanceSpy.mockReturnValue({
      user: null,
      categories: [],
      activeCategories: [],
      expenseModal: {
        open: false,
        editingTransaction: null,
      },
      closeExpenseModal: vi.fn(),
      createExpense: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (paise: number) => `₹${paise / 100}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const closedHtml = ReactDOMServer.renderToString(<ExpenseModal />);
    expect(closedHtml).toBe('');

    // Second render with open: true (verifies exact hook count consistency)
    useFinanceSpy.mockReturnValue({
      user: null,
      categories: [],
      activeCategories: [],
      expenseModal: {
        open: true,
        editingTransaction: null,
      },
      closeExpenseModal: vi.fn(),
      createExpense: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (paise: number) => `₹${paise / 100}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const openHtml = ReactDOMServer.renderToString(<ExpenseModal />);
    expect(openHtml).toContain('Add Expense');
  });

  it('renders open ExpenseModal when enablePaymentMethod is true', () => {
    const mockUser = {
      id: 'u1',
      email: 'ajex@example.com',
      fullName: 'Ajex Joshy',
      avatarUrl: null,
      currency: 'INR' as const,
      numberFormat: 'en-IN' as const,
      dateFormat: 'DD MMM YYYY' as const,
      theme: 'light' as const,
      openingBalancePaise: 0,
      openingBalanceDate: '2026-01-01',
      quickExpenseSuggestions: [],
      incomeSources: ['Salary'],
      enablePaymentMethod: true,
      enableDepositMethod: true,
      paymentMethods: ['UPI', 'Debit Card'],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    vi.spyOn(FinanceContext, 'useFinance').mockReturnValue({
      user: mockUser,
      categories: [],
      activeCategories: [],
      expenseModal: {
        open: true,
        editingTransaction: null,
      },
      closeExpenseModal: vi.fn(),
      createExpense: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (paise: number) => `₹${paise / 100}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const html = ReactDOMServer.renderToString(<ExpenseModal />);
    expect(html).toContain('Payment Method');
    expect(html).toContain('Debit Card');
  });

  it('renders restaurant name for Food category and theater name for Movie category', () => {
    const foodCat = {
      id: 'cat-food',
      userId: 'u1',
      name: 'Food',
      slug: 'food',
      color: '#D97706',
      icon: 'Utensils',
      type: 'expense' as const,
      monthlyBudgetPaise: null,
      isDefault: true,
      isArchived: false,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    const movieCat = {
      id: 'cat-movie',
      userId: 'u1',
      name: 'Movie',
      slug: 'movie',
      color: '#9333EA',
      icon: 'Film',
      type: 'expense' as const,
      monthlyBudgetPaise: null,
      isDefault: true,
      isArchived: false,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    // 1. Food Category
    vi.spyOn(FinanceContext, 'useFinance').mockReturnValue({
      user: null,
      categories: [foodCat, movieCat],
      activeCategories: [foodCat, movieCat],
      transactions: [],
      expenseModal: {
        open: true,
        editingTransaction: null,
        defaultCategoryId: 'cat-food',
      },
      closeExpenseModal: vi.fn(),
      createExpense: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (paise: number) => `₹${paise / 100}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const foodHtml = ReactDOMServer.renderToString(<ExpenseModal />);
    expect(foodHtml).toContain('Restaurant / Cafe Name');
    expect(foodHtml).toContain('Food Meal Time');

    // 2. Movie Category
    vi.spyOn(FinanceContext, 'useFinance').mockReturnValue({
      user: null,
      categories: [foodCat, movieCat],
      activeCategories: [foodCat, movieCat],
      transactions: [],
      expenseModal: {
        open: true,
        editingTransaction: null,
        defaultCategoryId: 'cat-movie',
      },
      closeExpenseModal: vi.fn(),
      createExpense: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (paise: number) => `₹${paise / 100}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const movieHtml = ReactDOMServer.renderToString(<ExpenseModal />);
    expect(movieHtml).toContain('Theater Name');
  });
});

