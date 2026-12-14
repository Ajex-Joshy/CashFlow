import { supabase } from './supabase';
import type {
  Asset,
  BudgetBucket,
  Category,
  CreateAssetInput,
  CreateCategoryInput,
  CreateExpenseInput,
  CreateIncomeInput,
  CreateLiabilityInput,
  Liability,
  QuickExpenseSuggestion,
  QuickIncomeSuggestion,
  Transaction,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateLiabilityInput,
  UpdateTransactionInput,
  UserProfile,
} from '../types/finance';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_QUICK_INCOME_SUGGESTIONS,
  getCategoryBudgetBucket,
  INCOME_SOURCES,
  PAYMENT_METHODS,
  QUICK_EXPENSE_SUGGESTIONS,
} from './constants';
import { slugifyCategoryName } from './validation';

async function hashPassword(password: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function decodeGoogleJwt(credential: string): {
  sub: string;
  email: string;
  name: string;
  picture?: string;
} {
  const base64Url = credential.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(
    atob(base64)
      .split('')
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  );
  return JSON.parse(jsonPayload);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDbUser(row: any): UserProfile {
  let quickExpense: QuickExpenseSuggestion[] = QUICK_EXPENSE_SUGGESTIONS;
  if (Array.isArray(row.quick_expense_json)) {
    quickExpense = row.quick_expense_json;
  } else if (typeof row.quick_expense_json === 'string') {
    try {
      quickExpense = JSON.parse(row.quick_expense_json);
    } catch {
      quickExpense = QUICK_EXPENSE_SUGGESTIONS;
    }
  }

  let quickIncome: QuickIncomeSuggestion[] = DEFAULT_QUICK_INCOME_SUGGESTIONS;
  if (Array.isArray(row.quick_income_json)) {
    quickIncome = row.quick_income_json;
  } else if (typeof row.quick_income_json === 'string') {
    try {
      quickIncome = JSON.parse(row.quick_income_json);
    } catch {
      quickIncome = DEFAULT_QUICK_INCOME_SUGGESTIONS;
    }
  } else {
    try {
      const cached =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem('cashflow_quick_income')
          : null;
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          quickIncome = parsed;
        }
      }
    } catch {
      // ignore
    }
  }

  let incomeSources: string[] = INCOME_SOURCES;
  if (Array.isArray(row.income_sources_json)) {
    incomeSources = row.income_sources_json;
  } else if (typeof row.income_sources_json === 'string') {
    try {
      incomeSources = JSON.parse(row.income_sources_json);
    } catch {
      incomeSources = INCOME_SOURCES;
    }
  }

  let paymentMethods: string[] = PAYMENT_METHODS;
  if (Array.isArray(row.payment_methods_json)) {
    paymentMethods = row.payment_methods_json;
  } else if (typeof row.payment_methods_json === 'string') {
    try {
      paymentMethods = JSON.parse(row.payment_methods_json);
    } catch {
      paymentMethods = PAYMENT_METHODS;
    }
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name || 'Personal Workspace',
    avatarUrl: row.avatar_url || null,
    currency: row.currency || 'INR',
    numberFormat: row.number_format || 'en-IN',
    dateFormat: row.date_format || 'DD MMM YYYY',
    theme: row.theme || 'light',
    openingBalancePaise: Number(row.opening_balance_paise || 0),
    openingBalanceDate: row.opening_balance_date || '2026-01-01',
    quickExpenseSuggestions: quickExpense,
    quickIncomeSuggestions: quickIncome,
    incomeSources: incomeSources,
    enablePaymentMethod: Boolean(row.enable_payment_method),
    enableDepositMethod: Boolean(row.enable_deposit_method),
    paymentMethods: paymentMethods,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
import { getActiveGoogleClientId } from './googleDriveService';

export function mapDbCategory(row: any): Category {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    slug: row.slug,
    color: row.color,
    icon: row.icon,
    type: row.type,
    monthlyBudgetPaise:
      row.monthly_budget_paise !== null && row.monthly_budget_paise !== undefined
        ? Number(row.monthly_budget_paise)
        : null,
    budgetBucket:
      row.budget_bucket && ['needs', 'wants', 'savings'].includes(row.budget_bucket)
        ? (row.budget_bucket as BudgetBucket)
        : getCategoryBudgetBucket({ slug: row.slug, name: row.name }),
    isDefault: Boolean(row.is_default),
    isArchived: Boolean(row.is_archived),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function extractPlaceAndCleanNotes(rawNotes: string | null): {
  placeName: string | null;
  cleanNotes: string | null;
} {
  if (!rawNotes) return { placeName: null, cleanNotes: null };
  const match = rawNotes.match(/\[(?:Place|Restaurant|Theater):\s*([^\]]+)\]/i);
  if (match) {
    const placeName = match[1].trim();
    const cleanNotes =
      rawNotes.replace(/\[(?:Place|Restaurant|Theater):\s*[^\]]+\]/i, '').trim() || null;
    return { placeName, cleanNotes };
  }
  return { placeName: null, cleanNotes: rawNotes };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDbTransaction(row: any, categories: Category[]): Transaction {
  const cat = categories.find((c) => c.id === row.category_id);
  const extracted = extractPlaceAndCleanNotes(row.notes || null);
  const placeName = row.place_name || extracted.placeName || null;
  const notes = row.place_name ? (row.notes || null) : extracted.cleanNotes;

  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    amountPaise: Number(row.amount_paise),
    transactionDate: row.transaction_date,
    categoryId: row.category_id || null,
    categoryName: cat?.name,
    categoryColor: cat?.color,
    categoryIcon: cat?.icon,
    incomeSource: row.income_source || null,
    paymentMethod: row.payment_method || null,
    mealSlot: row.meal_slot || null,
    placeName,
    notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapDbAsset(row: any): Asset {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    category: row.category,
    institutionOrPlatform: row.institution_or_platform || null,
    valuePaise: Number(row.value_paise || 0),
    isLiquid: Boolean(row.is_liquid),
    notes: row.notes || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapDbLiability(row: any): Liability {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    category: row.category,
    lenderOrInstitution: row.lender_or_institution || null,
    currentBalancePaise: Number(row.current_balance_paise || 0),
    originalAmountPaise: row.original_amount_paise !== null && row.original_amount_paise !== undefined ? Number(row.original_amount_paise) : null,
    interestRatePercent: row.interest_rate_percent !== null && row.interest_rate_percent !== undefined ? Number(row.interest_rate_percent) : null,
    monthlyEmiPaise: row.monthly_emi_paise !== null && row.monthly_emi_paise !== undefined ? Number(row.monthly_emi_paise) : null,
    dueDateDay: row.due_date_day !== null && row.due_date_day !== undefined ? Number(row.due_date_day) : null,
    notes: row.notes || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function seedDefaultCategories(userId: string): Promise<Category[]> {
  const seeds = DEFAULT_EXPENSE_CATEGORIES.map((cat) => ({
    user_id: userId,
    name: cat.name,
    slug: cat.slug,
    color: cat.color,
    icon: cat.icon,
    type: 'expense',
    monthly_budget_paise: cat.monthlyBudgetPaise,
    budget_bucket: cat.budgetBucket || 'needs',
    is_default: true,
    is_archived: false,
  }));

  const { data, error } = await supabase.from('categories').insert(seeds).select();
  if (error || !data) {
    console.error('Failed to seed categories:', error);
    return [];
  }
  return data.map(mapDbCategory);
}

function formatSupabaseAuthError(err: { message?: string; code?: string; status?: number } | null | undefined, fallback: string): string {
  const msg = String(err?.message || '').trim();
  const status = err?.status;
  if (
    status === 526 ||
    (status && status >= 500) ||
    msg.includes('526') ||
    msg.toLowerCase().includes('failed to fetch') ||
    msg.toLowerCase().includes('network') ||
    msg.toLowerCase().includes('load failed')
  ) {
    return 'Unable to reach database server (connection/SSL error). Please refresh and try again.';
  }
  return msg ? `${fallback} (${msg})` : fallback;
}

export async function supabaseBootstrap(token: string | null) {
  const googleClientId = getActiveGoogleClientId(import.meta.env.VITE_GOOGLE_CLIENT_ID);

  if (!token) {
    return {
      user: null,
      sessionToken: null,
      categories: [],
      transactions: [],
      googleClientId,
    };
  }

  // Validate session
  const { data: sessionData, error: sessionErr } = await supabase
    .from('sessions')
    .select('user_id, expires_at')
    .eq('token', token)
    .maybeSingle();

  if (sessionErr) {
    return {
      user: null,
      sessionToken: token,
      categories: [],
      transactions: [],
      googleClientId,
      connectionError: formatSupabaseAuthError(
        sessionErr,
        'Unable to verify your session with the database.'
      ),
    };
  }

  if (!sessionData) {
    return {
      user: null,
      sessionToken: null,
      categories: [],
      transactions: [],
      googleClientId,
    };
  }

  if (new Date(sessionData.expires_at) < new Date()) {
    await supabase.from('sessions').delete().eq('token', token);
    return {
      user: null,
      sessionToken: null,
      categories: [],
      transactions: [],
      assets: [],
      liabilities: [],
      googleClientId,
    };
  }

  const userId = sessionData.user_id;

  // Fetch user profile
  const { data: userData, error: userErr } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (userErr) {
    return {
      user: null,
      sessionToken: token,
      categories: [],
      transactions: [],
      assets: [],
      liabilities: [],
      googleClientId,
      connectionError: formatSupabaseAuthError(
        userErr,
        'Unable to load user profile from database.'
      ),
    };
  }

  if (!userData) {
    return {
      user: null,
      sessionToken: null,
      categories: [],
      transactions: [],
      assets: [],
      liabilities: [],
      googleClientId,
    };
  }

  // Fetch categories
  const { data: catRows } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', userId)
    .order('name', { ascending: true });

  let categories = (catRows || []).map(mapDbCategory);
  if (categories.length === 0) {
    categories = await seedDefaultCategories(userId);
  }

  // Fetch transactions
  const { data: txRows } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  const transactions = (txRows || []).map((row) =>
    mapDbTransaction(row, categories)
  );

  // Fetch assets
  let assets: Asset[] = [];
  try {
    const { data: assetRows } = await supabase
      .from('assets')
      .select('*')
      .eq('user_id', userId)
      .order('value_paise', { ascending: false });
    assets = (assetRows || []).map(mapDbAsset);
  } catch {
    assets = [];
  }

  // Fetch liabilities
  let liabilities: Liability[] = [];
  try {
    const { data: liabilityRows } = await supabase
      .from('liabilities')
      .select('*')
      .eq('user_id', userId)
      .order('current_balance_paise', { ascending: false });
    liabilities = (liabilityRows || []).map(mapDbLiability);
  } catch {
    liabilities = [];
  }

  return {
    user: mapDbUser(userData),
    sessionToken: token,
    categories,
    transactions,
    assets,
    liabilities,
    googleClientId,
  };
}

export async function supabaseLoginWithGoogle(credential: string) {
  try {
    const payload = decodeGoogleJwt(credential);
    const email = payload.email.toLowerCase().trim();
    const fullName = payload.name || 'Personal Workspace';
    const avatarUrl = payload.picture || null;
    const googleSub = payload.sub;

    // Check if user exists by email or google_sub
    const { data: existingUser, error: lookupErr } = await supabase
      .from('user_profiles')
      .select('*')
      .or(`email.eq.${email},google_sub.eq.${googleSub}`)
      .maybeSingle();

    if (lookupErr) {
      return {
        ok: false,
        error: formatSupabaseAuthError(
          lookupErr,
          'Could not look up your user profile in database.'
        ),
      };
    }

    let userRow = existingUser;
    let isNewUser = false;

    if (!userRow) {
      isNewUser = true;
      const { data: inserted, error: insertErr } = await supabase
        .from('user_profiles')
        .insert({
          email,
          google_sub: googleSub,
          full_name: fullName,
          avatar_url: avatarUrl,
        })
        .select()
        .single();

      if (insertErr || !inserted) {
        if (insertErr?.code === '23505') {
          const { data: retryUser } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('email', email)
            .maybeSingle();
          if (retryUser) {
            userRow = retryUser;
            isNewUser = false;
          }
        }
        if (!userRow) {
          return {
            ok: false,
            error: formatSupabaseAuthError(
              insertErr,
              'Could not create user profile in database.'
            ),
          };
        }
      } else {
        userRow = inserted;
      }
    } else {
      // Update avatar if changed
      await supabase
        .from('user_profiles')
        .update({
          avatar_url: avatarUrl || userRow.avatar_url,
          full_name: userRow.full_name || fullName,
          google_sub: googleSub,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userRow.id);
    }

    const userId = userRow.id;

    // Create session
    const token = crypto.randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    const { error: sessionInsertErr } = await supabase.from('sessions').insert({
      token,
      user_id: userId,
      expires_at: expiresAt,
    });
    if (sessionInsertErr) {
      return {
        ok: false,
        error: formatSupabaseAuthError(
          sessionInsertErr,
          'Could not start session in database.'
        ),
      };
    }

    // Categories
    let categories: Category[] = [];
    if (isNewUser) {
      categories = await seedDefaultCategories(userId);
    } else {
      const { data: catRows } = await supabase
        .from('categories')
        .select('*')
        .eq('user_id', userId)
        .order('name', { ascending: true });
      categories = (catRows || []).map(mapDbCategory);
      if (categories.length === 0) {
        categories = await seedDefaultCategories(userId);
      }
    }

    // Transactions
    const { data: txRows } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('transaction_date', { ascending: false });

    const transactions = (txRows || []).map((row) =>
      mapDbTransaction(row, categories)
    );

    return {
      ok: true,
      user: mapDbUser(userRow),
      sessionToken: token,
      categories,
      transactions,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Google authentication failed',
    };
  }
}

export async function supabaseRegister(email: string, fullName: string, pass: string) {
  try {
    const cleanEmail = email.toLowerCase().trim();
    const hash = await hashPassword(pass);

    const { data: existing, error: lookupErr } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (lookupErr) {
      return {
        ok: false,
        error: formatSupabaseAuthError(lookupErr, 'Could not verify account availability.'),
      };
    }

    if (existing) {
      return { ok: false, error: 'An account with this email already exists.' };
    }

    const { data: newUser, error: insertErr } = await supabase
      .from('user_profiles')
      .insert({
        email: cleanEmail,
        password_hash: hash,
        full_name: fullName.trim() || 'Personal Workspace',
      })
      .select()
      .single();

    if (insertErr || !newUser) {
      return {
        ok: false,
        error: formatSupabaseAuthError(insertErr, 'Could not create account.'),
      };
    }

    const userId = newUser.id;
    const token = crypto.randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    await supabase.from('sessions').insert({
      token,
      user_id: userId,
      expires_at: expiresAt,
    });

    const categories = await seedDefaultCategories(userId);

    return {
      ok: true,
      user: mapDbUser(newUser),
      sessionToken: token,
      categories,
      transactions: [],
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Registration failed',
    };
  }
}

export async function supabaseLogin(email: string, pass: string) {
  try {
    const cleanEmail = email.toLowerCase().trim();
    const hash = await hashPassword(pass);

    const { data: userRow, error: lookupErr } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (lookupErr) {
      return {
        ok: false,
        error: formatSupabaseAuthError(lookupErr, 'Could not reach database to sign in.'),
      };
    }

    if (!userRow || userRow.password_hash !== hash) {
      return { ok: false, error: 'Invalid email or password.' };
    }

    const userId = userRow.id;
    const token = crypto.randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    await supabase.from('sessions').insert({
      token,
      user_id: userId,
      expires_at: expiresAt,
    });

    const { data: catRows } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('name', { ascending: true });

    let categories = (catRows || []).map(mapDbCategory);
    if (categories.length === 0) {
      categories = await seedDefaultCategories(userId);
    }

    const { data: txRows } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('transaction_date', { ascending: false });

    const transactions = (txRows || []).map((row) =>
      mapDbTransaction(row, categories)
    );

    return {
      ok: true,
      user: mapDbUser(userRow),
      sessionToken: token,
      categories,
      transactions,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Login failed',
    };
  }
}

export async function supabaseCreateExpense(
  userId: string,
  input: CreateExpenseInput,
  categories: Category[]
) {
  const placeTag = input.placeName?.trim() ? `[Place: ${input.placeName.trim()}]` : '';
  const notesWithFallback = input.notes?.trim()
    ? `${input.notes.trim()}${placeTag ? ` ${placeTag}` : ''}`
    : placeTag || null;

  let { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: userId,
      type: 'expense',
      title: input.title.trim(),
      amount_paise: input.amountPaise,
      transaction_date: input.transactionDate,
      category_id: input.categoryId,
      payment_method: input.paymentMethod || null,
      meal_slot: input.mealSlot || null,
      place_name: input.placeName?.trim() || null,
      notes: input.notes || null,
    })
    .select()
    .single();

  // If column place_name doesn't exist in Supabase yet, fallback gracefully to storing in notes
  if (error && (error.message?.includes('place_name') || (error as any).code === '42703')) {
    const retry = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        type: 'expense',
        title: input.title.trim(),
        amount_paise: input.amountPaise,
        transaction_date: input.transactionDate,
        category_id: input.categoryId,
        payment_method: input.paymentMethod || null,
        meal_slot: input.mealSlot || null,
        notes: notesWithFallback,
      })
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return { ok: false, error: error?.message || 'Could not save expense' };
  }
  return { ok: true, transaction: mapDbTransaction(data, categories) };
}

export async function supabaseCreateIncome(
  userId: string,
  input: CreateIncomeInput,
  categories: Category[]
) {
  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: userId,
      type: 'income',
      title: (input.title && input.title.trim()) || input.incomeSource.trim(),
      amount_paise: input.amountPaise,
      transaction_date: input.transactionDate,
      income_source: input.incomeSource.trim(),
      payment_method: input.paymentMethod || null,
      notes: input.notes || null,
    })
    .select()
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message || 'Could not save income' };
  }
  return { ok: true, transaction: mapDbTransaction(data, categories) };
}

export async function supabaseUpdateTransaction(
  id: string,
  input: UpdateTransactionInput,
  categories: Category[]
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.amountPaise !== undefined) updates.amount_paise = input.amountPaise;
  if (input.transactionDate !== undefined) updates.transaction_date = input.transactionDate;
  if (input.categoryId !== undefined) updates.category_id = input.categoryId;
  if (input.incomeSource !== undefined) updates.income_source = input.incomeSource;
  if (input.paymentMethod !== undefined) updates.payment_method = input.paymentMethod;
  if (input.mealSlot !== undefined) updates.meal_slot = input.mealSlot;
  if (input.placeName !== undefined) updates.place_name = input.placeName?.trim() || null;
  if (input.notes !== undefined) updates.notes = input.notes;

  let { data, error } = await supabase
    .from('transactions')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error && (error.message?.includes('place_name') || (error as any).code === '42703')) {
    delete updates.place_name;
    if (input.placeName !== undefined) {
      const placeTag = input.placeName?.trim() ? `[Place: ${input.placeName.trim()}]` : '';
      const baseNotes = (input.notes !== undefined ? input.notes : '') || '';
      updates.notes = baseNotes.trim()
        ? `${baseNotes.trim()}${placeTag ? ` ${placeTag}` : ''}`
        : placeTag || null;
    }
    const retry = await supabase
      .from('transactions')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return { ok: false, error: error?.message || 'Could not update transaction' };
  }
  return { ok: true, transaction: mapDbTransaction(data, categories) };
}

export async function supabaseDeleteTransaction(id: string) {
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function supabaseCreateCategory(
  userId: string,
  input: CreateCategoryInput
) {
  const slug = slugifyCategoryName(input.name);
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      slug,
      color: input.color,
      icon: input.icon,
      type: 'expense',
      monthly_budget_paise: input.monthlyBudgetPaise || null,
      budget_bucket: input.budgetBucket || getCategoryBudgetBucket({ name: input.name }),
      is_default: false,
      is_archived: false,
    })
    .select()
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message || 'Could not create category' };
  }
  return { ok: true, category: mapDbCategory(data) };
}

export async function supabaseUpdateCategory(
  id: string,
  input: UpdateCategoryInput
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) {
    updates.name = input.name.trim();
    updates.slug = slugifyCategoryName(input.name);
  }
  if (input.color !== undefined) updates.color = input.color;
  if (input.icon !== undefined) updates.icon = input.icon;
  if (input.monthlyBudgetPaise !== undefined) updates.monthly_budget_paise = input.monthlyBudgetPaise;
  if (input.budgetBucket !== undefined) updates.budget_bucket = input.budgetBucket;
  if (input.isArchived !== undefined) updates.is_archived = input.isArchived;

  const { data, error } = await supabase
    .from('categories')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message || 'Could not update category' };
  }
  return { ok: true, category: mapDbCategory(data) };
}

export async function supabaseDeleteCategory(id: string, reassignToId?: string) {
  if (reassignToId) {
    await supabase
      .from('transactions')
      .update({ category_id: reassignToId })
      .eq('category_id', id);
  }
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function supabaseUpdateProfile(
  userId: string,
  updates: Partial<UserProfile>
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dbUpdates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.fullName !== undefined) dbUpdates.full_name = updates.fullName;
  if (updates.currency !== undefined) dbUpdates.currency = updates.currency;
  if (updates.numberFormat !== undefined) dbUpdates.number_format = updates.numberFormat;
  if (updates.dateFormat !== undefined) dbUpdates.date_format = updates.dateFormat;
  if (updates.theme !== undefined) dbUpdates.theme = updates.theme;
  if (updates.openingBalancePaise !== undefined) dbUpdates.opening_balance_paise = updates.openingBalancePaise;
  if (updates.openingBalanceDate !== undefined) dbUpdates.opening_balance_date = updates.openingBalanceDate;
  if (updates.quickExpenseSuggestions !== undefined) {
    dbUpdates.quick_expense_json = updates.quickExpenseSuggestions;
  }
  if (updates.quickIncomeSuggestions !== undefined) {
    dbUpdates.quick_income_json = updates.quickIncomeSuggestions;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          'cashflow_quick_income',
          JSON.stringify(updates.quickIncomeSuggestions)
        );
      }
    } catch {
      // ignore
    }
  }
  if (updates.incomeSources !== undefined) {
    dbUpdates.income_sources_json = updates.incomeSources;
  }
  if (updates.enablePaymentMethod !== undefined) {
    dbUpdates.enable_payment_method = updates.enablePaymentMethod;
  }
  if (updates.enableDepositMethod !== undefined) {
    dbUpdates.enable_deposit_method = updates.enableDepositMethod;
  }
  if (updates.paymentMethods !== undefined) {
    dbUpdates.payment_methods_json = updates.paymentMethods;
  }

  let { data, error } = await supabase
    .from('user_profiles')
    .update(dbUpdates)
    .eq('id', userId)
    .select()
    .single();

  if (
    error &&
    (error.message?.includes('quick_income_json') ||
      error.message?.includes('schema cache'))
  ) {
    const fallbackUpdates = { ...dbUpdates };
    delete fallbackUpdates.quick_income_json;
    const retry = await supabase
      .from('user_profiles')
      .update(fallbackUpdates)
      .eq('id', userId)
      .select()
      .single();
    if (!retry.error && retry.data) {
      data = retry.data;
      error = null;
    }
  }

  if (error || !data) {
    return { ok: false, error: error?.message || 'Could not update profile' };
  }
  return { ok: true, user: mapDbUser(data) };
}

export async function supabaseResetData(userId: string) {
  await supabase.from('transactions').delete().eq('user_id', userId);
  await supabase.from('categories').delete().eq('user_id', userId);
  try {
    await supabase.from('assets').delete().eq('user_id', userId);
  } catch {
    // ignore
  }
  try {
    await supabase.from('liabilities').delete().eq('user_id', userId);
  } catch {
    // ignore
  }
  try {
    await supabase
      .from('user_profiles')
      .update({ opening_balance_paise: 0 })
      .eq('id', userId);
  } catch {
    // ignore
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('cashflow_assets_fallback');
      localStorage.removeItem('cashflow_liabilities_fallback');
    }
  } catch {
    // ignore
  }

  const categories = await seedDefaultCategories(userId);
  return { ok: true, categories };
}

export async function supabaseLogout(token: string) {
  await supabase.from('sessions').delete().eq('token', token);
}

// -------------------------------------------------------------
// Assets & Liabilities CRUD (Direct Supabase with graceful fallback)
// -------------------------------------------------------------

const LOCAL_ASSETS_KEY = 'cashflow_assets_fallback';
const LOCAL_LIABILITIES_KEY = 'cashflow_liabilities_fallback';

export async function supabaseGetAssets(userId: string): Promise<Asset[]> {
  try {
    const { data, error } = await supabase
      .from('assets')
      .select('*')
      .eq('user_id', userId)
      .order('value_paise', { ascending: false });
    if (!error && data) {
      const mapped = data.map(mapDbAsset);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LOCAL_ASSETS_KEY, JSON.stringify(mapped));
        }
      } catch {}
      return mapped;
    }
  } catch {
    // fallback
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
      if (raw) return JSON.parse(raw);
    }
  } catch {}
  return [];
}

export async function supabaseCreateAsset(
  userId: string,
  input: CreateAssetInput
): Promise<{ ok: boolean; asset?: Asset; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('assets')
      .insert({
        user_id: userId,
        name: input.name.trim(),
        category: input.category,
        institution_or_platform: input.institutionOrPlatform?.trim() || null,
        value_paise: input.valuePaise,
        is_liquid: input.isLiquid !== undefined ? input.isLiquid : true,
        notes: input.notes?.trim() || null,
      })
      .select()
      .single();

    if (!error && data) {
      const asset = mapDbAsset(data);
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
          const list: Asset[] = raw ? JSON.parse(raw) : [];
          localStorage.setItem(LOCAL_ASSETS_KEY, JSON.stringify([asset, ...list.filter((a) => a.id !== asset.id)]));
        }
      } catch {}
      return { ok: true, asset };
    }
  } catch {}

  // Fallback to local storage if Supabase table is not configured
  const localAsset: Asset = {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `asset-${Date.now()}`,
    userId,
    name: input.name.trim(),
    category: input.category,
    institutionOrPlatform: input.institutionOrPlatform?.trim() || null,
    valuePaise: input.valuePaise,
    isLiquid: input.isLiquid !== undefined ? input.isLiquid : true,
    notes: input.notes?.trim() || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
      const list: Asset[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem(LOCAL_ASSETS_KEY, JSON.stringify([localAsset, ...list]));
    }
  } catch {}

  return { ok: true, asset: localAsset };
}

export async function supabaseUpdateAsset(
  id: string,
  input: UpdateAssetInput
): Promise<{ ok: boolean; asset?: Asset; error?: string }> {
  try {
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.category !== undefined) updates.category = input.category;
    if (input.institutionOrPlatform !== undefined) updates.institution_or_platform = input.institutionOrPlatform?.trim() || null;
    if (input.valuePaise !== undefined) updates.value_paise = input.valuePaise;
    if (input.isLiquid !== undefined) updates.is_liquid = input.isLiquid;
    if (input.notes !== undefined) updates.notes = input.notes?.trim() || null;

    const { data, error } = await supabase
      .from('assets')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (!error && data) {
      const asset = mapDbAsset(data);
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
          if (raw) {
            const list: Asset[] = JSON.parse(raw);
            localStorage.setItem(
              LOCAL_ASSETS_KEY,
              JSON.stringify(list.map((a) => (a.id === id ? asset : a)))
            );
          }
        }
      } catch {}
      return { ok: true, asset };
    }
  } catch {}

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
      if (raw) {
        const list: Asset[] = JSON.parse(raw);
        const idx = list.findIndex((a) => a.id === id);
        if (idx !== -1) {
          const updated: Asset = {
            ...list[idx],
            ...input,
            updatedAt: new Date().toISOString(),
          };
          list[idx] = updated;
          localStorage.setItem(LOCAL_ASSETS_KEY, JSON.stringify(list));
          return { ok: true, asset: updated };
        }
      }
    }
  } catch {}

  return { ok: true };
}

export async function supabaseDeleteAsset(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    await supabase.from('assets').delete().eq('id', id);
  } catch {}

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
      if (raw) {
        const list: Asset[] = JSON.parse(raw);
        localStorage.setItem(
          LOCAL_ASSETS_KEY,
          JSON.stringify(list.filter((a) => a.id !== id))
        );
      }
    }
  } catch {}

  return { ok: true };
}

export async function supabaseGetLiabilities(userId: string): Promise<Liability[]> {
  try {
    const { data, error } = await supabase
      .from('liabilities')
      .select('*')
      .eq('user_id', userId)
      .order('current_balance_paise', { ascending: false });
    if (!error && data) {
      const mapped = data.map(mapDbLiability);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LOCAL_LIABILITIES_KEY, JSON.stringify(mapped));
        }
      } catch {}
      return mapped;
    }
  } catch {
    // fallback
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_LIABILITIES_KEY);
      if (raw) return JSON.parse(raw);
    }
  } catch {}
  return [];
}

export async function supabaseCreateLiability(
  userId: string,
  input: CreateLiabilityInput
): Promise<{ ok: boolean; liability?: Liability; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('liabilities')
      .insert({
        user_id: userId,
        name: input.name.trim(),
        category: input.category,
        lender_or_institution: input.lenderOrInstitution?.trim() || null,
        current_balance_paise: input.currentBalancePaise,
        original_amount_paise: input.originalAmountPaise ?? null,
        interest_rate_percent: input.interestRatePercent ?? null,
        monthly_emi_paise: input.monthlyEmiPaise ?? null,
        due_date_day: input.dueDateDay ?? null,
        notes: input.notes?.trim() || null,
      })
      .select()
      .single();

    if (!error && data) {
      const liability = mapDbLiability(data);
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(LOCAL_LIABILITIES_KEY);
          const list: Liability[] = raw ? JSON.parse(raw) : [];
          localStorage.setItem(
            LOCAL_LIABILITIES_KEY,
            JSON.stringify([liability, ...list.filter((l) => l.id !== liability.id)])
          );
        }
      } catch {}
      return { ok: true, liability };
    }
  } catch {}

  const localLiability: Liability = {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `liab-${Date.now()}`,
    userId,
    name: input.name.trim(),
    category: input.category,
    lenderOrInstitution: input.lenderOrInstitution?.trim() || null,
    currentBalancePaise: input.currentBalancePaise,
    originalAmountPaise: input.originalAmountPaise ?? null,
    interestRatePercent: input.interestRatePercent ?? null,
    monthlyEmiPaise: input.monthlyEmiPaise ?? null,
    dueDateDay: input.dueDateDay ?? null,
    notes: input.notes?.trim() || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_LIABILITIES_KEY);
      const list: Liability[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem(LOCAL_LIABILITIES_KEY, JSON.stringify([localLiability, ...list]));
    }
  } catch {}

  return { ok: true, liability: localLiability };
}

export async function supabaseUpdateLiability(
  id: string,
  input: UpdateLiabilityInput
): Promise<{ ok: boolean; liability?: Liability; error?: string }> {
  try {
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.category !== undefined) updates.category = input.category;
    if (input.lenderOrInstitution !== undefined) updates.lender_or_institution = input.lenderOrInstitution?.trim() || null;
    if (input.currentBalancePaise !== undefined) updates.current_balance_paise = input.currentBalancePaise;
    if (input.originalAmountPaise !== undefined) updates.original_amount_paise = input.originalAmountPaise;
    if (input.interestRatePercent !== undefined) updates.interest_rate_percent = input.interestRatePercent;
    if (input.monthlyEmiPaise !== undefined) updates.monthly_emi_paise = input.monthlyEmiPaise;
    if (input.dueDateDay !== undefined) updates.due_date_day = input.dueDateDay;
    if (input.notes !== undefined) updates.notes = input.notes?.trim() || null;

    const { data, error } = await supabase
      .from('liabilities')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (!error && data) {
      const liability = mapDbLiability(data);
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(LOCAL_LIABILITIES_KEY);
          if (raw) {
            const list: Liability[] = JSON.parse(raw);
            localStorage.setItem(
              LOCAL_LIABILITIES_KEY,
              JSON.stringify(list.map((l) => (l.id === id ? liability : l)))
            );
          }
        }
      } catch {}
      return { ok: true, liability };
    }
  } catch {}

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_LIABILITIES_KEY);
      if (raw) {
        const list: Liability[] = JSON.parse(raw);
        const idx = list.findIndex((l) => l.id === id);
        if (idx !== -1) {
          const updated: Liability = {
            ...list[idx],
            ...input,
            updatedAt: new Date().toISOString(),
          };
          list[idx] = updated;
          localStorage.setItem(LOCAL_LIABILITIES_KEY, JSON.stringify(list));
          return { ok: true, liability: updated };
        }
      }
    }
  } catch {}

  return { ok: true };
}

export async function supabaseDeleteLiability(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    await supabase.from('liabilities').delete().eq('id', id);
  } catch {}

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_LIABILITIES_KEY);
      if (raw) {
        const list: Liability[] = JSON.parse(raw);
        localStorage.setItem(
          LOCAL_LIABILITIES_KEY,
          JSON.stringify(list.filter((l) => l.id !== id))
        );
      }
    }
  } catch {}

  return { ok: true };
}

// -------------------------------------------------------------
// Bulk Import & Restore (Supabase)
// -------------------------------------------------------------

export async function supabaseImportTransactions(
  userId: string,
  txList: Array<{
    type: 'expense' | 'income';
    title: string;
    amountPaise: number;
    transactionDate: string;
    categoryId?: string | null;
    incomeSource?: string | null;
    paymentMethod?: string | null;
    mealSlot?: string | null;
    placeName?: string | null;
    notes?: string | null;
  }>
): Promise<{ ok: boolean; count?: number; error?: string }> {
  try {
    const rows = txList.map((tx) => ({
      user_id: userId,
      type: tx.type,
      title: tx.title,
      amount_paise: tx.amountPaise,
      transaction_date: tx.transactionDate,
      category_id: tx.type === 'expense' ? tx.categoryId || null : null,
      income_source: tx.type === 'income' ? tx.incomeSource || tx.title : null,
      payment_method: tx.paymentMethod || null,
      meal_slot: tx.mealSlot || null,
      place_name: tx.placeName || null,
      notes: tx.notes || null,
    }));

    const BATCH_SIZE = 100;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const { error } = await supabase.from('transactions').insert(batch);
      if (error) {
        if (error.message?.includes('place_name') || (error as any).code === '42703') {
          // Fallback without place_name column
          const fallbackBatch = batch.map((r: any) => {
            const copy = { ...r };
            if (copy.place_name) {
              const tag = `[Place: ${copy.place_name}]`;
              copy.notes = copy.notes ? `${copy.notes} ${tag}` : tag;
            }
            delete copy.place_name;
            return copy;
          });
          const retry = await supabase.from('transactions').insert(fallbackBatch);
          if (retry.error) return { ok: false, error: retry.error.message };
        } else {
          return { ok: false, error: error.message };
        }
      }
    }
    return { ok: true, count: rows.length };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to import transactions' };
  }
}

export async function supabaseRestoreBackup(
  userId: string,
  backup: {
    categories?: any[];
    transactions?: any[];
    assets?: any[];
    liabilities?: any[];
    user?: any;
  },
  mode: 'merge' | 'replace'
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (mode === 'replace') {
      await supabase.from('transactions').delete().eq('user_id', userId);
      await supabase.from('assets').delete().eq('user_id', userId);
      await supabase.from('liabilities').delete().eq('user_id', userId);
    }

    // 1. Restore categories if present
    const { data: catRows } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', userId);
    const existingCats: Category[] = (catRows || []).map(mapDbCategory);
    const catIdMap = new Map<string, string>(); // oldId / slug / name -> canonical newId

    const registerCat = (c: Category) => {
      catIdMap.set(c.id, c.id);
      if (c.slug) catIdMap.set(c.slug.toLowerCase(), c.id);
      if (c.name) catIdMap.set(c.name.toLowerCase(), c.id);
    };

    existingCats.forEach(registerCat);

    // Build map of backup category ID -> backup category object to resolve old IDs
    const backupCatById = new Map<string, any>();
    if (Array.isArray(backup.categories)) {
      for (const cat of backup.categories) {
        if (cat && cat.id) backupCatById.set(cat.id, cat);
      }
    }

    if (Array.isArray(backup.categories) && backup.categories.length > 0) {
      for (const cat of backup.categories) {
        if (!cat || !cat.name) continue;
        const lowerName = cat.name.trim().toLowerCase();
        const catSlug = (cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).toLowerCase();
        const budgetPaise =
          cat.monthlyBudgetPaise !== undefined
            ? cat.monthlyBudgetPaise
            : cat.monthly_budget_paise !== undefined
            ? cat.monthly_budget_paise
            : null;

        const match = existingCats.find(
          (c) => c.name.toLowerCase() === lowerName || (c.slug && c.slug.toLowerCase() === catSlug)
        );

        if (match) {
          if (cat.id) catIdMap.set(cat.id, match.id);
          catIdMap.set(catSlug, match.id);
          catIdMap.set(lowerName, match.id);

          // Update existing category with the backup's budget and styling so budgets don't mismatch!
          const catUpdates: Record<string, any> = {};
          if (budgetPaise !== null || mode === 'replace') {
            catUpdates.monthly_budget_paise = budgetPaise;
            match.monthlyBudgetPaise = budgetPaise;
          }
          if (cat.color) {
            catUpdates.color = cat.color;
            match.color = cat.color;
          }
          if (cat.icon) {
            catUpdates.icon = cat.icon;
            match.icon = cat.icon;
          }
          if (cat.isArchived !== undefined || cat.is_archived !== undefined) {
            catUpdates.is_archived = Boolean(cat.isArchived ?? cat.is_archived);
            match.isArchived = catUpdates.is_archived;
          }

          if (Object.keys(catUpdates).length > 0) {
            await supabase
              .from('categories')
              .update(catUpdates)
              .eq('id', match.id);
          }
          continue;
        }

        const { data: newCat, error } = await supabase
          .from('categories')
          .insert({
            user_id: userId,
            name: cat.name.trim(),
            slug: catSlug,
            color: cat.color || '#2563EB',
            icon: cat.icon || 'Folder',
            type: cat.type || 'expense',
            monthly_budget_paise: budgetPaise,
            is_default: false,
            is_archived: Boolean(cat.isArchived || cat.is_archived),
          })
          .select()
          .single();

        if (!error && newCat) {
          const mappedNewCat = mapDbCategory(newCat);
          existingCats.push(mappedNewCat);
          registerCat(mappedNewCat);
          if (cat.id) catIdMap.set(cat.id, newCat.id);
          catIdMap.set(catSlug, newCat.id);
          catIdMap.set(lowerName, newCat.id);
        }
      }
    }

    // 2. Restore transactions
    if (Array.isArray(backup.transactions) && backup.transactions.length > 0) {
      const existingTxSet = new Set<string>();
      if (mode === 'merge') {
        const { data: existingTx } = await supabase
          .from('transactions')
          .select('transaction_date, amount_paise, title')
          .eq('user_id', userId);
        (existingTx || []).forEach((t) => {
          existingTxSet.add(`${t.transaction_date}|${t.amount_paise}|${(t.title || '').trim().toLowerCase()}`);
        });
      }

      const txToInsert = backup.transactions
        .filter((t) => {
          if (!t || (!t.transactionDate && !t.transaction_date)) return false;
          const date = t.transactionDate || t.transaction_date;
          const amt = t.amountPaise !== undefined ? t.amountPaise : t.amount_paise;
          const title = (t.title || '').trim().toLowerCase();
          if (mode === 'merge' && existingTxSet.has(`${date}|${amt}|${title}`)) {
            return false;
          }
          return true;
        })
        .map((t) => {
          const oldCatId = t.categoryId || t.category_id;
          let mappedCatId: string | null = null;
          if (oldCatId) {
            // 1. Direct match in catIdMap
            mappedCatId = catIdMap.get(oldCatId) || catIdMap.get(String(oldCatId).toLowerCase()) || null;

            // 2. Look up original category from backup by old ID
            if (!mappedCatId) {
              const bCat = backupCatById.get(oldCatId);
              if (bCat) {
                if (bCat.slug) mappedCatId = catIdMap.get(bCat.slug.toLowerCase()) || null;
                if (!mappedCatId && bCat.name) mappedCatId = catIdMap.get(bCat.name.toLowerCase()) || null;
              }
            }

            // 3. Fallback check across existingCats
            if (!mappedCatId) {
              const match = existingCats.find(
                (c) =>
                  c.id === oldCatId ||
                  (c.slug && c.slug.toLowerCase() === String(oldCatId).toLowerCase()) ||
                  c.name.toLowerCase() === String(oldCatId).toLowerCase()
              );
              if (match) mappedCatId = match.id;
            }
          }

          return {
            user_id: userId,
            type: t.type || 'expense',
            title: t.title || 'Untitled',
            amount_paise: t.amountPaise !== undefined ? t.amountPaise : t.amount_paise || 0,
            transaction_date: t.transactionDate || t.transaction_date,
            category_id: t.type === 'income' ? null : mappedCatId,
            income_source: t.incomeSource || t.income_source || null,
            payment_method: t.paymentMethod || t.payment_method || null,
            meal_slot: t.mealSlot || t.meal_slot || null,
            place_name: t.placeName || t.place_name || null,
            notes: t.notes || null,
          };
        });

      const BATCH_SIZE = 100;
      for (let i = 0; i < txToInsert.length; i += BATCH_SIZE) {
        const batch = txToInsert.slice(i, i + BATCH_SIZE);
        const { error } = await supabase.from('transactions').insert(batch);
        if (error && (error.message?.includes('place_name') || (error as any).code === '42703')) {
          const fallbackBatch = batch.map((r: any) => {
            const copy = { ...r };
            if (copy.place_name) {
              const tag = `[Place: ${copy.place_name}]`;
              copy.notes = copy.notes ? `${copy.notes} ${tag}` : tag;
            }
            delete copy.place_name;
            return copy;
          });
          await supabase.from('transactions').insert(fallbackBatch);
        }
      }
    }

    // 3. Restore assets
    if (Array.isArray(backup.assets) && backup.assets.length > 0) {
      const assetRows = backup.assets.map((a) => ({
        user_id: userId,
        name: a.name,
        category: a.category || 'cash_savings',
        institution_or_platform: a.institutionOrPlatform || a.institution_or_platform || null,
        value_paise: a.valuePaise !== undefined ? a.valuePaise : a.value_paise || 0,
        is_liquid: Boolean(a.isLiquid ?? a.is_liquid),
        notes: a.notes || null,
      }));
      await supabase.from('assets').insert(assetRows);
    }

    // 4. Restore liabilities
    if (Array.isArray(backup.liabilities) && backup.liabilities.length > 0) {
      const liabRows = backup.liabilities.map((l) => ({
        user_id: userId,
        name: l.name,
        category: l.category || 'credit_card',
        lender_or_institution: l.lenderOrInstitution || l.lender_or_institution || null,
        current_balance_paise: l.currentBalancePaise !== undefined ? l.currentBalancePaise : l.current_balance_paise || 0,
        original_amount_paise: l.originalAmountPaise !== undefined ? l.originalAmountPaise : l.original_amount_paise || null,
        interest_rate_percent: l.interestRatePercent !== undefined ? l.interestRatePercent : l.interest_rate_percent || null,
        monthly_emi_paise: l.monthlyEmiPaise !== undefined ? l.monthlyEmiPaise : l.monthly_emi_paise || null,
        due_date_day: l.dueDateDay !== undefined ? l.dueDateDay : l.due_date_day || null,
        notes: l.notes || null,
      }));
      await supabase.from('liabilities').insert(liabRows);
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Restore failed' };
  }
}
