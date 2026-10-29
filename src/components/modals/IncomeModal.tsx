import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Sparkles, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  CURRENCY_SYMBOLS,
  getTodayLocalISO,
  paiseToInputString,
  parseAmountToPaise,
} from '../../lib/money';
import { addDaysISO } from '../../lib/analytics';
import {
  DEFAULT_QUICK_INCOME_SUGGESTIONS,
  INCOME_SOURCES,
  PAYMENT_METHODS,
} from '../../lib/constants';

export const IncomeModal: React.FC = () => {
  const {
    user,
    incomeModal,
    closeIncomeModal,
    createIncome,
    updateTransaction,
    formatCurrency,
    setActivePage,
  } = useFinance();

  const incomeSourceOptions = useMemo(() => {
    const list =
      user?.incomeSources && Array.isArray(user.incomeSources) && user.incomeSources.length > 0
        ? user.incomeSources
        : INCOME_SOURCES;
    return (list || []).filter((s) => typeof s === 'string' && s.trim().length > 0);
  }, [user?.incomeSources]);

  const quickIncomeOptions = useMemo(() => {
    const list =
      user?.quickIncomeSuggestions &&
      Array.isArray(user.quickIncomeSuggestions) &&
      user.quickIncomeSuggestions.length > 0
        ? user.quickIncomeSuggestions
        : DEFAULT_QUICK_INCOME_SUGGESTIONS;

    return (list || []).filter(
      (item) => item && typeof item.title === 'string' && item.title.trim().length > 0
    );
  }, [user?.quickIncomeSuggestions]);

  const showDepositMethod = Boolean(user?.enableDepositMethod);
  const paymentMethodOptions = useMemo(() => {
    const list =
      user?.paymentMethods && Array.isArray(user.paymentMethods) && user.paymentMethods.length > 0
        ? user.paymentMethods
        : PAYMENT_METHODS;
    return (list || []).filter((m) => typeof m === 'string' && m.trim().length > 0);
  }, [user?.paymentMethods]);

  const { open, editingTransaction } = incomeModal;
  const isEditing = Boolean(editingTransaction);

  const [title, setTitle] = useState<string>('');
  const [incomeSource, setIncomeSource] = useState<string>('Salary');
  const [amountInput, setAmountInput] = useState<string>('');
  const [transactionDate, setTransactionDate] = useState<string>(getTodayLocalISO());
  const [paymentMethod, setPaymentMethod] = useState<string>('Bank Transfer');
  const [notes, setNotes] = useState<string>('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const titleInputRef = useRef<HTMLInputElement>(null);

  const todayISO = getTodayLocalISO();
  const yesterdayISO = addDaysISO(todayISO, -1);

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setServerError(null);

    if (editingTransaction) {
      setTitle(editingTransaction.title || '');
      setIncomeSource(editingTransaction.incomeSource || incomeSourceOptions[0] || 'Salary');
      setAmountInput(paiseToInputString(editingTransaction.amountPaise));
      setTransactionDate(editingTransaction.transactionDate);
      setPaymentMethod(
        editingTransaction.paymentMethod ||
          (showDepositMethod ? paymentMethodOptions[0] || 'Bank Transfer' : '')
      );
      setNotes(editingTransaction.notes || '');
    } else {
      setTitle('');
      setIncomeSource(incomeSourceOptions[0] || 'Salary');
      setAmountInput('');
      setTransactionDate(getTodayLocalISO());
      setPaymentMethod(showDepositMethod ? paymentMethodOptions[0] || 'Bank Transfer' : '');
      setNotes('');
    }

    setTimeout(() => {
      titleInputRef.current?.focus();
    }, 40);
  }, [open, editingTransaction, incomeSourceOptions, showDepositMethod, paymentMethodOptions]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeIncomeModal();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, closeIncomeModal]);

  const parsedPaise = useMemo(() => parseAmountToPaise(amountInput), [amountInput]);
  const currencySymbol = CURRENCY_SYMBOLS[user?.currency || 'INR'] || '₹';

  const applyQuickIncome = (suggestedTitle: string, suggestedSource: string) => {
    setTitle(suggestedTitle);
    const match = incomeSourceOptions.find(
      (s) => s.toLowerCase() === suggestedSource.toLowerCase()
    );
    if (match) {
      setIncomeSource(match);
    } else if (suggestedSource) {
      setIncomeSource(suggestedSource);
    }
    setFieldErrors((prev) => ({ ...prev, title: '', incomeSource: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const errors: Record<string, string> = {};
    if (!title.trim()) {
      errors.title = 'Please enter an income title (e.g., Monthly Allowance, October Salary).';
    } else if (title.trim().length > 160) {
      errors.title = 'Title must be 160 characters or fewer.';
    }

    if (!incomeSource.trim()) {
      errors.incomeSource = 'Please specify who or where this income is from (e.g., Mom, Salary).';
    } else if (incomeSource.trim().length > 100) {
      errors.incomeSource = 'Income source must be 100 characters or fewer.';
    }

    if (parsedPaise === null || parsedPaise <= 0) {
      errors.amount = 'Enter a valid positive income amount.';
    }
    if (!transactionDate || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
      errors.transactionDate = 'Please select a valid income date.';
    }
    if (showDepositMethod && !paymentMethod.trim()) {
      errors.paymentMethod = 'Please select a deposit method.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    setIsSubmitting(true);

    try {
      const effectivePaymentMethod = showDepositMethod ? paymentMethod.trim() : null;
      if (isEditing && editingTransaction) {
        const res = await updateTransaction(editingTransaction.id, {
          type: 'income',
          title: title.trim(),
          incomeSource: incomeSource.trim(),
          amountPaise: parsedPaise!,
          transactionDate,
          paymentMethod: effectivePaymentMethod,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Could not update income');
        } else {
          closeIncomeModal();
        }
      } else {
        const res = await createIncome({
          title: title.trim(),
          incomeSource: incomeSource.trim(),
          amountPaise: parsedPaise!,
          transactionDate,
          paymentMethod: effectivePaymentMethod,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Could not save income');
        } else {
          closeIncomeModal();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="income-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#14161B] border-t sm:border border-stone-200 dark:border-stone-800 shadow-elevated flex flex-col max-h-[92vh] sm:max-h-[90vh] my-0 sm:my-8">
        {/* Mobile Drag Indicator */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>

        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200/80 dark:border-stone-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h2
              id="income-modal-title"
              className="text-base font-semibold text-stone-900 dark:text-stone-100"
            >
              {isEditing ? 'Edit Income' : 'Record Income'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeIncomeModal}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1 overscroll-contain" noValidate>
          {/* Quick-Entry Chips (when recording new income) */}
          {!isEditing && quickIncomeOptions.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Quick fill</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeIncomeModal();
                    setActivePage('settings');
                  }}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  Customize
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickIncomeOptions.map((item, idx) => (
                  <button
                    key={`${item.title}-${idx}`}
                    type="button"
                    onClick={() => applyQuickIncome(item.title, item.source)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      title === item.title
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-stone-50 dark:bg-stone-800/60 text-stone-600 dark:text-stone-300 border-stone-200/80 dark:border-stone-700/70 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1. Income Title / Received For (Separate Field) */}
          <div>
            <label
              htmlFor="income-title-input"
              className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
            >
              Income Title / Received For <span className="text-emerald-600">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="income-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: '' }));
              }}
              placeholder="e.g., Monthly Allowance, October Salary, Freelance Web App"
              className={`w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 transition-all ${
                fieldErrors.title
                  ? 'border-rose-400 focus:ring-rose-500/20'
                  : 'border-stone-200 dark:border-stone-700/80 focus:border-emerald-600 focus:ring-emerald-500/20'
              }`}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.title}
              </p>
            )}
          </div>

          {/* 2. Income Source (Separate Field) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="income-source-input"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400"
              >
                Income Source (Payer / Stream) <span className="text-emerald-600">*</span>
              </label>
              <span className="text-[11px] text-stone-400">
                Choose pill or type custom
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {incomeSourceOptions.map((src) => {
                const active = incomeSource.toLowerCase() === src.toLowerCase();
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      setIncomeSource(src);
                      if (fieldErrors.incomeSource) {
                        setFieldErrors((prev) => ({ ...prev, incomeSource: '' }));
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-stone-50 dark:bg-stone-800/60 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>
            <input
              id="income-source-input"
              type="text"
              value={incomeSource}
              onChange={(e) => {
                setIncomeSource(e.target.value);
                if (fieldErrors.incomeSource) {
                  setFieldErrors((prev) => ({ ...prev, incomeSource: '' }));
                }
              }}
              placeholder="Or enter custom source (e.g., Mom, Papa, Google, Client)…"
              className={`w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 transition-all ${
                fieldErrors.incomeSource
                  ? 'border-rose-400 focus:ring-rose-500/20'
                  : 'border-stone-200 dark:border-stone-700/80 focus:border-emerald-600 focus:ring-emerald-500/20'
              }`}
            />
            {fieldErrors.incomeSource && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.incomeSource}
              </p>
            )}
          </div>

          {/* 3. Amount + Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="income-amount-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  Amount ({currencySymbol}) <span className="text-emerald-600">*</span>
                </label>
                {parsedPaise !== null && parsedPaise > 0 && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{formatCurrency(parsedPaise)}
                  </span>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500 dark:text-stone-400 select-none">
                  {currencySymbol}
                </span>
                <input
                  id="income-amount-input"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (fieldErrors.amount) setFieldErrors((prev) => ({ ...prev, amount: '' }));
                  }}
                  placeholder="0.00"
                  className={`w-full pl-8 pr-3.5 py-2.5 rounded-xl text-base sm:text-sm font-semibold tabular-nums bg-stone-50/70 dark:bg-[#1C1F26] border text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 transition-all ${
                    fieldErrors.amount
                      ? 'border-rose-400 focus:ring-rose-500/20'
                      : 'border-stone-200 dark:border-stone-700/80 focus:border-emerald-600 focus:ring-emerald-500/20'
                  }`}
                />
              </div>
              {fieldErrors.amount && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.amount}
                </p>
              )}
            </div>

            <div className="sm:col-span-6">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="income-date-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  Income Date <span className="text-emerald-600">*</span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setTransactionDate(todayISO)}
                    className={`text-[11px] px-1.5 py-0.5 rounded font-medium transition-colors ${
                      transactionDate === todayISO
                        ? 'bg-stone-900 text-white dark:bg-stone-200 dark:text-stone-900'
                        : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransactionDate(yesterdayISO)}
                    className={`text-[11px] px-1.5 py-0.5 rounded font-medium transition-colors ${
                      transactionDate === yesterdayISO
                        ? 'bg-stone-900 text-white dark:bg-stone-200 dark:text-stone-900'
                        : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    Yest
                  </button>
                </div>
              </div>
              <div className="relative">
                <Calendar className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="income-date-input"
                  type="date"
                  value={transactionDate}
                  onChange={(e) => {
                    setTransactionDate(e.target.value);
                    if (fieldErrors.transactionDate) {
                      setFieldErrors((prev) => ({ ...prev, transactionDate: '' }));
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700/80 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              {fieldErrors.transactionDate && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.transactionDate}
                </p>
              )}
            </div>
          </div>

          {/* 4. Deposit Mode (shown & required only when enabled in Settings) */}
          {showDepositMethod && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  Deposit Method <span className="text-emerald-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    closeIncomeModal();
                    setActivePage('settings');
                  }}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  Customize
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {paymentMethodOptions.map((method) => {
                  const active = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(method);
                        if (fieldErrors.paymentMethod) {
                          setFieldErrors((prev) => ({ ...prev, paymentMethod: '' }));
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-50/80 dark:bg-[#1C1F26] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700/80 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.paymentMethod && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.paymentMethod}
                </p>
              )}
            </div>
          )}

          {/* 5. Notes */}
          <div>
            <label
              htmlFor="income-note-input"
              className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
            >
              Notes <span className="text-stone-400 font-normal">(Optional)</span>
            </label>
            <input
              id="income-note-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Invoice number, tax deduction details, or memo…"
              className="w-full px-3.5 py-2 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700/80 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={closeIncomeModal}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 dark:hover:bg-stone-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-50 shadow-sm"
            >
              {isSubmitting
                ? 'Saving…'
                : isEditing
                  ? 'Save Changes'
                  : 'Save Income'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
