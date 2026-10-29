import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { IncomeModal } from '../components/modals/IncomeModal';
import * as FinanceContext from '../context/FinanceContext';

describe('IncomeModal Quick-Fill test', () => {
  it('renders customized quick fill income chips when user configures them', () => {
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
      quickIncomeSuggestions: [
        { title: 'Stipend from College', source: 'Stipend' },
        { title: 'YouTube Sponsorship', source: 'YouTube' },
      ],
      incomeSources: ['Salary', 'Stipend', 'YouTube'],
      enablePaymentMethod: false,
      enableDepositMethod: false,
      paymentMethods: ['UPI', 'Cash'],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    vi.spyOn(FinanceContext, 'useFinance').mockReturnValue({
      user: mockUser,
      categories: [],
      activeCategories: [],
      incomeModal: {
        open: true,
        editingTransaction: null,
      },
      closeIncomeModal: vi.fn(),
      createIncome: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (amount: number) => `₹${(amount / 100).toFixed(2)}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const html = ReactDOMServer.renderToString(<IncomeModal />);
    expect(html).toContain('Stipend from College');
    expect(html).toContain('YouTube Sponsorship');
    expect(html).toContain('Customize');
  });

  it('renders default quick fill options when quickIncomeSuggestions is empty', () => {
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
      quickIncomeSuggestions: [],
      incomeSources: ['Mom', 'Salary', 'Freelance'],
      enablePaymentMethod: false,
      enableDepositMethod: false,
      paymentMethods: ['UPI'],
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    vi.spyOn(FinanceContext, 'useFinance').mockReturnValue({
      user: mockUser,
      categories: [],
      activeCategories: [],
      incomeModal: {
        open: true,
        editingTransaction: null,
      },
      closeIncomeModal: vi.fn(),
      createIncome: vi.fn(),
      updateTransaction: vi.fn(),
      formatCurrency: (amount: number) => `₹${(amount / 100).toFixed(2)}`,
      setActivePage: vi.fn(),
    } as unknown as ReturnType<typeof FinanceContext.useFinance>);

    const html = ReactDOMServer.renderToString(<IncomeModal />);
    expect(html).toContain('Monthly Allowance');
    expect(html).toContain('Monthly Salary');
    expect(html).toContain('Freelance Payout');
  });
});

