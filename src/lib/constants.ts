import type { AssetCategory, BudgetBucket, LiabilityCategory, MealSlot } from '../types/finance';

export interface DefaultCategorySeed {
  name: string;
  slug: string;
  color: string;
  icon: string;
  monthlyBudgetPaise: number | null;
  budgetBucket?: BudgetBucket;
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  {
    name: 'Food',
    slug: 'food',
    color: '#D97706', // Warm Amber
    icon: 'Utensils',
    monthlyBudgetPaise: 1200000, // ₹12,000
    budgetBucket: 'needs',
  },
  {
    name: 'Petrol & Transport',
    slug: 'petrol-transport',
    color: '#2563EB', // Royal Blue
    icon: 'Fuel',
    monthlyBudgetPaise: 600000, // ₹6,000
    budgetBucket: 'needs',
  },
  {
    name: 'Rent',
    slug: 'rent',
    color: '#4F46E5', // Indigo
    icon: 'Home',
    monthlyBudgetPaise: 2500000, // ₹25,000
    budgetBucket: 'needs',
  },
  {
    name: 'Accommodation',
    slug: 'accommodation',
    color: '#7C3AED', // Violet
    icon: 'Building2',
    monthlyBudgetPaise: null,
    budgetBucket: 'needs',
  },
  {
    name: 'Groceries',
    slug: 'groceries',
    color: '#059669', // Emerald
    icon: 'ShoppingBasket',
    monthlyBudgetPaise: 1000000, // ₹10,000
    budgetBucket: 'needs',
  },
  {
    name: 'Shopping',
    slug: 'shopping',
    color: '#DB2777', // Pink/Rose
    icon: 'ShoppingBag',
    monthlyBudgetPaise: 800000, // ₹8,000
    budgetBucket: 'wants',
  },
  {
    name: 'Bills & Utilities',
    slug: 'bills-utilities',
    color: '#0891B2', // Cyan
    icon: 'Zap',
    monthlyBudgetPaise: 500000, // ₹5,000
    budgetBucket: 'needs',
  },
  {
    name: 'Health',
    slug: 'health',
    color: '#E11D48', // Crimson
    icon: 'HeartPulse',
    monthlyBudgetPaise: 400000, // ₹4,000
    budgetBucket: 'needs',
  },
  {
    name: 'Subscriptions',
    slug: 'subscriptions',
    color: '#9333EA', // Purple
    icon: 'Tv',
    monthlyBudgetPaise: 200000, // ₹2,000
    budgetBucket: 'wants',
  },
  {
    name: 'Education',
    slug: 'education',
    color: '#0284C7', // Sky Blue
    icon: 'GraduationCap',
    monthlyBudgetPaise: null,
    budgetBucket: 'needs',
  },
  {
    name: 'Entertainment',
    slug: 'entertainment',
    color: '#EA580C', // Orange
    icon: 'Film',
    monthlyBudgetPaise: 400000, // ₹4,000
    budgetBucket: 'wants',
  },
  {
    name: 'Miscellaneous',
    slug: 'miscellaneous',
    color: '#64748B', // Slate
    icon: 'Layers',
    monthlyBudgetPaise: 300000, // ₹3,000
    budgetBucket: 'wants',
  },
];

export const CATEGORY_COLORS: { label: string; value: string }[] = [
  { label: 'Emerald', value: '#059669' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Blue', value: '#2563EB' },
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Violet', value: '#7C3AED' },
  { label: 'Purple', value: '#9333EA' },
  { label: 'Rose', value: '#DB2777' },
  { label: 'Crimson', value: '#E11D48' },
  { label: 'Orange', value: '#EA580C' },
  { label: 'Cyan', value: '#0891B2' },
  { label: 'Sky', value: '#0284C7' },
  { label: 'Teal', value: '#0D9488' },
  { label: 'Slate', value: '#64748B' },
  { label: 'Stone', value: '#57534E' },
];

export const CATEGORY_ICONS: string[] = [
  'Utensils',
  'Fuel',
  'Home',
  'Building2',
  'ShoppingBasket',
  'ShoppingBag',
  'Zap',
  'HeartPulse',
  'Tv',
  'GraduationCap',
  'Film',
  'Layers',
  'Coffee',
  'Car',
  'Plane',
  'Smartphone',
  'Wifi',
  'Gift',
  'Dumbbell',
  'Briefcase',
  'Wrench',
  'BookOpen',
  'Music',
  'ShieldCheck',
];

export const INCOME_SOURCES: string[] = [
  'Salary',
  'Freelance',
  'Business',
  'Refund',
  'Investments & Dividends',
  'Rental Income',
  'Bonus',
  'Interest',
  'Other',
];

export const PAYMENT_METHODS: string[] = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cash',
  'Bank Transfer',
];

export const MEAL_SLOTS: {
  id: MealSlot;
  label: string;
  sublabel: string;
  color: string;
}[] = [
  { id: 'morning', label: 'Morning', sublabel: 'Breakfast / Coffee', color: '#F59E0B' },
  { id: 'noon', label: 'Noon', sublabel: 'Lunch', color: '#EA580C' },
  { id: 'evening', label: 'Evening', sublabel: 'Snacks / Tea', color: '#8B5CF6' },
  { id: 'night', label: 'Night', sublabel: 'Dinner / Supper', color: '#3B82F6' },
  { id: 'mess', label: 'Mess', sublabel: 'Mess / Tiffin', color: '#10B981' },
];

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  morning: 'Morning',
  noon: 'Noon',
  evening: 'Evening',
  night: 'Night',
  mess: 'Mess',
};

export function getDefaultMealSlotByHour(date: Date = new Date()): MealSlot {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'noon';
  if (hour >= 16 && hour < 19) return 'evening';
  return 'night';
}

export function isFoodCategory(category?: { name?: string; slug?: string } | null): boolean {
  if (!category) return false;
  const slug = (category.slug || '').toLowerCase();
  const name = (category.name || '').toLowerCase();
  return (
    slug === 'food' ||
    slug.startsWith('food-') ||
    slug.includes('restaurant') ||
    slug.includes('cafe') ||
    name.includes('food') ||
    name.includes('meal') ||
    name.includes('dining') ||
    name.includes('restaurant') ||
    name.includes('cafe')
  );
}

export function isMovieCategory(category?: { name?: string; slug?: string } | null): boolean {
  if (!category) return false;
  const slug = (category.slug || '').toLowerCase();
  const name = (category.name || '').toLowerCase();
  return (
    slug === 'movie' ||
    slug.startsWith('movie-') ||
    slug.includes('cinema') ||
    slug.includes('theatre') ||
    slug.includes('theater') ||
    slug.includes('film') ||
    name.includes('movie') ||
    name.includes('cinema') ||
    name.includes('theater') ||
    name.includes('theatre') ||
    name.includes('film')
  );
}

export const BUDGET_BUCKETS: {
  id: BudgetBucket;
  label: string;
  targetPercent: number;
  description: string;
  color: string;
}[] = [
  {
    id: 'needs',
    label: 'Needs (50%)',
    targetPercent: 50,
    description: 'Essentials: Rent, Food/Mess, Bills, Groceries, Petrol & Medical',
    color: '#059669', // Emerald
  },
  {
    id: 'wants',
    label: 'Wants (30%)',
    targetPercent: 30,
    description: 'Lifestyle: Dining out, Shopping, Entertainment, Trips & Gadgets',
    color: '#7C3AED', // Violet
  },
  {
    id: 'savings',
    label: 'Savings (20%)',
    targetPercent: 20,
    description: 'Wealth: SIPs, Mutual Funds, Emergency Reserve & Debt pre-payment',
    color: '#2563EB', // Blue
  },
];

export function getCategoryBudgetBucket(category?: {
  budgetBucket?: BudgetBucket;
  slug?: string;
  name?: string;
} | null): BudgetBucket {
  if (!category) return 'needs';
  if (category.budgetBucket && ['needs', 'wants', 'savings'].includes(category.budgetBucket)) {
    return category.budgetBucket;
  }
  const slug = (category.slug || '').toLowerCase();
  const name = (category.name || '').toLowerCase();

  // Savings / Investments
  if (
    slug.includes('invest') ||
    name.includes('invest') ||
    slug.includes('sip') ||
    name.includes('sip') ||
    slug.includes('mutual') ||
    slug.includes('stock') ||
    slug.includes('saving') ||
    name.includes('saving')
  ) {
    return 'savings';
  }

  // Wants / Lifestyle
  if (
    slug.includes('shop') ||
    name.includes('shop') ||
    slug.includes('entertain') ||
    name.includes('entertain') ||
    slug.includes('subscript') ||
    name.includes('subscript') ||
    slug.includes('trip') ||
    name.includes('trip') ||
    slug.includes('travel') ||
    name.includes('travel') ||
    slug.includes('movie') ||
    name.includes('movie') ||
    slug.includes('gadget') ||
    name.includes('gadget') ||
    slug.includes('leisure') ||
    name.includes('leisure') ||
    slug.includes('dining') ||
    slug.includes('cafe') ||
    name.includes('cafe')
  ) {
    return 'wants';
  }

  // Default to Needs for living essentials
  return 'needs';
}

export const QUICK_EXPENSE_SUGGESTIONS: {
  title: string;
  categorySlug: string;
  mealSlot?: MealSlot;
}[] = [
  { title: 'Breakfast', categorySlug: 'food', mealSlot: 'morning' },
  { title: 'Lunch', categorySlug: 'food', mealSlot: 'noon' },
  { title: 'Evening Tea & Snacks', categorySlug: 'food', mealSlot: 'evening' },
  { title: 'Dinner', categorySlug: 'food', mealSlot: 'night' },
  { title: 'Mess Food', categorySlug: 'food', mealSlot: 'mess' },
  { title: 'Petrol', categorySlug: 'petrol-transport' },
  { title: 'Groceries', categorySlug: 'groceries' },
  { title: 'Room Rent', categorySlug: 'rent' },
  { title: 'Electricity Bill', categorySlug: 'bills-utilities' },
];

export const DEFAULT_QUICK_INCOME_SUGGESTIONS: {
  title: string;
  source: string;
}[] = [
  { title: 'Monthly Allowance', source: 'Mom' },
  { title: 'Pocket Money', source: 'Mom' },
  { title: 'Monthly Salary', source: 'Salary' },
  { title: 'Freelance Payout', source: 'Freelance' },
  { title: 'Consulting Fee', source: 'Business' },
  { title: 'Bonus', source: 'Salary' },
  { title: 'Gift Money', source: 'Other' },
];

export interface AssetCategoryMeta {
  id: AssetCategory;
  label: string;
  sublabel: string;
  color: string;
  icon: string;
  defaultLiquid: boolean;
}

export const ASSET_CATEGORIES: AssetCategoryMeta[] = [
  { id: 'bank_account', label: 'Savings Bank Account', sublabel: 'SBI, HDFC, ICICI, etc.', color: '#0284C7', icon: 'Landmark', defaultLiquid: true },
  { id: 'cash', label: 'Cash in Hand', sublabel: 'Physical cash & wallet', color: '#10B981', icon: 'Banknote', defaultLiquid: true },
  { id: 'emergency_fund', label: 'Emergency Fund', sublabel: 'Liquid safety reserve', color: '#059669', icon: 'ShieldCheck', defaultLiquid: true },
  { id: 'stocks_mutual_funds', label: 'Stocks & Mutual Funds', sublabel: 'Zerodha, Groww, Demat', color: '#7C3AED', icon: 'TrendingUp', defaultLiquid: true },
  { id: 'fixed_deposit', label: 'Fixed & Recurring Deposits', sublabel: 'FD / RD in banks', color: '#D97706', icon: 'PiggyBank', defaultLiquid: false },
  { id: 'provident_fund_epf_ppf', label: 'EPF / PPF / NPS', sublabel: 'Retirement & provident fund', color: '#4F46E5', icon: 'Lock', defaultLiquid: false },
  { id: 'gold_precious_metals', label: 'Gold & SGBs', sublabel: 'Sovereign gold & jewellery', color: '#EAB308', icon: 'Gem', defaultLiquid: false },
  { id: 'real_estate', label: 'Real Estate & Property', sublabel: 'Plot, flat, or building', color: '#0891B2', icon: 'Building2', defaultLiquid: false },
  { id: 'crypto', label: 'Cryptocurrency', sublabel: 'Tokens & digital assets', color: '#F97316', icon: 'Coins', defaultLiquid: true },
  { id: 'other', label: 'Other Asset', sublabel: 'Collectibles, loans receivable', color: '#64748B', icon: 'Layers', defaultLiquid: false },
];

export interface LiabilityCategoryMeta {
  id: LiabilityCategory;
  label: string;
  sublabel: string;
  color: string;
  icon: string;
}

export const LIABILITY_CATEGORIES: LiabilityCategoryMeta[] = [
  { id: 'credit_card', label: 'Credit Card Outstanding', sublabel: 'Monthly card statement balance', color: '#E11D48', icon: 'CreditCard' },
  { id: 'bnpl', label: 'BNPL / Pay Later', sublabel: 'Amazon Pay Later, LazyPay', color: '#DB2777', icon: 'ShoppingBag' },
  { id: 'personal_loan', label: 'Personal Loan', sublabel: 'Bank unsecured personal loan', color: '#EA580C', icon: 'Receipt' },
  { id: 'education_loan', label: 'Education Loan', sublabel: 'College / degree financing', color: '#2563EB', icon: 'GraduationCap' },
  { id: 'vehicle_loan', label: 'Vehicle Loan', sublabel: 'Car / two-wheeler EMI', color: '#0891B2', icon: 'Car' },
  { id: 'home_loan', label: 'Home Loan / Mortgage', sublabel: 'Housing loan with bank', color: '#4F46E5', icon: 'Home' },
  { id: 'borrowed_from_peer', label: 'Borrowed from Family / Friends', sublabel: 'Zero or informal interest', color: '#D97706', icon: 'UserCheck' },
  { id: 'other', label: 'Other Debt', sublabel: 'Pending dues, vendor payables', color: '#64748B', icon: 'Layers' },
];

