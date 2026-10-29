import { Category, Transaction } from '../types/finance';
import { getCategoryBudgetBucket } from './constants';

export interface CategoryBudgetMetric {
  category: Category;
  budgetPaise: number;
  spentPaise: number;
  remainingPaise: number;
  percentUsed: number | null;
  status: 'comfortable' | 'caution' | 'critical' | 'overbudget' | 'no_budget';
  bucket: 'needs' | 'wants' | 'savings';
  transactionCount: number;
}

export interface MacroBucketMetric {
  id: 'needs' | 'wants' | 'savings';
  label: string;
  targetPercent: number;
  actualSpentPaise: number;
  budgetPaise: number;
  percentOfTotalExpense: number;
  percentOfIncome: number | null;
}

export interface MonthBudgetSummary {
  monthIso: string; // '2026-10'
  monthLabel: string; // 'October 2026'
  daysInMonth: number;
  daysElapsed: number;
  daysRemaining: number;
  isCurrentMonth: boolean;

  totalIncomePaise: number;
  totalExpensePaise: number;
  totalBudgetPaise: number;
  totalBudgetRemainingPaise: number;
  isOverallOverbudget: boolean;

  safeDailySpendPaise: number;
  overbudgetCount: number;

  macroMetrics: Record<'needs' | 'wants' | 'savings', MacroBucketMetric>;
  categoryMetrics: CategoryBudgetMetric[];
  coachInsight: {
    headline: string;
    details: string;
    type: 'success' | 'warning' | 'alert' | 'neutral';
  };
}

export function getMonthDaysInfo(monthIso: string): {
  daysInMonth: number;
  daysElapsed: number;
  daysRemaining: number;
  isCurrentMonth: boolean;
} {
  const [yearStr, monthStr] = monthIso.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10); // 1-12

  // Total days in this month
  const daysInMonth = new Date(year, month, 0).getDate();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  const isCurrentMonth = currentYear === year && currentMonth === month;
  const isPastMonth = year < currentYear || (year === currentYear && month < currentMonth);

  let daysElapsed = daysInMonth;
  let daysRemaining = 0;

  if (isCurrentMonth) {
    daysElapsed = Math.min(daysInMonth, currentDay);
    daysRemaining = Math.max(1, daysInMonth - currentDay);
  } else if (!isPastMonth) {
    // Future month
    daysElapsed = 0;
    daysRemaining = daysInMonth;
  }

  return { daysInMonth, daysElapsed, daysRemaining, isCurrentMonth };
}

export function calculateMonthBudgetSummary(
  monthIso: string,
  categories: Category[],
  transactions: Transaction[]
): MonthBudgetSummary {
  const { daysInMonth, daysElapsed, daysRemaining, isCurrentMonth } = getMonthDaysInfo(monthIso);

  const [yearStr, monthStr] = monthIso.split('-');
  const dateObj = new Date(parseInt(yearStr, 10), parseInt(monthStr, 10) - 1, 1);
  const monthLabel = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Filter transactions for this month
  const monthTxs = transactions.filter((t) => t.transactionDate.startsWith(monthIso));

  let totalIncomePaise = 0;
  let totalExpensePaise = 0;

  // Track spend per category
  const spendPerCat = new Map<string, { totalPaise: number; count: number }>();

  monthTxs.forEach((tx) => {
    if (tx.type === 'income') {
      totalIncomePaise += tx.amountPaise;
    } else if (tx.type === 'expense' && tx.categoryId) {
      totalExpensePaise += tx.amountPaise;
      const current = spendPerCat.get(tx.categoryId) || { totalPaise: 0, count: 0 };
      spendPerCat.set(tx.categoryId, {
        totalPaise: current.totalPaise + tx.amountPaise,
        count: current.count + 1,
      });
    }
  });

  const activeExpenseCats = categories.filter((c) => c.type === 'expense' && !c.isArchived);

  let totalBudgetPaise = 0;
  let discretionaryRemainingPaise = 0;
  let overbudgetCount = 0;

  const bucketSpend = { needs: 0, wants: 0, savings: 0 };
  const bucketBudget = { needs: 0, wants: 0, savings: 0 };

  const categoryMetrics: CategoryBudgetMetric[] = activeExpenseCats.map((cat) => {
    const budgetPaise = cat.monthlyBudgetPaise || 0;
    const { totalPaise: spentPaise, count } = spendPerCat.get(cat.id) || {
      totalPaise: 0,
      count: 0,
    };
    const remainingPaise = budgetPaise - spentPaise;
    const bucket = getCategoryBudgetBucket(cat);

    bucketSpend[bucket] += spentPaise;
    bucketBudget[bucket] += budgetPaise;

    let percentUsed: number | null = null;
    let status: CategoryBudgetMetric['status'] = 'no_budget';

    if (budgetPaise > 0) {
      totalBudgetPaise += budgetPaise;
      percentUsed = Math.round((spentPaise / budgetPaise) * 100);

      if (remainingPaise > 0) {
        discretionaryRemainingPaise += remainingPaise;
      }

      if (spentPaise > budgetPaise) {
        status = 'overbudget';
        overbudgetCount += 1;
      } else if (percentUsed >= 90) {
        status = 'critical';
      } else if (percentUsed >= 75) {
        status = 'caution';
      } else {
        status = 'comfortable';
      }
    }

    return {
      category: cat,
      budgetPaise,
      spentPaise,
      remainingPaise,
      percentUsed,
      status,
      bucket,
      transactionCount: count,
    };
  });

  // Sort: overbudget first, then by percentUsed descending, then by budget descending
  categoryMetrics.sort((a, b) => {
    if (a.status === 'overbudget' && b.status !== 'overbudget') return -1;
    if (b.status === 'overbudget' && a.status !== 'overbudget') return 1;
    return (b.percentUsed || 0) - (a.percentUsed || 0);
  });

  const totalBudgetRemainingPaise = Math.max(0, totalBudgetPaise - totalExpensePaise);
  const isOverallOverbudget = totalBudgetPaise > 0 && totalExpensePaise > totalBudgetPaise;

  // Safe daily spend for remaining days:
  // If overall budget is exceeded, safe daily spend is 0 to halt overspending!
  // If within budget, divide actual net unspent budget by days left in month.
  const safeDailySpendPaise =
    !isOverallOverbudget && totalBudgetRemainingPaise > 0 && daysRemaining > 0
      ? Math.floor(totalBudgetRemainingPaise / daysRemaining)
      : 0;

  // Macro 50/30/20 metrics
  const totalMacroSpend = bucketSpend.needs + bucketSpend.wants + bucketSpend.savings;

  const macroMetrics: Record<'needs' | 'wants' | 'savings', MacroBucketMetric> = {
    needs: {
      id: 'needs',
      label: 'Needs (50%)',
      targetPercent: 50,
      actualSpentPaise: bucketSpend.needs,
      budgetPaise: bucketBudget.needs,
      percentOfTotalExpense:
        totalMacroSpend > 0 ? Math.round((bucketSpend.needs / totalMacroSpend) * 100) : 0,
      percentOfIncome:
        totalIncomePaise > 0 ? Math.round((bucketSpend.needs / totalIncomePaise) * 100) : null,
    },
    wants: {
      id: 'wants',
      label: 'Wants (30%)',
      targetPercent: 30,
      actualSpentPaise: bucketSpend.wants,
      budgetPaise: bucketBudget.wants,
      percentOfTotalExpense:
        totalMacroSpend > 0 ? Math.round((bucketSpend.wants / totalMacroSpend) * 100) : 0,
      percentOfIncome:
        totalIncomePaise > 0 ? Math.round((bucketSpend.wants / totalIncomePaise) * 100) : null,
    },
    savings: {
      id: 'savings',
      label: 'Savings (20%)',
      targetPercent: 20,
      actualSpentPaise: bucketSpend.savings,
      budgetPaise: bucketBudget.savings,
      percentOfTotalExpense:
        totalMacroSpend > 0 ? Math.round((bucketSpend.savings / totalMacroSpend) * 100) : 0,
      percentOfIncome:
        totalIncomePaise > 0 ? Math.round((bucketSpend.savings / totalIncomePaise) * 100) : null,
    },
  };

  // Generate actionable financial coach insight
  let coachInsight: MonthBudgetSummary['coachInsight'];
  if (totalExpensePaise === 0) {
    coachInsight = {
      headline: 'Fresh Month Ahead',
      details: 'No expenses logged yet this month. Setting limits on Needs and Wants now prevents surprises later.',
      type: 'neutral',
    };
  } else if (isOverallOverbudget) {
    coachInsight = {
      headline: 'Overall Monthly Cap Exceeded',
      details: `Your outflow has crossed your overall budget. Pause non-essential lifestyle purchases (Wants) for the remaining ${daysRemaining} day(s).`,
      type: 'alert',
    };
  } else if (macroMetrics.needs.percentOfTotalExpense > 65) {
    coachInsight = {
      headline: `High Fixed Essentials (${macroMetrics.needs.percentOfTotalExpense}%)`,
      details: `Needs are taking up ${macroMetrics.needs.percentOfTotalExpense}% of outflow (target is 50%). Keep discretionary Wants lean to preserve emergency runway.`,
      type: 'warning',
    };
  } else if (macroMetrics.wants.percentOfTotalExpense > 35) {
    coachInsight = {
      headline: `Lifestyle Spending Exceeds Benchmark (${macroMetrics.wants.percentOfTotalExpense}%)`,
      details: `Wants (dining, shopping, outings) have crossed the 30% rule. Holding off on minor impulse purchases will get you back in range.`,
      type: 'warning',
    };
  } else if (macroMetrics.savings.percentOfTotalExpense >= 20) {
    coachInsight = {
      headline: `Excellent Savings Allocation (${macroMetrics.savings.percentOfTotalExpense}%)`,
      details: 'You are investing 20%+ of your capital into wealth creation. Outstanding discipline!',
      type: 'success',
    };
  } else {
    coachInsight = {
      headline: 'Pacing on Track',
      details: `You have a healthy ₹${(safeDailySpendPaise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}/day safe allowance remaining across the next ${daysRemaining} day(s).`,
      type: 'success',
    };
  }

  return {
    monthIso,
    monthLabel,
    daysInMonth,
    daysElapsed,
    daysRemaining,
    isCurrentMonth,
    totalIncomePaise,
    totalExpensePaise,
    totalBudgetPaise,
    totalBudgetRemainingPaise,
    isOverallOverbudget,
    safeDailySpendPaise,
    overbudgetCount,
    macroMetrics,
    categoryMetrics,
    coachInsight,
  };
}

