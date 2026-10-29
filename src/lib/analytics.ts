import {
  Category,
  CategoryBreakdownItem,
  DateRangeFilter,
  DateRangePreset,
  MealSlot,
  PeriodSummaryMetrics,
  TimeSeriesPoint,
  Transaction,
  TransactionFilterState,
} from '../types/finance';
import { MEAL_SLOTS, MEAL_SLOT_LABELS, isFoodCategory } from './constants';
import { formatDateDisplay, formatMoney, getTodayLocalISO, paiseToInputString } from './money';

function parseYMD(dateStr: string): { y: number; m: number; d: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

function toYMD(dateUTC: Date): string {
  const y = dateUTC.getUTCFullYear();
  const m = String(dateUTC.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateUTC.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const { y, m, d } = parseYMD(dateStr);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toYMD(dt);
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const s = parseYMD(startDate);
  const e = parseYMD(endDate);
  const sMs = Date.UTC(s.y, s.m - 1, s.d);
  const eMs = Date.UTC(e.y, e.m - 1, e.d);
  return Math.max(1, Math.round((eMs - sMs) / 86400000) + 1);
}

export function getDateRangeFromPreset(
  preset: DateRangePreset,
  referenceDateStr: string = getTodayLocalISO(),
  customRange?: { startDate: string; endDate: string }
): DateRangeFilter {
  const { y, m, d } = parseYMD(referenceDateStr);

  switch (preset) {
    case 'today': {
      return {
        preset: 'today',
        startDate: referenceDateStr,
        endDate: referenceDateStr,
        label: 'Today',
      };
    }
    case 'this_week': {
      const refUTC = new Date(Date.UTC(y, m - 1, d));
      const dayOfWeek = refUTC.getUTCDay(); // 0 (Sun) - 6 (Sat)
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = toYMD(new Date(Date.UTC(y, m - 1, d + diffToMonday)));
      const sunday = toYMD(new Date(Date.UTC(y, m - 1, d + diffToMonday + 6)));
      return {
        preset: 'this_week',
        startDate: monday,
        endDate: sunday,
        label: 'This Week',
      };
    }
    case 'this_month': {
      const firstDay = `${y}-${String(m).padStart(2, '0')}-01`;
      const lastDay = toYMD(new Date(Date.UTC(y, m, 0)));
      return {
        preset: 'this_month',
        startDate: firstDay,
        endDate: lastDay,
        label: 'This Month',
      };
    }
    case 'last_month': {
      const firstPrev = toYMD(new Date(Date.UTC(y, m - 2, 1)));
      const lastPrev = toYMD(new Date(Date.UTC(y, m - 1, 0)));
      return {
        preset: 'last_month',
        startDate: firstPrev,
        endDate: lastPrev,
        label: 'Last Month',
      };
    }
    case 'last_3_months': {
      const firstThreeMonthsAgo = toYMD(new Date(Date.UTC(y, m - 3, 1)));
      const lastThisMonth = toYMD(new Date(Date.UTC(y, m, 0)));
      return {
        preset: 'last_3_months',
        startDate: firstThreeMonthsAgo,
        endDate: lastThisMonth,
        label: 'Last 3 Months',
      };
    }
    case 'this_quarter': {
      const quarterStartMonth = Math.floor((m - 1) / 3) * 3; // 0, 3, 6, 9
      const firstQ = toYMD(new Date(Date.UTC(y, quarterStartMonth, 1)));
      const lastQ = toYMD(new Date(Date.UTC(y, quarterStartMonth + 3, 0)));
      return {
        preset: 'this_quarter',
        startDate: firstQ,
        endDate: lastQ,
        label: 'This Quarter',
      };
    }
    case 'this_year': {
      return {
        preset: 'this_year',
        startDate: `${y}-01-01`,
        endDate: `${y}-12-31`,
        label: 'This Year',
      };
    }
    case 'all_time': {
      return {
        preset: 'all_time',
        startDate: '2000-01-01',
        endDate: '2099-12-31',
        label: 'All Time',
      };
    }
    case 'custom': {
      const start = customRange?.startDate || `${y}-${String(m).padStart(2, '0')}-01`;
      const end = customRange?.endDate || referenceDateStr;
      return {
        preset: 'custom',
        startDate: start <= end ? start : end,
        endDate: start <= end ? end : start,
        label: `${formatDateDisplay(start <= end ? start : end)} – ${formatDateDisplay(start <= end ? end : start)}`,
      };
    }
  }
}

export function getPreviousPeriodRange(
  range: DateRangeFilter
): { startDate: string; endDate: string } | null {
  if (range.preset === 'all_time') return null;

  if (range.preset === 'this_month' || range.preset === 'last_month') {
    const { y, m } = parseYMD(range.startDate);
    const prevStart = toYMD(new Date(Date.UTC(y, m - 2, 1)));
    const prevEnd = toYMD(new Date(Date.UTC(y, m - 1, 0)));
    return { startDate: prevStart, endDate: prevEnd };
  }

  const days = diffDaysInclusive(range.startDate, range.endDate);
  const prevEnd = addDaysISO(range.startDate, -1);
  const prevStart = addDaysISO(prevEnd, -(days - 1));
  return { startDate: prevStart, endDate: prevEnd };
}

export function computePercentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return null; // Never divide by zero or return misleading percentages
  }
  const change = ((current - previous) / Math.abs(previous)) * 100;
  return Math.round(change * 10) / 10;
}

/**
 * Calculates period cash flow metrics and cumulative available balance.
 * Financial Rules:
 * - Net Cash Flow = Period Income - Period Expenses
 * - Available Balance = (Opening Balance if effective on/before balanceAsOfDate) + All Income up to balanceAsOfDate - All Expenses up to balanceAsOfDate
 * - Opening Balance is NEVER counted as income.
 */
export function calculatePeriodSummaryMetrics(
  allTransactions: Transaction[],
  range: DateRangeFilter,
  openingBalanceConfig: {
    openingBalancePaise: number;
    openingBalanceDate: string;
  },
  todayISO: string = getTodayLocalISO()
): PeriodSummaryMetrics {
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  // For available balance, if viewing a historical period, compute balance up to range.endDate;
  // if range.endDate is in the future (e.g., end of current month or 'all_time'), compute up to max(todayISO, latest transaction date in range).
  const effectiveEndForBalance =
    range.preset === 'all_time' ? '2099-12-31' : range.endDate;

  let cumulativeIncomePaise = 0;
  let cumulativeExpensePaise = 0;

  const openingDate = openingBalanceConfig.openingBalanceDate || '2000-01-01';
  const openingBalanceEffective = openingDate <= effectiveEndForBalance;

  for (const tx of allTransactions) {
    // Period metrics
    if (tx.transactionDate >= range.startDate && tx.transactionDate <= range.endDate) {
      if (tx.type === 'income') {
        totalIncomePaise += tx.amountPaise;
        incomeCount += 1;
      } else {
        totalExpensePaise += tx.amountPaise;
        expenseCount += 1;
      }
    }

    // Cumulative available balance calculation:
    // Include transactions on or after openingBalanceDate up to effectiveEndForBalance
    if (
      tx.transactionDate >= openingDate &&
      tx.transactionDate <= effectiveEndForBalance
    ) {
      if (tx.type === 'income') {
        cumulativeIncomePaise += tx.amountPaise;
      } else {
        cumulativeExpensePaise += tx.amountPaise;
      }
    }
  }

  const netCashFlowPaise = totalIncomePaise - totalExpensePaise;
  const baseOpening = openingBalanceEffective
    ? openingBalanceConfig.openingBalancePaise
    : 0;
  const availableBalancePaise =
    baseOpening + cumulativeIncomePaise - cumulativeExpensePaise;

  const savingsRatePercent =
    totalIncomePaise > 0
      ? Math.round(((totalIncomePaise - totalExpensePaise) / totalIncomePaise) * 1000) / 10
      : null;

  const prevRange = getPreviousPeriodRange(range);
  let previousPeriod: PeriodSummaryMetrics['previousPeriod'] = null;

  if (prevRange) {
    let prevIncome = 0;
    let prevExpense = 0;
    for (const tx of allTransactions) {
      if (
        tx.transactionDate >= prevRange.startDate &&
        tx.transactionDate <= prevRange.endDate
      ) {
        if (tx.type === 'income') {
          prevIncome += tx.amountPaise;
        } else {
          prevExpense += tx.amountPaise;
        }
      }
    }
    const prevNet = prevIncome - prevExpense;
    previousPeriod = {
      startDate: prevRange.startDate,
      endDate: prevRange.endDate,
      totalIncomePaise: prevIncome,
      totalExpensePaise: prevExpense,
      netCashFlowPaise: prevNet,
      incomeChangePercent: computePercentChange(totalIncomePaise, prevIncome),
      expenseChangePercent: computePercentChange(totalExpensePaise, prevExpense),
      netCashFlowChangePercent: computePercentChange(netCashFlowPaise, prevNet),
    };
  }

  // Suppress unused variable warning for todayISO while keeping signature clean
  void todayISO;

  return {
    totalIncomePaise,
    totalExpensePaise,
    netCashFlowPaise,
    availableBalancePaise,
    openingBalancePaise: openingBalanceConfig.openingBalancePaise,
    openingBalanceEffective,
    incomeCount,
    expenseCount,
    savingsRatePercent,
    previousPeriod,
  };
}

export function calculateCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  range?: { startDate: string; endDate: string }
): CategoryBreakdownItem[] {
  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
    if (cat.slug) categoryMap.set(cat.slug.toLowerCase(), cat);
    if (cat.name) categoryMap.set(cat.name.toLowerCase(), cat);
  }

  const totals = new Map<
    string,
    { amountPaise: number; count: number; category: Category | null; fallbackName?: string; fallbackColor?: string; fallbackIcon?: string }
  >();
  let grandTotalExpensePaise = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (
      range &&
      (tx.transactionDate < range.startDate || tx.transactionDate > range.endDate)
    ) {
      continue;
    }

    const matchedCat = tx.categoryId
      ? categoryMap.get(tx.categoryId) || categoryMap.get(tx.categoryId.toLowerCase()) || null
      : null;
    const catKey = matchedCat ? matchedCat.id : tx.categoryId || 'uncategorized';

    const existing = totals.get(catKey) || {
      amountPaise: 0,
      count: 0,
      category: matchedCat,
      fallbackName: tx.categoryName,
      fallbackColor: tx.categoryColor,
      fallbackIcon: tx.categoryIcon,
    };
    existing.amountPaise += tx.amountPaise;
    existing.count += 1;
    if (matchedCat && !existing.category) existing.category = matchedCat;
    totals.set(catKey, existing);
    grandTotalExpensePaise += tx.amountPaise;
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [catId, stat] of totals.entries()) {
    const cat = stat.category || categoryMap.get(catId);
    const percentageOfTotal =
      grandTotalExpensePaise > 0
        ? Math.round((stat.amountPaise / grandTotalExpensePaise) * 1000) / 10
        : 0;

    items.push({
      categoryId: cat ? cat.id : catId,
      name: cat?.name || stat.fallbackName || 'Uncategorized',
      color: cat?.color || stat.fallbackColor || '#64748B',
      icon: cat?.icon || stat.fallbackIcon || 'Layers',
      amountPaise: stat.amountPaise,
      transactionCount: stat.count,
      percentageOfTotal,
      monthlyBudgetPaise: cat?.monthlyBudgetPaise ?? null,
    });
  }

  items.sort((a, b) => b.amountPaise - a.amountPaise);
  return items;
}

export type Granularity = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export function buildTimeSeries(
  transactions: Transaction[],
  range: { startDate: string; endDate: string },
  granularity?: Granularity
): TimeSeriesPoint[] {
  const filtered = transactions.filter(
    (t) => t.transactionDate >= range.startDate && t.transactionDate <= range.endDate
  );

  // Determine effective bounds when 'all_time' is selected
  let effectiveStart = range.startDate;
  let effectiveEnd = range.endDate;

  if (effectiveStart === '2000-01-01' && effectiveEnd === '2099-12-31') {
    if (filtered.length === 0) {
      const today = getTodayLocalISO();
      const { y, m } = parseYMD(today);
      effectiveStart = `${y}-${String(m).padStart(2, '0')}-01`;
      effectiveEnd = today;
    } else {
      const dates = filtered.map((t) => t.transactionDate).sort();
      effectiveStart = dates[0];
      effectiveEnd = dates[dates.length - 1];
    }
  }

  const spanDays = diffDaysInclusive(effectiveStart, effectiveEnd);
  const resolvedGranularity: Granularity =
    granularity || (spanDays <= 45 ? 'daily' : spanDays <= 180 ? 'weekly' : 'monthly');

  const buckets = new Map<string, TimeSeriesPoint>();

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  if (resolvedGranularity === 'daily') {
    const maxDays = Math.min(spanDays, 366);
    for (let i = 0; i < maxDays; i++) {
      const dayISO = addDaysISO(effectiveStart, i);
      if (dayISO > effectiveEnd) break;
      const { m, d } = parseYMD(dayISO);
      buckets.set(dayISO, {
        bucketKey: dayISO,
        label: `${String(d).padStart(2, '0')} ${monthNames[m - 1]}`,
        startDate: dayISO,
        endDate: dayISO,
        incomePaise: 0,
        expensePaise: 0,
        netPaise: 0,
        cumulativeExpensePaise: 0,
      });
    }

    for (const tx of filtered) {
      const b = buckets.get(tx.transactionDate);
      if (b) {
        if (tx.type === 'income') b.incomePaise += tx.amountPaise;
        else b.expensePaise += tx.amountPaise;
        b.netPaise = b.incomePaise - b.expensePaise;
      }
    }
  } else if (resolvedGranularity === 'weekly') {
    // Group by ISO week starting on Monday
    for (const tx of filtered) {
      const { y, m, d } = parseYMD(tx.transactionDate);
      const dt = new Date(Date.UTC(y, m - 1, d));
      const dow = dt.getUTCDay();
      const diffToMonday = dow === 0 ? -6 : 1 - dow;
      const mondayISO = toYMD(new Date(Date.UTC(y, m - 1, d + diffToMonday)));
      const sundayISO = toYMD(new Date(Date.UTC(y, m - 1, d + diffToMonday + 6)));
      const { m: mm, d: md } = parseYMD(mondayISO);

      let b = buckets.get(mondayISO);
      if (!b) {
        b = {
          bucketKey: mondayISO,
          label: `Wk of ${String(md).padStart(2, '0')} ${monthNames[mm - 1]}`,
          startDate: mondayISO,
          endDate: sundayISO,
          incomePaise: 0,
          expensePaise: 0,
          netPaise: 0,
          cumulativeExpensePaise: 0,
        };
        buckets.set(mondayISO, b);
      }
      if (tx.type === 'income') b.incomePaise += tx.amountPaise;
      else b.expensePaise += tx.amountPaise;
      b.netPaise = b.incomePaise - b.expensePaise;
    }
  } else if (resolvedGranularity === 'quarterly') {
    for (const tx of filtered) {
      const { y, m } = parseYMD(tx.transactionDate);
      const q = Math.floor((m - 1) / 3) + 1;
      const key = `${y}-Q${q}`;
      const qStartMonth = (q - 1) * 3;
      const qStart = toYMD(new Date(Date.UTC(y, qStartMonth, 1)));
      const qEnd = toYMD(new Date(Date.UTC(y, qStartMonth + 3, 0)));

      let b = buckets.get(key);
      if (!b) {
        b = {
          bucketKey: key,
          label: `Q${q} ${y}`,
          startDate: qStart,
          endDate: qEnd,
          incomePaise: 0,
          expensePaise: 0,
          netPaise: 0,
          cumulativeExpensePaise: 0,
        };
        buckets.set(key, b);
      }
      if (tx.type === 'income') b.incomePaise += tx.amountPaise;
      else b.expensePaise += tx.amountPaise;
      b.netPaise = b.incomePaise - b.expensePaise;
    }
  } else if (resolvedGranularity === 'yearly') {
    for (const tx of filtered) {
      const { y } = parseYMD(tx.transactionDate);
      const key = `${y}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          bucketKey: key,
          label: `${y}`,
          startDate: `${y}-01-01`,
          endDate: `${y}-12-31`,
          incomePaise: 0,
          expensePaise: 0,
          netPaise: 0,
          cumulativeExpensePaise: 0,
        };
        buckets.set(key, b);
      }
      if (tx.type === 'income') b.incomePaise += tx.amountPaise;
      else b.expensePaise += tx.amountPaise;
      b.netPaise = b.incomePaise - b.expensePaise;
    }
  } else {
    // Monthly
    const startYM = parseYMD(effectiveStart);
    const endYM = parseYMD(effectiveEnd);
    let curY = startYM.y;
    let curM = startYM.m;
    let safety = 0;

    while ((curY < endYM.y || (curY === endYM.y && curM <= endYM.m)) && safety < 120) {
      const key = `${curY}-${String(curM).padStart(2, '0')}`;
      const mStart = `${key}-01`;
      const mEnd = toYMD(new Date(Date.UTC(curY, curM, 0)));
      buckets.set(key, {
        bucketKey: key,
        label: `${monthNames[curM - 1]} ${String(curY).slice(-2)}`,
        startDate: mStart,
        endDate: mEnd,
        incomePaise: 0,
        expensePaise: 0,
        netPaise: 0,
        cumulativeExpensePaise: 0,
      });
      curM += 1;
      if (curM > 12) {
        curM = 1;
        curY += 1;
      }
      safety += 1;
    }

    for (const tx of filtered) {
      const key = tx.transactionDate.slice(0, 7);
      const b = buckets.get(key);
      if (b) {
        if (tx.type === 'income') b.incomePaise += tx.amountPaise;
        else b.expensePaise += tx.amountPaise;
        b.netPaise = b.incomePaise - b.expensePaise;
      }
    }
  }

  const points = Array.from(buckets.values()).sort((a, b) =>
    a.bucketKey.localeCompare(b.bucketKey)
  );

  let runningExpense = 0;
  for (const pt of points) {
    runningExpense += pt.expensePaise;
    pt.cumulativeExpensePaise = runningExpense;
  }

  return points;
}

export interface FoodMealBreakdownItem {
  slot: MealSlot;
  label: string;
  sublabel: string;
  color: string;
  amountPaise: number;
  transactionCount: number;
  percentageOfFood: number;
}

export function calculateFoodMealBreakdown(
  transactions: Transaction[],
  categories: Category[],
  range?: { startDate: string; endDate: string }
): { totalFoodPaise: number; items: FoodMealBreakdownItem[] } {
  const categoryMap = new Map<string, Category>();
  for (const c of categories) {
    categoryMap.set(c.id, c);
  }

  const slotTotals = new Map<MealSlot, { amountPaise: number; count: number }>();
  for (const s of MEAL_SLOTS) {
    slotTotals.set(s.id, { amountPaise: 0, count: 0 });
  }

  let totalFoodPaise = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (
      range &&
      (tx.transactionDate < range.startDate || tx.transactionDate > range.endDate)
    ) {
      continue;
    }

    const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : null;
    const isFood =
      Boolean(tx.mealSlot) ||
      isFoodCategory(cat || { name: tx.categoryName });

    if (!isFood) continue;

    totalFoodPaise += tx.amountPaise;

    if (tx.mealSlot && slotTotals.has(tx.mealSlot)) {
      const entry = slotTotals.get(tx.mealSlot)!;
      entry.amountPaise += tx.amountPaise;
      entry.count += 1;
    }
  }

  const items: FoodMealBreakdownItem[] = MEAL_SLOTS.map((s) => {
    const stat = slotTotals.get(s.id)!;
    return {
      slot: s.id,
      label: s.label,
      sublabel: s.sublabel,
      color: s.color,
      amountPaise: stat.amountPaise,
      transactionCount: stat.count,
      percentageOfFood:
        totalFoodPaise > 0
          ? Math.round((stat.amountPaise / totalFoodPaise) * 1000) / 10
          : 0,
    };
  });

  return { totalFoodPaise, items };
}

export function filterAndSortTransactions(
  transactions: Transaction[],
  filters: Partial<TransactionFilterState>
): Transaction[] {
  const search = (filters.search || '').trim().toLowerCase();
  const type = filters.type || 'all';
  const categoryId = filters.categoryId || 'all';
  const mealSlot = filters.mealSlot || 'all';
  const incomeSource = filters.incomeSource || 'all';
  const paymentMethod = filters.paymentMethod || 'all';
  const startDate = filters.startDate || '';
  const endDate = filters.endDate || '';
  const sortBy = filters.sortBy || 'transactionDate';
  const sortOrder = filters.sortOrder || 'desc';

  const result = transactions.filter((tx) => {
    if (type !== 'all' && tx.type !== type) return false;
    if (categoryId !== 'all' && tx.categoryId !== categoryId) return false;
    if (mealSlot !== 'all' && tx.mealSlot !== mealSlot) return false;
    if (incomeSource !== 'all' && tx.incomeSource !== incomeSource) return false;
    if (paymentMethod !== 'all' && tx.paymentMethod !== paymentMethod) return false;
    if (startDate && tx.transactionDate < startDate) return false;
    if (endDate && tx.transactionDate > endDate) return false;

    if (search) {
      const hay = [
        tx.title,
        tx.categoryName || '',
        tx.mealSlot || '',
        tx.placeName || '',
        tx.incomeSource || '',
        tx.paymentMethod || '',
        tx.notes || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  result.sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'transactionDate') {
      cmp = a.transactionDate.localeCompare(b.transactionDate);
      if (cmp === 0) {
        cmp = a.createdAt.localeCompare(b.createdAt);
      }
    } else if (sortBy === 'amountPaise') {
      cmp = a.amountPaise - b.amountPaise;
    } else if (sortBy === 'title') {
      cmp = a.title.localeCompare(b.title);
    } else if (sortBy === 'createdAt') {
      cmp = a.createdAt.localeCompare(b.createdAt);
    }
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  return result;
}

function escapeCSVCell(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function transactionsToCSV(transactions: Transaction[]): string {
  const headers = [
    'Transaction ID',
    'Date',
    'Type',
    'Title / Spend For',
    'Category / Source',
    'Meal Time (Food)',
    'Restaurant / Theater / Place',
    'Amount (INR)',
    'Amount (Paise)',
    'Payment Method',
    'Notes',
    'Created At (UTC)',
  ];

  const rows = transactions.map((tx) => [
    tx.id,
    tx.transactionDate,
    tx.type.toUpperCase(),
    tx.title,
    tx.type === 'expense' ? tx.categoryName || 'Uncategorized' : tx.incomeSource || 'Income',
    tx.mealSlot ? MEAL_SLOT_LABELS[tx.mealSlot] || tx.mealSlot : '',
    tx.placeName || '',
    paiseToInputString(tx.amountPaise),
    tx.amountPaise,
    tx.paymentMethod || '',
    tx.notes || '',
    tx.createdAt,
  ]);

  return [
    headers.map(escapeCSVCell).join(','),
    ...rows.map((r) => r.map(escapeCSVCell).join(',')),
  ].join('\n');
}

export function categorySummaryToCSV(
  breakdown: CategoryBreakdownItem[],
  rangeLabel: string
): string {
  const headers = [
    'Period',
    'Category',
    'Transactions Count',
    'Total Spent (INR)',
    'Total Spent (Paise)',
    'Share of Total (%)',
    'Monthly Budget (INR)',
  ];

  const rows = breakdown.map((item) => [
    rangeLabel,
    item.name,
    item.transactionCount,
    paiseToInputString(item.amountPaise),
    item.amountPaise,
    item.percentageOfTotal,
    item.monthlyBudgetPaise !== null ? formatMoney(item.monthlyBudgetPaise) : 'Not set',
  ]);

  return [
    headers.map(escapeCSVCell).join(','),
    ...rows.map((r) => r.map(escapeCSVCell).join(',')),
  ].join('\n');
}

