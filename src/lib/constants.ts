import type { MealSlot } from '../types/finance';

export interface DefaultCategorySeed {
  name: string;
  slug: string;
  color: string;
  icon: string;
  monthlyBudgetPaise: number | null;
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  {
    name: 'Food',
    slug: 'food',
    color: '#D97706', // Warm Amber
    icon: 'Utensils',
    monthlyBudgetPaise: 1200000, // ₹12,000
  },
  {
    name: 'Petrol & Transport',
    slug: 'petrol-transport',
    color: '#2563EB', // Royal Blue
    icon: 'Fuel',
    monthlyBudgetPaise: 600000, // ₹6,000
  },
  {
    name: 'Rent',
    slug: 'rent',
    color: '#4F46E5', // Indigo
    icon: 'Home',
    monthlyBudgetPaise: 2500000, // ₹25,000
  },
  {
    name: 'Accommodation',
    slug: 'accommodation',
    color: '#7C3AED', // Violet
    icon: 'Building2',
    monthlyBudgetPaise: null,
  },
  {
    name: 'Groceries',
    slug: 'groceries',
    color: '#059669', // Emerald
    icon: 'ShoppingBasket',
    monthlyBudgetPaise: 1000000, // ₹10,000
  },
  {
    name: 'Shopping',
    slug: 'shopping',
    color: '#DB2777', // Pink/Rose
    icon: 'ShoppingBag',
    monthlyBudgetPaise: 800000, // ₹8,000
  },
  {
    name: 'Bills & Utilities',
    slug: 'bills-utilities',
    color: '#0891B2', // Cyan
    icon: 'Zap',
    monthlyBudgetPaise: 500000, // ₹5,000
  },
  {
    name: 'Health',
    slug: 'health',
    color: '#E11D48', // Crimson
    icon: 'HeartPulse',
    monthlyBudgetPaise: 400000, // ₹4,000
  },
  {
    name: 'Subscriptions',
    slug: 'subscriptions',
    color: '#9333EA', // Purple
    icon: 'Tv',
    monthlyBudgetPaise: 200000, // ₹2,000
  },
  {
    name: 'Education',
    slug: 'education',
    color: '#0284C7', // Sky Blue
    icon: 'GraduationCap',
    monthlyBudgetPaise: null,
  },
  {
    name: 'Entertainment',
    slug: 'entertainment',
    color: '#EA580C', // Orange
    icon: 'Film',
    monthlyBudgetPaise: 400000, // ₹4,000
  },
  {
    name: 'Miscellaneous',
    slug: 'miscellaneous',
    color: '#64748B', // Slate
    icon: 'Layers',
    monthlyBudgetPaise: 300000, // ₹3,000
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
    name.includes('food') ||
    name.includes('meal') ||
    name.includes('dining')
  );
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

