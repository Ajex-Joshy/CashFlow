export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Checks if a string is a valid calendar date in YYYY-MM-DD format.
 */
export function isValidISODate(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;

  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 1970 || y > 2100) return false;
  if (m < 1 || m > 12) return false;

  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d >= 1 && d <= daysInMonth;
}

export function validateExpensePayload(
  payload: {
    categoryId?: unknown;
    title?: unknown;
    amountPaise?: unknown;
    transactionDate?: unknown;
    paymentMethod?: unknown;
    notes?: unknown;
  },
  validCategoryIds?: Set<string>
): ValidationResult {
  const errors: Record<string, string> = {};

  const categoryId = typeof payload.categoryId === 'string' ? payload.categoryId.trim() : '';
  if (!categoryId) {
    errors.categoryId = 'Please select an expense category.';
  } else if (validCategoryIds && !validCategoryIds.has(categoryId)) {
    errors.categoryId = 'Selected category does not exist or has been archived.';
  }

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (!title) {
    errors.title = 'Please enter what this expense was for (e.g., Lunch, Petrol).';
  } else if (title.length > 160) {
    errors.title = 'Title must be 160 characters or fewer.';
  }

  const amountPaise = payload.amountPaise;
  if (
    typeof amountPaise !== 'number' ||
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    errors.amount = 'Please enter a valid positive amount greater than zero.';
  } else if (amountPaise > 99999999999) {
    errors.amount = 'Amount exceeds the maximum allowed limit.';
  }

  if (!isValidISODate(payload.transactionDate)) {
    errors.transactionDate = 'Please select a valid expense date (YYYY-MM-DD).';
  }

  if (
    payload.paymentMethod !== undefined &&
    payload.paymentMethod !== null &&
    typeof payload.paymentMethod === 'string' &&
    payload.paymentMethod.trim().length > 60
  ) {
    errors.paymentMethod = 'Payment method must be 60 characters or fewer.';
  }

  if (
    payload.notes !== undefined &&
    payload.notes !== null &&
    typeof payload.notes === 'string' &&
    payload.notes.trim().length > 1000
  ) {
    errors.notes = 'Note must be 1,000 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateIncomePayload(payload: {
  incomeSource?: unknown;
  title?: unknown;
  amountPaise?: unknown;
  transactionDate?: unknown;
  paymentMethod?: unknown;
  notes?: unknown;
}): ValidationResult {
  const errors: Record<string, string> = {};

  const incomeSource =
    typeof payload.incomeSource === 'string' ? payload.incomeSource.trim() : '';
  if (!incomeSource) {
    errors.incomeSource = 'Please specify an income source (e.g., Salary, Freelance).';
  } else if (incomeSource.length > 100) {
    errors.incomeSource = 'Income source must be 100 characters or fewer.';
  }

  if (
    payload.title !== undefined &&
    payload.title !== null &&
    typeof payload.title === 'string' &&
    payload.title.trim().length > 160
  ) {
    errors.title = 'Description must be 160 characters or fewer.';
  }

  const amountPaise = payload.amountPaise;
  if (
    typeof amountPaise !== 'number' ||
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    errors.amount = 'Please enter a valid positive income amount greater than zero.';
  } else if (amountPaise > 99999999999) {
    errors.amount = 'Amount exceeds the maximum allowed limit.';
  }

  if (!isValidISODate(payload.transactionDate)) {
    errors.transactionDate = 'Please select a valid income date (YYYY-MM-DD).';
  }

  if (
    payload.notes !== undefined &&
    payload.notes !== null &&
    typeof payload.notes === 'string' &&
    payload.notes.trim().length > 1000
  ) {
    errors.notes = 'Note must be 1,000 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCategoryPayload(payload: {
  name?: unknown;
  color?: unknown;
  icon?: unknown;
  monthlyBudgetPaise?: unknown;
}): ValidationResult {
  const errors: Record<string, string> = {};

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) {
    errors.name = 'Category name is required.';
  } else if (name.length > 60) {
    errors.name = 'Category name must be 60 characters or fewer.';
  }

  const color = typeof payload.color === 'string' ? payload.color.trim() : '';
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
    errors.color = 'Please choose a valid hex color.';
  }

  const icon = typeof payload.icon === 'string' ? payload.icon.trim() : '';
  if (!icon || icon.length > 40) {
    errors.icon = 'Please select a valid category icon.';
  }

  if (payload.monthlyBudgetPaise !== undefined && payload.monthlyBudgetPaise !== null) {
    if (
      typeof payload.monthlyBudgetPaise !== 'number' ||
      !Number.isSafeInteger(payload.monthlyBudgetPaise) ||
      payload.monthlyBudgetPaise < 0
    ) {
      errors.monthlyBudget = 'Monthly budget must be a non-negative amount.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function slugifyCategoryName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'category';
}

