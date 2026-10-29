import { Category, Transaction } from '../types/finance';

export interface CategoryBudgetMetric {
  category: Category;
  budgetPaise: number;
  spentPaise: number;
  remainingPaise: number;
  percentUsed: number | null;
  status: 'comfortable' | 'caution' | 'critical' | 'overbudget' | 'no_budget';
  transactionCount: number;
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
  budgetedCategoriesCount: number;
  unbudgetedCategoriesCount: number;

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

  // Track spend per category with resilient resolver (matches by id, slug, or name)
  const catResolver = new Map<string, string>();
  categories.forEach((c) => {
    catResolver.set(c.id, c.id);
    if (c.slug) catResolver.set(c.slug.toLowerCase(), c.id);
    if (c.name) catResolver.set(c.name.toLowerCase(), c.id);
  });

  const spendPerCat = new Map<string, { totalPaise: number; count: number }>();

  monthTxs.forEach((tx) => {
    if (tx.type === 'income') {
      totalIncomePaise += tx.amountPaise;
    } else if (tx.type === 'expense' && tx.categoryId) {
      totalExpensePaise += tx.amountPaise;
      const canonicalId =
        catResolver.get(tx.categoryId) ||
        catResolver.get(String(tx.categoryId).toLowerCase()) ||
        tx.categoryId;
      const current = spendPerCat.get(canonicalId) || { totalPaise: 0, count: 0 };
      spendPerCat.set(canonicalId, {
        totalPaise: current.totalPaise + tx.amountPaise,
        count: current.count + 1,
      });
    }
  });

  const activeExpenseCats = categories.filter((c) => c.type === 'expense' && !c.isArchived);

  let totalBudgetPaise = 0;
  let overbudgetCount = 0;
  let budgetedCategoriesCount = 0;
  let unbudgetedCategoriesCount = 0;

  const categoryMetrics: CategoryBudgetMetric[] = activeExpenseCats.map((cat) => {
    const budgetPaise = cat.monthlyBudgetPaise || 0;
    const { totalPaise: spentPaise, count } = spendPerCat.get(cat.id) || {
      totalPaise: 0,
      count: 0,
    };
    const remainingPaise = budgetPaise - spentPaise;

    let percentUsed: number | null = null;
    let status: CategoryBudgetMetric['status'] = 'no_budget';

    if (budgetPaise > 0) {
      budgetedCategoriesCount += 1;
      totalBudgetPaise += budgetPaise;
      percentUsed = Math.round((spentPaise / budgetPaise) * 100);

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
    } else {
      unbudgetedCategoriesCount += 1;
    }

    return {
      category: cat,
      budgetPaise,
      spentPaise,
      remainingPaise,
      percentUsed,
      status,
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

  // Actionable financial coach insight (Clean & envelope-focused)
  let coachInsight: MonthBudgetSummary['coachInsight'];
  if (totalExpensePaise === 0) {
    coachInsight = {
      headline: 'Fresh Month Ahead',
      details: 'No expenses logged yet this month. Setting limits on your categories keeps spending disciplined.',
      type: 'neutral',
    };
  } else if (isOverallOverbudget) {
    const overAmountStr = Math.round((totalExpensePaise - totalBudgetPaise) / 100).toLocaleString('en-IN');
    coachInsight = {
      headline: 'Overall Monthly Budget Exceeded',
      details: `Your outflow has crossed your overall budget limit by ₹${overAmountStr}. Pause discretionary purchases for the remaining ${daysRemaining} day(s).`,
      type: 'alert',
    };
  } else if (overbudgetCount > 0) {
    coachInsight = {
      headline: `${overbudgetCount} Category Envelope${overbudgetCount === 1 ? '' : 's'} Overbudget`,
      details: `${overbudgetCount === 1 ? 'One envelope has' : `${overbudgetCount} envelopes have`} breached monthly targets. Consider reallocating from unspent categories.`,
      type: 'warning',
    };
  } else if (safeDailySpendPaise > 0 && daysRemaining > 0) {
    const dailyStr = (safeDailySpendPaise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
    coachInsight = {
      headline: 'Pacing on Track',
      details: `You have a safe allowance of ₹${dailyStr}/day remaining across the next ${daysRemaining} day(s).`,
      type: 'success',
    };
  } else {
    coachInsight = {
      headline: 'Month Concluded within Budget',
      details: 'All expenses were kept within your monthly budget limits. Excellent work!',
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
    budgetedCategoriesCount,
    unbudgetedCategoriesCount,
    categoryMetrics,
    coachInsight,
  };
}
