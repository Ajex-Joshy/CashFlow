import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import type { DatabaseSync } from 'node:sqlite';
import {
  getDb,
  hashPassword,
  seedDefaultCategoriesForUser,
  verifyPassword,
} from './db';
import {
  isValidISODate,
  slugifyCategoryName,
  validateCategoryPayload,
  validateExpensePayload,
  validateIncomePayload,
} from '../src/lib/validation';
import { getTodayLocalISO } from '../src/lib/money';
import {
  DEFAULT_QUICK_INCOME_SUGGESTIONS,
  getCategoryBudgetBucket,
  INCOME_SOURCES,
  PAYMENT_METHODS,
  QUICK_EXPENSE_SUGGESTIONS,
} from '../src/lib/constants';
import type {
  Asset,
  BudgetBucket,
  Liability,
  MealSlot,
  QuickExpenseSuggestion,
  QuickIncomeSuggestion,
} from '../src/types/finance';

interface DbUserRow {
  id: string;
  email: string;
  password_hash: string;
  google_sub: string | null;
  avatar_url: string | null;
  full_name: string;
  currency: 'INR' | 'USD' | 'EUR' | 'GBP';
  number_format: 'en-IN' | 'en-US';
  date_format: 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
  theme: 'light' | 'dark' | 'system';
  opening_balance_paise: number;
  opening_balance_date: string;
  quick_expense_json: string | null;
  quick_income_json: string | null;
  income_sources_json: string | null;
  enable_payment_method: number;
  enable_deposit_method: number;
  payment_methods_json: string | null;
  created_at: string;
  updated_at: string;
}

function parsePaymentMethods(raw: string | null | undefined): string[] {
  if (!raw) return PAYMENT_METHODS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return PAYMENT_METHODS;
    const cleaned = parsed
      .filter((m) => typeof m === 'string' && m.trim().length > 0)
      .map((m) => String(m).trim().slice(0, 40));
    return cleaned.length > 0 ? cleaned : PAYMENT_METHODS;
  } catch {
    return PAYMENT_METHODS;
  }
}

function parseQuickExpenseSuggestions(raw: string | null | undefined): QuickExpenseSuggestion[] {
  if (!raw) return QUICK_EXPENSE_SUGGESTIONS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return QUICK_EXPENSE_SUGGESTIONS;
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.title === 'string' &&
          item.title.trim().length > 0 &&
          typeof item.categorySlug === 'string' &&
          item.categorySlug.trim().length > 0
      )
      .map((item) => ({
        title: String(item.title).trim().slice(0, 60),
        categorySlug: String(item.categorySlug).trim(),
        ...(item.mealSlot &&
        ['morning', 'noon', 'evening', 'night', 'mess'].includes(String(item.mealSlot))
          ? { mealSlot: String(item.mealSlot) as MealSlot }
          : {}),
      }));
  } catch {
    return QUICK_EXPENSE_SUGGESTIONS;
  }
}

function parseQuickIncomeSuggestions(raw: string | null | undefined): QuickIncomeSuggestion[] {
  if (!raw) return DEFAULT_QUICK_INCOME_SUGGESTIONS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_QUICK_INCOME_SUGGESTIONS;
    const cleaned = parsed
      .filter(
        (item) =>
          item &&
          typeof item.title === 'string' &&
          item.title.trim().length > 0
      )
      .map((item) => ({
        title: String(item.title).trim().slice(0, 60),
        source: typeof item.source === 'string' && item.source.trim() ? String(item.source).trim().slice(0, 40) : 'Other',
      }));
    return cleaned.length > 0 ? cleaned : DEFAULT_QUICK_INCOME_SUGGESTIONS;
  } catch {
    return DEFAULT_QUICK_INCOME_SUGGESTIONS;
  }
}

function parseIncomeSources(raw: string | null | undefined): string[] {
  if (!raw) return INCOME_SOURCES;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INCOME_SOURCES;
    const cleaned = parsed
      .filter((s) => typeof s === 'string' && s.trim().length > 0)
      .map((s) => String(s).trim().slice(0, 50));
    return cleaned.length > 0 ? cleaned : INCOME_SOURCES;
  } catch {
    return INCOME_SOURCES;
  }
}

function mapUserRow(row: DbUserRow) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url || null,
    currency: row.currency,
    numberFormat: row.number_format,
    dateFormat: row.date_format,
    theme: row.theme,
    openingBalancePaise: Number(row.opening_balance_paise),
    openingBalanceDate: row.opening_balance_date,
    quickExpenseSuggestions: parseQuickExpenseSuggestions(row.quick_expense_json),
    quickIncomeSuggestions: parseQuickIncomeSuggestions(row.quick_income_json),
    incomeSources: parseIncomeSources(row.income_sources_json),
    enablePaymentMethod: Boolean(row.enable_payment_method),
    enableDepositMethod: Boolean(row.enable_deposit_method),
    paymentMethods: parsePaymentMethods(row.payment_methods_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readDotEnvKey(key: string): string {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return '';
    const content = fs.readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      if (trimmed.startsWith(`${key}=`)) {
        return trimmed.slice(key.length + 1).trim();
      }
    }
  } catch {
    // Ignore read errors
  }
  return '';
}

function getConfiguredGoogleClientId(db: DatabaseSync): string {
  const fromEnv =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.VITE_GOOGLE_CLIENT_ID ||
    readDotEnvKey('GOOGLE_CLIENT_ID') ||
    readDotEnvKey('VITE_GOOGLE_CLIENT_ID') ||
    '';
  if (fromEnv.trim()) return fromEnv.trim();

  const row = db
    .prepare("SELECT value FROM app_config WHERE key = 'google_client_id'")
    .get() as { value: string } | undefined;
  return row?.value?.trim() || '';
}

function getConfiguredGoogleClientSecret(db: DatabaseSync): string {
  const fromEnv =
    process.env.GOOGLE_CLIENT_SECRET || readDotEnvKey('GOOGLE_CLIENT_SECRET') || '';
  if (fromEnv.trim()) return fromEnv.trim();

  const row = db
    .prepare("SELECT value FROM app_config WHERE key = 'google_client_secret'")
    .get() as { value: string } | undefined;
  return row?.value?.trim() || '';
}

function saveGoogleClientIdToConfigAndEnv(db: DatabaseSync, clientId: string): void {
  const trimmed = clientId.trim();
  const now = new Date().toISOString();
  db.prepare(
    `
    INSERT INTO app_config (key, value, updated_at)
    VALUES ('google_client_id', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `
  ).run(trimmed, now);

  process.env.GOOGLE_CLIENT_ID = trimmed;
  process.env.VITE_GOOGLE_CLIENT_ID = trimmed;

  // Also persist into .env so restarts preserve it automatically
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    let existing = '';
    if (fs.existsSync(envPath)) {
      existing = fs.readFileSync(envPath, 'utf-8');
    }
    const lines = existing
      .split('\n')
      .filter(
        (l) =>
          !l.startsWith('GOOGLE_CLIENT_ID=') &&
          !l.startsWith('VITE_GOOGLE_CLIENT_ID=')
      );
    lines.push(`GOOGLE_CLIENT_ID=${trimmed}`);
    lines.push(`VITE_GOOGLE_CLIENT_ID=${trimmed}`);
    fs.writeFileSync(envPath, lines.filter(Boolean).join('\n') + '\n', 'utf-8');
  } catch {
    // Ignore file write errors in read-only environments
  }
}

function getCategoriesForUser(db: DatabaseSync, userId: string) {
  const rows = db
    .prepare(
      `
      SELECT
        c.*,
        COUNT(t.id) AS tx_count,
        COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_paise ELSE 0 END), 0) AS total_spent_paise
      FROM categories c
      LEFT JOIN transactions t ON t.category_id = c.id AND t.user_id = c.user_id
      WHERE c.user_id = ?
      GROUP BY c.id
      ORDER BY c.is_archived ASC, c.is_default DESC, c.name ASC
    `
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    slug: String(r.slug),
    color: String(r.color),
    icon: String(r.icon),
    type: String(r.type) as 'expense' | 'income',
    monthlyBudgetPaise:
      r.monthly_budget_paise !== null && r.monthly_budget_paise !== undefined
        ? Number(r.monthly_budget_paise)
        : null,
    budgetBucket: (r.budget_bucket
      ? String(r.budget_bucket)
      : getCategoryBudgetBucket({ slug: String(r.slug), name: String(r.name) })) as BudgetBucket,
    isDefault: Boolean(r.is_default),
    isArchived: Boolean(r.is_archived),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    transactionCount: Number(r.tx_count || 0),
    totalSpentPaise: Number(r.total_spent_paise || 0),
  }));
}

function getTransactionsForUser(db: DatabaseSync, userId: string) {
  const rows = db
    .prepare(
      `
      SELECT
        t.*,
        c.name AS category_name,
        c.color AS category_color,
        c.icon AS category_icon
      FROM transactions t
      LEFT JOIN categories c ON c.id = t.category_id
      WHERE t.user_id = ?
      ORDER BY t.transaction_date DESC, t.created_at DESC
    `
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    type: String(r.type) as 'expense' | 'income',
    title: String(r.title),
    amountPaise: Number(r.amount_paise),
    transactionDate: String(r.transaction_date),
    categoryId: r.category_id ? String(r.category_id) : null,
    categoryName: r.category_name ? String(r.category_name) : undefined,
    categoryColor: r.category_color ? String(r.category_color) : undefined,
    categoryIcon: r.category_icon ? String(r.category_icon) : undefined,
    incomeSource: r.income_source ? String(r.income_source) : null,
    paymentMethod: r.payment_method ? String(r.payment_method) : null,
    mealSlot:
      r.meal_slot && ['morning', 'noon', 'evening', 'night', 'mess'].includes(String(r.meal_slot))
        ? (String(r.meal_slot) as 'morning' | 'noon' | 'evening' | 'night' | 'mess')
        : null,
    placeName: r.place_name ? String(r.place_name) : null,
    notes: r.notes ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

function getAssetsForUser(db: DatabaseSync, userId: string): Asset[] {
  const rows = db
    .prepare('SELECT * FROM assets WHERE user_id = ? ORDER BY value_paise DESC, created_at DESC')
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    category: String(r.category) as any,
    institutionOrPlatform: r.institution_or_platform ? String(r.institution_or_platform) : null,
    valuePaise: Number(r.value_paise || 0),
    isLiquid: Boolean(r.is_liquid),
    notes: r.notes ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

function getLiabilitiesForUser(db: DatabaseSync, userId: string): Liability[] {
  const rows = db
    .prepare(
      'SELECT * FROM liabilities WHERE user_id = ? ORDER BY current_balance_paise DESC, created_at DESC'
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    category: String(r.category) as any,
    lenderOrInstitution: r.lender_or_institution ? String(r.lender_or_institution) : null,
    currentBalancePaise: Number(r.current_balance_paise || 0),
    originalAmountPaise:
      r.original_amount_paise !== null && r.original_amount_paise !== undefined
        ? Number(r.original_amount_paise)
        : null,
    interestRatePercent:
      r.interest_rate_percent !== null && r.interest_rate_percent !== undefined
        ? Number(r.interest_rate_percent)
        : null,
    monthlyEmiPaise:
      r.monthly_emi_paise !== null && r.monthly_emi_paise !== undefined
        ? Number(r.monthly_emi_paise)
        : null,
    dueDateDay:
      r.due_date_day !== null && r.due_date_day !== undefined
        ? Number(r.due_date_day)
        : null,
    notes: r.notes ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 2_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function getUserById(db: DatabaseSync, id: string): DbUserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as
    | DbUserRow
    | undefined;
}

function resolveAuthenticatedUser(
  db: DatabaseSync,
  req: IncomingMessage
): { user: DbUserRow; token: string } | null {
  const authHeader = req.headers['authorization'];
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const session = db
        .prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?')
        .get(token) as { user_id: string; expires_at: string } | undefined;

      if (session && session.expires_at > new Date().toISOString()) {
        const user = getUserById(db, session.user_id);
        if (user) {
          return { user, token };
        }
      }
    }
  }
  return null;
}

export async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  customDb?: DatabaseSync
): Promise<boolean> {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;

  if (!pathname.startsWith('/api/')) {
    return false;
  }

  const db = customDb || getDb();
  const method = (req.method || 'GET').toUpperCase();

  try {
    // 1. GET /api/bootstrap
    if (pathname === '/api/bootstrap' && method === 'GET') {
      const googleClientId = getConfiguredGoogleClientId(db);
      const resolved = resolveAuthenticatedUser(db, req);

      if (!resolved) {
        sendJson(res, 200, {
          user: null,
          sessionToken: null,
          categories: [],
          transactions: [],
          assets: [],
          liabilities: [],
          googleClientId,
        });
        return true;
      }

      const { user, token } = resolved;
      const categories = getCategoriesForUser(db, user.id);
      const transactions = getTransactionsForUser(db, user.id);
      const assets = getAssetsForUser(db, user.id);
      const liabilities = getLiabilitiesForUser(db, user.id);

      sendJson(res, 200, {
        user: mapUserRow(user),
        sessionToken: token,
        categories,
        transactions,
        assets,
        liabilities,
        googleClientId,
      });
      return true;
    }

    // 2. POST /api/auth/google-config (Save Google OAuth Client ID to .env & DB)
    if (pathname === '/api/auth/google-config' && method === 'POST') {
      const body = await readJsonBody(req);
      const clientId = typeof body.clientId === 'string' ? body.clientId.trim() : '';
      if (!clientId || !clientId.endsWith('.apps.googleusercontent.com')) {
        sendJson(res, 400, {
          error:
            'Please provide a valid Google OAuth Client ID ending in .apps.googleusercontent.com',
        });
        return true;
      }
      saveGoogleClientIdToConfigAndEnv(db, clientId);
      sendJson(res, 200, { ok: true, googleClientId: clientId });
      return true;
    }

    // 2b. GET /api/auth/google/start (Server-side OAuth 2.0 Authorization Code Redirect)
    if (pathname === '/api/auth/google/start' && method === 'GET') {
      const clientId = getConfiguredGoogleClientId(db);
      if (!clientId) {
        sendJson(res, 400, { error: 'Google Client ID is not configured.' });
        return true;
      }
      const host = req.headers.host || 'localhost:5173';
      const protocol = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https';
      const redirectUri = `${protocol}://${host}/api/auth/google/callback`;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('prompt', 'select_account');

      res.statusCode = 302;
      res.setHeader('Location', authUrl.toString());
      res.end();
      return true;
    }

    // 2c. GET /api/auth/google/callback (Exchange OAuth 2.0 Code using Client ID & Secret)
    if (pathname === '/api/auth/google/callback' && method === 'GET') {
      const code = urlObj.searchParams.get('code');
      const clientId = getConfiguredGoogleClientId(db);
      const clientSecret = getConfiguredGoogleClientSecret(db);

      if (!code || !clientId || !clientSecret) {
        res.statusCode = 302;
        res.setHeader('Location', '/?auth_error=missing_oauth_code_or_secret');
        res.end();
        return true;
      }

      const host = req.headers.host || 'localhost:5173';
      const protocol = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https';
      const redirectUri = `${protocol}://${host}/api/auth/google/callback`;

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      });

      if (!tokenRes.ok) {
        res.statusCode = 302;
        res.setHeader('Location', '/?auth_error=google_token_exchange_failed');
        res.end();
        return true;
      }

      const tokenData = (await tokenRes.json()) as { access_token?: string; id_token?: string };
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });

      if (!userInfoRes.ok) {
        res.statusCode = 302;
        res.setHeader('Location', '/?auth_error=google_userinfo_failed');
        res.end();
        return true;
      }

      const info = (await userInfoRes.json()) as Record<string, string>;
      const googleSub = info.sub || '';
      const email = (info.email || '').toLowerCase();
      const fullName = info.name || email.split('@')[0] || 'Google User';
      const avatarUrl = info.picture || null;

      const now = new Date().toISOString();
      const yearStart = `${getTodayLocalISO().slice(0, 4)}-01-01`;

      let userRow = db
        .prepare('SELECT * FROM users WHERE google_sub = ? OR email = ?')
        .get(googleSub, email) as unknown as DbUserRow | undefined;

      if (!userRow) {
        const userId = randomUUID();
        db.prepare(
          `
          INSERT INTO users (
            id, email, password_hash, google_sub, avatar_url, full_name,
            currency, number_format, date_format, theme,
            opening_balance_paise, opening_balance_date, created_at, updated_at
          ) VALUES (?, ?, '', ?, ?, ?, 'INR', 'en-IN', 'DD MMM YYYY', 'light', 0, ?, ?, ?)
        `
        ).run(userId, email, googleSub, avatarUrl, fullName, yearStart, now, now);
        seedDefaultCategoriesForUser(db, userId);
        userRow = getUserById(db, userId)!;
      } else {
        db.prepare(
          `
          UPDATE users
          SET google_sub = ?, avatar_url = COALESCE(?, avatar_url), updated_at = ?
          WHERE id = ?
        `
        ).run(googleSub, avatarUrl, now, userRow.id);
        seedDefaultCategoriesForUser(db, userRow.id);
        userRow = getUserById(db, userRow.id)!;
      }

      const sessionToken = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
      ).run(sessionToken, userRow.id, expiresAt, now);

      res.statusCode = 302;
      res.setHeader('Location', `/?session_token=${sessionToken}`);
      res.end();
      return true;
    }

    // 3. POST /api/auth/google (Verify Google ID Token or OAuth Access Token)
    if (pathname === '/api/auth/google' && method === 'POST') {
      const body = await readJsonBody(req);
      const idToken = typeof body.credential === 'string' ? body.credential.trim() : '';
      const accessToken =
        typeof body.accessToken === 'string' ? body.accessToken.trim() : '';

      if (!idToken && !accessToken) {
        sendJson(res, 400, { error: 'Missing Google credential token.' });
        return true;
      }

      let googleSub = '';
      let email = '';
      let fullName = '';
      let avatarUrl: string | null = null;

      if (idToken) {
        const verifyRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
        );
        if (!verifyRes.ok) {
          sendJson(res, 401, { error: 'Invalid or expired Google ID token.' });
          return true;
        }
        const tokenInfo = (await verifyRes.json()) as Record<string, string>;
        const configuredClientId = getConfiguredGoogleClientId(db);
        if (configuredClientId && tokenInfo.aud !== configuredClientId) {
          sendJson(res, 401, {
            error: 'Google token audience does not match configured Client ID.',
          });
          return true;
        }
        googleSub = tokenInfo.sub || '';
        email = (tokenInfo.email || '').toLowerCase();
        fullName = tokenInfo.name || email.split('@')[0] || 'Google User';
        avatarUrl = tokenInfo.picture || null;
      } else {
        const userInfoRes = await fetch(
          'https://www.googleapis.com/oauth2/v3/userinfo',
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (!userInfoRes.ok) {
          sendJson(res, 401, { error: 'Invalid or expired Google access token.' });
          return true;
        }
        const info = (await userInfoRes.json()) as Record<string, string>;
        googleSub = info.sub || '';
        email = (info.email || '').toLowerCase();
        fullName = info.name || email.split('@')[0] || 'Google User';
        avatarUrl = info.picture || null;
      }

      if (!email || !googleSub) {
        sendJson(res, 400, {
          error: 'Google account did not return a verified email address.',
        });
        return true;
      }

      const now = new Date().toISOString();
      const yearStart = `${getTodayLocalISO().slice(0, 4)}-01-01`;

      let userRow = db
        .prepare('SELECT * FROM users WHERE google_sub = ? OR email = ?')
        .get(googleSub, email) as unknown as DbUserRow | undefined;

      if (!userRow) {
        const userId = randomUUID();
        db.prepare(
          `
          INSERT INTO users (
            id, email, password_hash, google_sub, avatar_url, full_name,
            currency, number_format, date_format, theme,
            opening_balance_paise, opening_balance_date, created_at, updated_at
          ) VALUES (?, ?, '', ?, ?, ?, 'INR', 'en-IN', 'DD MMM YYYY', 'light', 0, ?, ?, ?)
        `
        ).run(userId, email, googleSub, avatarUrl, fullName, yearStart, now, now);

        seedDefaultCategoriesForUser(db, userId);
        userRow = getUserById(db, userId)!;
      } else {
        db.prepare(
          `
          UPDATE users
          SET google_sub = ?, avatar_url = COALESCE(?, avatar_url), updated_at = ?
          WHERE id = ?
        `
        ).run(googleSub, avatarUrl, now, userRow.id);
        seedDefaultCategoriesForUser(db, userRow.id);
        userRow = getUserById(db, userRow.id)!;
      }

      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
      ).run(token, userRow.id, expiresAt, now);

      sendJson(res, 200, {
        user: mapUserRow(userRow),
        sessionToken: token,
        categories: getCategoriesForUser(db, userRow.id),
        transactions: getTransactionsForUser(db, userRow.id),
      });
      return true;
    }

    // 4. POST /api/auth/register
    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await readJsonBody(req);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return true;
      }
      if (!fullName || fullName.length > 80) {
        sendJson(res, 400, { error: 'Please enter your name (up to 80 characters).' });
        return true;
      }
      if (!password || password.length < 6) {
        sendJson(res, 400, { error: 'Password must be at least 6 characters long.' });
        return true;
      }

      const existing = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(email) as { id: string } | undefined;
      if (existing) {
        sendJson(res, 409, { error: 'An account with this email already exists.' });
        return true;
      }

      const userId = randomUUID();
      const now = new Date().toISOString();
      const yearStart = `${getTodayLocalISO().slice(0, 4)}-01-01`;
      const pwdHash = hashPassword(password);

      db.prepare(
        `
        INSERT INTO users (
          id, email, password_hash, full_name, currency, number_format, date_format, theme,
          opening_balance_paise, opening_balance_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'INR', 'en-IN', 'DD MMM YYYY', 'light', 0, ?, ?, ?)
      `
      ).run(userId, email, pwdHash, fullName, yearStart, now, now);

      seedDefaultCategoriesForUser(db, userId);

      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
      ).run(token, userId, expiresAt, now);

      const userRow = getUserById(db, userId)!;

      sendJson(res, 201, {
        user: mapUserRow(userRow),
        sessionToken: token,
        categories: getCategoriesForUser(db, userId),
        transactions: getTransactionsForUser(db, userId),
      });
      return true;
    }

    // 5. POST /api/auth/login
    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      const userRow = db
        .prepare('SELECT * FROM users WHERE email = ?')
        .get(email) as unknown as DbUserRow | undefined;

      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return true;
      }

      const now = new Date().toISOString();
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
      ).run(token, userRow.id, expiresAt, now);

      sendJson(res, 200, {
        user: mapUserRow(userRow),
        sessionToken: token,
        categories: getCategoriesForUser(db, userRow.id),
        transactions: getTransactionsForUser(db, userRow.id),
      });
      return true;
    }

    // 6. POST /api/auth/logout
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const authHeader = req.headers['authorization'];
      if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      }
      sendJson(res, 200, { ok: true });
      return true;
    }

    // All subsequent endpoints require a resolved authenticated user
    const resolved = resolveAuthenticatedUser(db, req);
    if (!resolved) {
      sendJson(res, 401, { error: 'Authentication required. Please sign in.' });
      return true;
    }
    const { user } = resolved;

    // 7. PUT /api/profile
    if (pathname === '/api/profile' && method === 'PUT') {
      const body = await readJsonBody(req);
      const fullName =
        typeof body.fullName === 'string' && body.fullName.trim()
          ? body.fullName.trim().slice(0, 80)
          : user.full_name;
      const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(String(body.currency))
        ? String(body.currency)
        : user.currency;
      const numberFormat = ['en-IN', 'en-US'].includes(String(body.numberFormat))
        ? String(body.numberFormat)
        : user.number_format;
      const dateFormat = ['DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'].includes(
        String(body.dateFormat)
      )
        ? String(body.dateFormat)
        : user.date_format;
      const theme = ['light', 'dark', 'system'].includes(String(body.theme))
        ? String(body.theme)
        : user.theme;

      let openingBalancePaise = user.opening_balance_paise;
      if (
        typeof body.openingBalancePaise === 'number' &&
        Number.isSafeInteger(body.openingBalancePaise)
      ) {
        openingBalancePaise = body.openingBalancePaise;
      }

      const openingBalanceDate = isValidISODate(body.openingBalanceDate)
        ? body.openingBalanceDate
        : user.opening_balance_date;

      let quickExpenseJson = user.quick_expense_json;
      if (Array.isArray(body.quickExpenseSuggestions)) {
        const sanitized = parseQuickExpenseSuggestions(
          JSON.stringify(body.quickExpenseSuggestions)
        );
        quickExpenseJson = JSON.stringify(sanitized);
      }

      let quickIncomeJson = user.quick_income_json;
      if (Array.isArray(body.quickIncomeSuggestions)) {
        const sanitized = parseQuickIncomeSuggestions(
          JSON.stringify(body.quickIncomeSuggestions)
        );
        quickIncomeJson = JSON.stringify(sanitized);
      }

      let incomeSourcesJson = user.income_sources_json;
      if (Array.isArray(body.incomeSources)) {
        const sanitized = parseIncomeSources(JSON.stringify(body.incomeSources));
        incomeSourcesJson = JSON.stringify(sanitized);
      }

      const enablePaymentMethod =
        typeof body.enablePaymentMethod === 'boolean'
          ? body.enablePaymentMethod
            ? 1
            : 0
          : Number(user.enable_payment_method || 0);

      const enableDepositMethod =
        typeof body.enableDepositMethod === 'boolean'
          ? body.enableDepositMethod
            ? 1
            : 0
          : Number(user.enable_deposit_method || 0);

      let paymentMethodsJson = user.payment_methods_json;
      if (Array.isArray(body.paymentMethods)) {
        const sanitized = parsePaymentMethods(JSON.stringify(body.paymentMethods));
        paymentMethodsJson = JSON.stringify(sanitized);
      }

      const now = new Date().toISOString();
      db.prepare(
        `
        UPDATE users
        SET full_name = ?, currency = ?, number_format = ?, date_format = ?, theme = ?,
            opening_balance_paise = ?, opening_balance_date = ?,
            quick_expense_json = ?, quick_income_json = ?, income_sources_json = ?,
            enable_payment_method = ?, enable_deposit_method = ?, payment_methods_json = ?,
            updated_at = ?
        WHERE id = ?
      `
      ).run(
        fullName,
        currency,
        numberFormat,
        dateFormat,
        theme,
        openingBalancePaise,
        openingBalanceDate,
        quickExpenseJson,
        quickIncomeJson,
        incomeSourcesJson,
        enablePaymentMethod,
        enableDepositMethod,
        paymentMethodsJson,
        now,
        user.id
      );

      const updatedUser = getUserById(db, user.id)!;

      sendJson(res, 200, { user: mapUserRow(updatedUser) });
      return true;
    }

    // 8. POST /api/data/reset
    if (pathname === '/api/data/reset' && method === 'POST') {
      const body = await readJsonBody(req);
      if (body.confirmText !== 'RESET') {
        sendJson(res, 400, {
          error: 'Please type RESET to confirm irreversible data deletion.',
        });
        return true;
      }

      const now = new Date().toISOString();
      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM transactions WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM categories WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM assets WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM liabilities WHERE user_id = ?').run(user.id);
        db.prepare(
          'UPDATE users SET opening_balance_paise = 0, updated_at = ? WHERE id = ?'
        ).run(now, user.id);
        seedDefaultCategoriesForUser(db, user.id);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const updatedUser = getUserById(db, user.id)!;

      sendJson(res, 200, {
        user: mapUserRow(updatedUser),
        categories: getCategoriesForUser(db, user.id),
        transactions: getTransactionsForUser(db, user.id),
        assets: [],
        liabilities: [],
      });
      return true;
    }

    // POST /api/transactions/import (Bulk CSV/Batch Import)
    if (pathname === '/api/transactions/import' && method === 'POST') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.transactions) ? body.transactions : [];
      const now = new Date().toISOString();

      const insertTx = db.prepare(`
        INSERT INTO transactions (
          id, user_id, type, title, amount_paise, transaction_date,
          category_id, income_source, payment_method, meal_slot, place_name, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      db.exec('BEGIN');
      try {
        for (const item of items) {
          const id = crypto.randomUUID();
          insertTx.run(
            id,
            user.id,
            item.type || 'expense',
            item.title || 'Untitled',
            item.amountPaise || 0,
            item.transactionDate,
            item.type === 'income' ? null : (item.categoryId || null),
            item.type === 'income' ? (item.incomeSource || item.title || null) : null,
            item.paymentMethod || null,
            item.mealSlot || null,
            item.placeName || item.place_name || null,
            item.notes || null,
            now,
            now
          );
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      sendJson(res, 200, {
        ok: true,
        count: items.length,
        transactions: getTransactionsForUser(db, user.id),
      });
      return true;
    }

    // POST /api/data/restore (Full Workspace Backup Restore)
    if (pathname === '/api/data/restore' && method === 'POST') {
      const body = await readJsonBody(req);
      const backup = (body.backup || {}) as Record<string, any>;
      const mode = body.mode === 'replace' ? 'replace' : 'merge';
      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        if (mode === 'replace') {
          db.prepare('DELETE FROM transactions WHERE user_id = ?').run(user.id);
          db.prepare('DELETE FROM assets WHERE user_id = ?').run(user.id);
          db.prepare('DELETE FROM liabilities WHERE user_id = ?').run(user.id);
        }

        const existingCats = getCategoriesForUser(db, user.id);
        const catIdMap = new Map<string, string>(); // oldId / slug / name -> canonical newId

        const registerCat = (c: { id: string; slug: string; name: string }) => {
          catIdMap.set(c.id, c.id);
          if (c.slug) catIdMap.set(c.slug.toLowerCase(), c.id);
          if (c.name) catIdMap.set(c.name.toLowerCase(), c.id);
        };

        existingCats.forEach(registerCat);

        const backupCatById = new Map<string, any>();
        if (Array.isArray(backup.categories)) {
          for (const cat of backup.categories) {
            if (cat && cat.id) backupCatById.set(cat.id, cat);
          }
        }

        if (Array.isArray(backup.categories)) {
          const insertCat = db.prepare(`
            INSERT INTO categories (
              id, user_id, name, slug, color, icon, type, monthly_budget_paise,
              budget_bucket, is_default, is_archived, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);

          const updateCat = db.prepare(`
            UPDATE categories
            SET monthly_budget_paise = ?, color = ?, icon = ?, is_archived = ?, updated_at = ?
            WHERE id = ? AND user_id = ?
          `);

          for (const cat of backup.categories) {
            if (!cat || !cat.name) continue;
            const lower = cat.name.trim().toLowerCase();
            const catSlug = (cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).toLowerCase();
            const budgetPaise =
              cat.monthlyBudgetPaise !== undefined
                ? cat.monthlyBudgetPaise
                : cat.monthly_budget_paise !== undefined
                ? cat.monthly_budget_paise
                : null;

            const match = existingCats.find(
              (c) => c.name.toLowerCase() === lower || (c.slug && c.slug.toLowerCase() === catSlug)
            );

            if (match) {
              if (cat.id) catIdMap.set(cat.id, match.id);
              catIdMap.set(catSlug, match.id);
              catIdMap.set(lower, match.id);

              const nextBudget = budgetPaise !== null || mode === 'replace' ? budgetPaise : match.monthlyBudgetPaise;
              const nextColor = cat.color || match.color;
              const nextIcon = cat.icon || match.icon;
              const nextArchived = cat.isArchived !== undefined ? (cat.isArchived ? 1 : 0) : match.isArchived ? 1 : 0;

              updateCat.run(nextBudget, nextColor, nextIcon, nextArchived, now, match.id, user.id);
              continue;
            }

            const id = crypto.randomUUID();
            insertCat.run(
              id,
              user.id,
              cat.name.trim(),
              catSlug,
              cat.color || '#2563EB',
              cat.icon || 'Folder',
              cat.type || 'expense',
              budgetPaise,
              'needs',
              0,
              cat.isArchived ? 1 : 0,
              now,
              now
            );

            existingCats.push({
              id,
              userId: user.id,
              name: cat.name.trim(),
              slug: catSlug,
              color: cat.color || '#2563EB',
              icon: cat.icon || 'Folder',
              type: cat.type || 'expense',
              monthlyBudgetPaise: budgetPaise,
              budgetBucket: 'needs',
              isDefault: false,
              isArchived: Boolean(cat.isArchived),
              transactionCount: 0,
              totalSpentPaise: 0,
              createdAt: now,
              updatedAt: now,
            });
            registerCat({ id, slug: catSlug, name: cat.name.trim() });
            if (cat.id) catIdMap.set(cat.id, id);
            catIdMap.set(catSlug, id);
            catIdMap.set(lower, id);
          }
        }

        if (Array.isArray(backup.transactions)) {
          const insertTx = db.prepare(`
            INSERT INTO transactions (
              id, user_id, type, title, amount_paise, transaction_date,
              category_id, income_source, payment_method, meal_slot, place_name, notes,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);

          for (const t of backup.transactions) {
            if (!t || (!t.transactionDate && !t.transaction_date)) continue;
            const oldCatId = t.categoryId || t.category_id;
            let mappedCatId: string | null = null;
            if (oldCatId) {
              mappedCatId = catIdMap.get(oldCatId) || catIdMap.get(String(oldCatId).toLowerCase()) || null;

              if (!mappedCatId) {
                const bCat = backupCatById.get(oldCatId);
                if (bCat) {
                  if (bCat.slug) mappedCatId = catIdMap.get(bCat.slug.toLowerCase()) || null;
                  if (!mappedCatId && bCat.name) mappedCatId = catIdMap.get(bCat.name.toLowerCase()) || null;
                }
              }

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

            const id = crypto.randomUUID();
            insertTx.run(
              id,
              user.id,
              t.type || 'expense',
              t.title || 'Untitled',
              t.amountPaise !== undefined ? t.amountPaise : t.amount_paise || 0,
              t.transactionDate || t.transaction_date,
              t.type === 'income' ? null : mappedCatId,
              t.type === 'income' ? (t.incomeSource || t.income_source || t.title || null) : null,
              t.paymentMethod || t.payment_method || null,
              t.mealSlot || t.meal_slot || null,
              t.placeName || t.place_name || null,
              t.notes || null,
              now,
              now
            );
          }
        }

        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      sendJson(res, 200, {
        ok: true,
        user: mapUserRow(getUserById(db, user.id)!),
        categories: getCategoriesForUser(db, user.id),
        transactions: getTransactionsForUser(db, user.id),
      });
      return true;
    }

    // 9. POST /api/transactions (Create Expense or Income)
    if (pathname === '/api/transactions' && method === 'POST') {
      const body = await readJsonBody(req);
      const type = body.type === 'income' ? 'income' : 'expense';
      const now = new Date().toISOString(); // Trusted server timestamp

      if (type === 'expense') {
        const userCats = db
          .prepare('SELECT id FROM categories WHERE user_id = ? AND is_archived = 0')
          .all(user.id) as Array<{ id: string }>;
        const validCatSet = new Set(userCats.map((c) => c.id));

        const validation = validateExpensePayload(body, validCatSet);
        if (!validation.valid) {
          sendJson(res, 400, {
            error: Object.values(validation.errors)[0],
            errors: validation.errors,
          });
          return true;
        }

        const title = String(body.title).trim();
        const amountPaise = Number(body.amountPaise);
        const transactionDate = String(body.transactionDate);
        const categoryId = String(body.categoryId);
        const rawPaymentMethod = body.paymentMethod ? String(body.paymentMethod).trim() : null;
        if (Boolean(user.enable_payment_method) && !rawPaymentMethod) {
          sendJson(res, 400, {
            error: 'Please select a payment method.',
            errors: { paymentMethod: 'Please select a payment method.' },
          });
          return true;
        }
        const paymentMethod = Boolean(user.enable_payment_method) ? rawPaymentMethod : null;
        const mealSlot =
          body.mealSlot &&
          ['morning', 'noon', 'evening', 'night', 'mess'].includes(String(body.mealSlot))
            ? String(body.mealSlot)
            : null;
        const notes = body.notes ? String(body.notes).trim() : null;

        if (!body.allowDuplicate) {
          const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
          const duplicate = db
            .prepare(
              `
              SELECT id FROM transactions
              WHERE user_id = ? AND type = 'expense'
                AND lower(title) = lower(?)
                AND amount_paise = ?
                AND category_id = ?
                AND transaction_date = ?
                AND created_at >= ?
              LIMIT 1
            `
            )
            .get(user.id, title, amountPaise, categoryId, transactionDate, tenMinsAgo) as
            | { id: string }
            | undefined;

          if (duplicate) {
            sendJson(res, 409, {
              code: 'DUPLICATE_WARNING',
              error:
                'An identical expense with the same title, amount, category, and date was just recorded. Save anyway?',
            });
            return true;
          }
        }

        const placeName =
          body.placeName && typeof body.placeName === 'string' && body.placeName.trim()
            ? body.placeName.trim()
            : null;

        const id = randomUUID();
        db.prepare(
          `
          INSERT INTO transactions (
            id, user_id, type, title, amount_paise, transaction_date,
            category_id, income_source, payment_method, meal_slot, place_name, notes, created_at, updated_at
          ) VALUES (?, ?, 'expense', ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
        `
        ).run(
          id,
          user.id,
          title,
          amountPaise,
          transactionDate,
          categoryId,
          paymentMethod,
          mealSlot,
          placeName,
          notes,
          now,
          now
        );

        const transactions = getTransactionsForUser(db, user.id);
        const categories = getCategoriesForUser(db, user.id);
        const created = transactions.find((t) => t.id === id);
        sendJson(res, 201, { transaction: created, transactions, categories });
        return true;
      } else {
        const validation = validateIncomePayload(body);
        if (!validation.valid) {
          sendJson(res, 400, {
            error: Object.values(validation.errors)[0],
            errors: validation.errors,
          });
          return true;
        }

        const incomeSource = String(body.incomeSource).trim();
        const title =
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim()
            : incomeSource;
        const amountPaise = Number(body.amountPaise);
        const transactionDate = String(body.transactionDate);
        const rawPaymentMethod = body.paymentMethod ? String(body.paymentMethod).trim() : null;
        if (Boolean(user.enable_deposit_method) && !rawPaymentMethod) {
          sendJson(res, 400, {
            error: 'Please select a deposit method.',
            errors: { paymentMethod: 'Please select a deposit method.' },
          });
          return true;
        }
        const paymentMethod = Boolean(user.enable_deposit_method) ? rawPaymentMethod : null;
        const notes = body.notes ? String(body.notes).trim() : null;

        const id = randomUUID();
        db.prepare(
          `
          INSERT INTO transactions (
            id, user_id, type, title, amount_paise, transaction_date,
            category_id, income_source, payment_method, notes, created_at, updated_at
          ) VALUES (?, ?, 'income', ?, ?, ?, NULL, ?, ?, ?, ?, ?)
        `
        ).run(
          id,
          user.id,
          title,
          amountPaise,
          transactionDate,
          incomeSource,
          paymentMethod,
          notes,
          now,
          now
        );

        const transactions = getTransactionsForUser(db, user.id);
        const created = transactions.find((t) => t.id === id);
        sendJson(res, 201, { transaction: created, transactions });
        return true;
      }
    }

    // 10. PUT /api/transactions/:id & DELETE /api/transactions/:id
    if (pathname.startsWith('/api/transactions/')) {
      const txId = pathname.slice('/api/transactions/'.length).trim();
      const existing = db
        .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
        .get(txId, user.id) as Record<string, unknown> | undefined;

      if (!existing) {
        sendJson(res, 404, { error: 'Transaction not found.' });
        return true;
      }

      if (method === 'DELETE') {
        db.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(txId, user.id);
        sendJson(res, 200, {
          ok: true,
          transactions: getTransactionsForUser(db, user.id),
          categories: getCategoriesForUser(db, user.id),
        });
        return true;
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const type = (body.type || existing.type) === 'income' ? 'income' : 'expense';
        const now = new Date().toISOString();

        if (type === 'expense') {
          const userCats = db
            .prepare('SELECT id FROM categories WHERE user_id = ?')
            .all(user.id) as Array<{ id: string }>;
          const validCatSet = new Set(userCats.map((c) => c.id));

          const payloadToValidate = {
            categoryId: body.categoryId ?? existing.category_id,
            title: body.title ?? existing.title,
            amountPaise: body.amountPaise ?? existing.amount_paise,
            transactionDate: body.transactionDate ?? existing.transaction_date,
            paymentMethod:
              body.paymentMethod !== undefined
                ? body.paymentMethod
                : existing.payment_method,
            notes: body.notes !== undefined ? body.notes : existing.notes,
          };

          const validation = validateExpensePayload(payloadToValidate, validCatSet);
          if (!validation.valid) {
            sendJson(res, 400, {
              error: Object.values(validation.errors)[0],
              errors: validation.errors,
            });
            return true;
          }

          const mealSlot =
            body.mealSlot !== undefined
              ? body.mealSlot &&
                ['morning', 'noon', 'evening', 'night', 'mess'].includes(String(body.mealSlot))
                ? String(body.mealSlot)
                : null
              : existing.meal_slot
                ? String(existing.meal_slot)
                : null;

          const placeName =
            body.placeName !== undefined
              ? (body.placeName && typeof body.placeName === 'string' && body.placeName.trim()
                  ? body.placeName.trim()
                  : null)
              : (existing.place_name ? String(existing.place_name) : null);

          db.prepare(
            `
            UPDATE transactions
            SET type = 'expense',
                title = ?,
                amount_paise = ?,
                transaction_date = ?,
                category_id = ?,
                income_source = NULL,
                payment_method = ?,
                meal_slot = ?,
                place_name = ?,
                notes = ?,
                updated_at = ?
            WHERE id = ? AND user_id = ?
          `
          ).run(
            String(payloadToValidate.title).trim(),
            Number(payloadToValidate.amountPaise),
            String(payloadToValidate.transactionDate),
            String(payloadToValidate.categoryId),
            payloadToValidate.paymentMethod
              ? String(payloadToValidate.paymentMethod).trim()
              : null,
            mealSlot,
            placeName,
            payloadToValidate.notes ? String(payloadToValidate.notes).trim() : null,
            now,
            txId,
            user.id
          );
        } else {
          const payloadToValidate = {
            incomeSource: body.incomeSource ?? existing.income_source,
            title: body.title ?? existing.title,
            amountPaise: body.amountPaise ?? existing.amount_paise,
            transactionDate: body.transactionDate ?? existing.transaction_date,
            paymentMethod:
              body.paymentMethod !== undefined
                ? body.paymentMethod
                : existing.payment_method,
            notes: body.notes !== undefined ? body.notes : existing.notes,
          };

          const validation = validateIncomePayload(payloadToValidate);
          if (!validation.valid) {
            sendJson(res, 400, {
              error: Object.values(validation.errors)[0],
              errors: validation.errors,
            });
            return true;
          }

          const incomeSource = String(payloadToValidate.incomeSource).trim();
          const title =
            typeof payloadToValidate.title === 'string' && payloadToValidate.title.trim()
              ? payloadToValidate.title.trim()
              : incomeSource;

          db.prepare(
            `
            UPDATE transactions
            SET type = 'income',
                title = ?,
                amount_paise = ?,
                transaction_date = ?,
                category_id = NULL,
                income_source = ?,
                payment_method = ?,
                notes = ?,
                updated_at = ?
            WHERE id = ? AND user_id = ?
          `
          ).run(
            title,
            Number(payloadToValidate.amountPaise),
            String(payloadToValidate.transactionDate),
            incomeSource,
            payloadToValidate.paymentMethod
              ? String(payloadToValidate.paymentMethod).trim()
              : null,
            payloadToValidate.notes ? String(payloadToValidate.notes).trim() : null,
            now,
            txId,
            user.id
          );
        }

        const transactions = getTransactionsForUser(db, user.id);
        const categories = getCategoriesForUser(db, user.id);
        const updated = transactions.find((t) => t.id === txId);
        sendJson(res, 200, { transaction: updated, transactions, categories });
        return true;
      }
    }

    // 11. POST /api/categories
    if (pathname === '/api/categories' && method === 'POST') {
      const body = await readJsonBody(req);
      const validation = validateCategoryPayload(body);
      if (!validation.valid) {
        sendJson(res, 400, {
          error: Object.values(validation.errors)[0],
          errors: validation.errors,
        });
        return true;
      }

      const name = String(body.name).trim();
      const baseSlug = slugifyCategoryName(name);
      const color = String(body.color).trim();
      const icon = String(body.icon).trim();
      const monthlyBudgetPaise =
        body.monthlyBudgetPaise !== undefined && body.monthlyBudgetPaise !== null
          ? Number(body.monthlyBudgetPaise)
          : null;

      const duplicateName = db
        .prepare(
          'SELECT id FROM categories WHERE user_id = ? AND lower(name) = lower(?) AND type = ?'
        )
        .get(user.id, name, 'expense') as { id: string } | undefined;

      if (duplicateName) {
        sendJson(res, 409, { error: 'A category with this name already exists.' });
        return true;
      }

      let slug = baseSlug;
      let counter = 2;
      while (
        db
          .prepare('SELECT id FROM categories WHERE user_id = ? AND slug = ?')
          .get(user.id, slug)
      ) {
        slug = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const id = randomUUID();
      const now = new Date().toISOString();
      const budgetBucket =
        typeof body.budgetBucket === 'string' && ['needs', 'wants', 'savings'].includes(body.budgetBucket)
          ? body.budgetBucket
          : getCategoryBudgetBucket({ name, slug });

      db.prepare(
        `
        INSERT INTO categories (
          id, user_id, name, slug, color, icon, type, monthly_budget_paise, budget_bucket, is_default, is_archived, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'expense', ?, ?, 0, 0, ?, ?)
      `
      ).run(id, user.id, name, slug, color, icon, monthlyBudgetPaise, budgetBucket, now, now);

      const categories = getCategoriesForUser(db, user.id);
      const created = categories.find((c) => c.id === id);
      sendJson(res, 201, { category: created, categories });
      return true;
    }

    // 12. PUT /api/categories/:id & POST /api/categories/:id/delete
    if (pathname.startsWith('/api/categories/')) {
      const remainder = pathname.slice('/api/categories/'.length);
      const isDeleteAction = remainder.endsWith('/delete');
      const catId = isDeleteAction
        ? remainder.slice(0, -'/delete'.length).trim()
        : remainder.trim();

      const existing = db
        .prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?')
        .get(catId, user.id) as Record<string, unknown> | undefined;

      if (!existing) {
        sendJson(res, 404, { error: 'Category not found.' });
        return true;
      }

      if (isDeleteAction && method === 'POST') {
        const body = await readJsonBody(req);
        const reassignToCategoryId =
          typeof body.reassignToCategoryId === 'string'
            ? body.reassignToCategoryId.trim()
            : '';
        const archiveInstead = Boolean(body.archiveInstead);

        const countRow = db
          .prepare(
            'SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ? AND category_id = ?'
          )
          .get(user.id, catId) as { cnt: number };
        const txCount = Number(countRow.cnt || 0);

        if (txCount > 0 && !reassignToCategoryId && !archiveInstead) {
          sendJson(res, 409, {
            code: 'CATEGORY_IN_USE',
            transactionCount: txCount,
            error: `This category is used by ${txCount} transaction(s). Please choose a category to reassign them to, or archive this category instead.`,
          });
          return true;
        }

        const now = new Date().toISOString();

        if (archiveInstead) {
          db.prepare(
            'UPDATE categories SET is_archived = 1, updated_at = ? WHERE id = ? AND user_id = ?'
          ).run(now, catId, user.id);

          sendJson(res, 200, {
            ok: true,
            action: 'archived',
            categories: getCategoriesForUser(db, user.id),
            transactions: getTransactionsForUser(db, user.id),
          });
          return true;
        }

        db.exec('BEGIN');
        try {
          if (txCount > 0 && reassignToCategoryId) {
            if (reassignToCategoryId === catId) {
              db.exec('ROLLBACK');
              sendJson(res, 400, {
                error: 'Cannot reassign transactions to the same category being deleted.',
              });
              return true;
            }
            const targetCat = db
              .prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
              .get(reassignToCategoryId, user.id) as { id: string } | undefined;

            if (!targetCat) {
              db.exec('ROLLBACK');
              sendJson(res, 400, { error: 'Target reassignment category not found.' });
              return true;
            }

            db.prepare(
              'UPDATE transactions SET category_id = ?, updated_at = ? WHERE user_id = ? AND category_id = ?'
            ).run(reassignToCategoryId, now, user.id, catId);
          }

          db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(catId, user.id);
          db.exec('COMMIT');
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }

        sendJson(res, 200, {
          ok: true,
          action: 'deleted',
          categories: getCategoriesForUser(db, user.id),
          transactions: getTransactionsForUser(db, user.id),
        });
        return true;
      }

      if (!isDeleteAction && method === 'PUT') {
        const body = await readJsonBody(req);
        const payloadToValidate = {
          name: body.name ?? existing.name,
          color: body.color ?? existing.color,
          icon: body.icon ?? existing.icon,
          monthlyBudgetPaise:
            body.monthlyBudgetPaise !== undefined
              ? body.monthlyBudgetPaise
              : existing.monthly_budget_paise,
        };

        const validation = validateCategoryPayload(payloadToValidate);
        if (!validation.valid) {
          sendJson(res, 400, {
            error: Object.values(validation.errors)[0],
            errors: validation.errors,
          });
          return true;
        }

        const name = String(payloadToValidate.name).trim();
        const duplicateName = db
          .prepare(
            'SELECT id FROM categories WHERE user_id = ? AND lower(name) = lower(?) AND id != ?'
          )
          .get(user.id, name, catId) as { id: string } | undefined;

        if (duplicateName) {
          sendJson(res, 409, { error: 'Another category with this name already exists.' });
          return true;
        }

        const isArchived =
          body.isArchived !== undefined
            ? body.isArchived
              ? 1
              : 0
            : Number(existing.is_archived);

        const budgetBucket =
          typeof body.budgetBucket === 'string' && ['needs', 'wants', 'savings'].includes(body.budgetBucket)
            ? body.budgetBucket
            : String(existing.budget_bucket || 'needs');

        const now = new Date().toISOString();
        db.prepare(
          `
          UPDATE categories
          SET name = ?, color = ?, icon = ?, monthly_budget_paise = ?, budget_bucket = ?, is_archived = ?, updated_at = ?
          WHERE id = ? AND user_id = ?
        `
        ).run(
          name,
          String(payloadToValidate.color).trim(),
          String(payloadToValidate.icon).trim(),
          payloadToValidate.monthlyBudgetPaise !== null &&
            payloadToValidate.monthlyBudgetPaise !== undefined
            ? Number(payloadToValidate.monthlyBudgetPaise)
            : null,
          budgetBucket,
          isArchived,
          now,
          catId,
          user.id
        );

        sendJson(res, 200, {
          categories: getCategoriesForUser(db, user.id),
          transactions: getTransactionsForUser(db, user.id),
        });
        return true;
      }
    }

    // 16. POST /api/assets
    if (pathname === '/api/assets' && method === 'POST') {
      const resolved = resolveAuthenticatedUser(db, req);
      if (!resolved) {
        sendJson(res, 401, { error: 'Authentication required' });
        return true;
      }
      const { user } = resolved;
      const body = await readJsonBody(req);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const category = typeof body.category === 'string' ? body.category.trim() : 'other';
      const institutionOrPlatform = typeof body.institutionOrPlatform === 'string' ? body.institutionOrPlatform.trim() : null;
      const valuePaise = Number(body.valuePaise);
      const isLiquid = body.isLiquid === undefined ? 1 : body.isLiquid ? 1 : 0;
      const notes = typeof body.notes === 'string' ? body.notes.trim() : null;

      if (!name || name.length > 120) {
        sendJson(res, 400, { error: 'Asset name is required (max 120 characters)' });
        return true;
      }
      if (isNaN(valuePaise) || valuePaise < 0) {
        sendJson(res, 400, { error: 'Valid non-negative value is required' });
        return true;
      }

      const id = randomUUID();
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO assets (id, user_id, name, category, institution_or_platform, value_paise, is_liquid, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, user.id, name, category, institutionOrPlatform, valuePaise, isLiquid, notes, now, now);

      const created = db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as Record<string, unknown>;
      sendJson(res, 201, {
        asset: {
          id: String(created.id),
          userId: String(created.user_id),
          name: String(created.name),
          category: String(created.category) as any,
          institutionOrPlatform: created.institution_or_platform ? String(created.institution_or_platform) : null,
          valuePaise: Number(created.value_paise || 0),
          isLiquid: Boolean(created.is_liquid),
          notes: created.notes ? String(created.notes) : null,
          createdAt: String(created.created_at),
          updatedAt: String(created.updated_at),
        },
      });
      return true;
    }

    // 17. PUT /api/assets/:id & DELETE /api/assets/:id
    if (pathname.startsWith('/api/assets/') && pathname.split('/').length === 4) {
      const resolved = resolveAuthenticatedUser(db, req);
      if (!resolved) {
        sendJson(res, 401, { error: 'Authentication required' });
        return true;
      }
      const { user } = resolved;
      const assetId = pathname.split('/')[3];

      const existing = db.prepare('SELECT * FROM assets WHERE id = ? AND user_id = ?').get(assetId, user.id) as Record<string, unknown> | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Asset not found' });
        return true;
      }

      if (method === 'DELETE') {
        db.prepare('DELETE FROM assets WHERE id = ? AND user_id = ?').run(assetId, user.id);
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : String(existing.name);
        const category = typeof body.category === 'string' ? body.category.trim() : String(existing.category);
        const institutionOrPlatform: string | null =
          body.institutionOrPlatform !== undefined
            ? typeof body.institutionOrPlatform === 'string'
              ? body.institutionOrPlatform.trim()
              : null
            : existing.institution_or_platform
            ? String(existing.institution_or_platform)
            : null;
        const valuePaise =
          body.valuePaise !== undefined ? Number(body.valuePaise) : Number(existing.value_paise);
        const isLiquid =
          body.isLiquid !== undefined ? (body.isLiquid ? 1 : 0) : Number(existing.is_liquid);
        const notes: string | null =
          body.notes !== undefined
            ? typeof body.notes === 'string'
              ? body.notes.trim()
              : null
            : existing.notes
            ? String(existing.notes)
            : null;
        const now = new Date().toISOString();

        db.prepare(`
          UPDATE assets
          SET name = ?, category = ?, institution_or_platform = ?, value_paise = ?, is_liquid = ?, notes = ?, updated_at = ?
          WHERE id = ? AND user_id = ?
        `).run(name, category, institutionOrPlatform, valuePaise, isLiquid, notes, now, assetId, user.id);

        const updated = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId) as Record<string, unknown>;
        sendJson(res, 200, {
          asset: {
            id: String(updated.id),
            userId: String(updated.user_id),
            name: String(updated.name),
            category: String(updated.category) as any,
            institutionOrPlatform: updated.institution_or_platform ? String(updated.institution_or_platform) : null,
            valuePaise: Number(updated.value_paise || 0),
            isLiquid: Boolean(updated.is_liquid),
            notes: updated.notes ? String(updated.notes) : null,
            createdAt: String(updated.created_at),
            updatedAt: String(updated.updated_at),
          },
        });
        return true;
      }
    }

    // 18. POST /api/liabilities
    if (pathname === '/api/liabilities' && method === 'POST') {
      const resolved = resolveAuthenticatedUser(db, req);
      if (!resolved) {
        sendJson(res, 401, { error: 'Authentication required' });
        return true;
      }
      const { user } = resolved;
      const body = await readJsonBody(req);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const category = typeof body.category === 'string' ? body.category.trim() : 'other';
      const lenderOrInstitution = typeof body.lenderOrInstitution === 'string' ? body.lenderOrInstitution.trim() : null;
      const currentBalancePaise = Number(body.currentBalancePaise);
      const originalAmountPaise = body.originalAmountPaise !== undefined && body.originalAmountPaise !== null ? Number(body.originalAmountPaise) : null;
      const interestRatePercent = body.interestRatePercent !== undefined && body.interestRatePercent !== null ? Number(body.interestRatePercent) : null;
      const monthlyEmiPaise = body.monthlyEmiPaise !== undefined && body.monthlyEmiPaise !== null ? Number(body.monthlyEmiPaise) : null;
      const dueDateDay = body.dueDateDay !== undefined && body.dueDateDay !== null ? Number(body.dueDateDay) : null;
      const notes = typeof body.notes === 'string' ? body.notes.trim() : null;

      if (!name || name.length > 120) {
        sendJson(res, 400, { error: 'Liability name is required (max 120 characters)' });
        return true;
      }
      if (isNaN(currentBalancePaise) || currentBalancePaise < 0) {
        sendJson(res, 400, { error: 'Valid non-negative balance is required' });
        return true;
      }

      const id = randomUUID();
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO liabilities (id, user_id, name, category, lender_or_institution, current_balance_paise, original_amount_paise, interest_rate_percent, monthly_emi_paise, due_date_day, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, user.id, name, category, lenderOrInstitution, currentBalancePaise, originalAmountPaise, interestRatePercent, monthlyEmiPaise, dueDateDay, notes, now, now);

      const created = db.prepare('SELECT * FROM liabilities WHERE id = ?').get(id) as Record<string, unknown>;
      sendJson(res, 201, {
        liability: {
          id: String(created.id),
          userId: String(created.user_id),
          name: String(created.name),
          category: String(created.category) as any,
          lenderOrInstitution: created.lender_or_institution ? String(created.lender_or_institution) : null,
          currentBalancePaise: Number(created.current_balance_paise || 0),
          originalAmountPaise: created.original_amount_paise !== null && created.original_amount_paise !== undefined ? Number(created.original_amount_paise) : null,
          interestRatePercent: created.interest_rate_percent !== null && created.interest_rate_percent !== undefined ? Number(created.interest_rate_percent) : null,
          monthlyEmiPaise: created.monthly_emi_paise !== null && created.monthly_emi_paise !== undefined ? Number(created.monthly_emi_paise) : null,
          dueDateDay: created.due_date_day !== null && created.due_date_day !== undefined ? Number(created.due_date_day) : null,
          notes: created.notes ? String(created.notes) : null,
          createdAt: String(created.created_at),
          updatedAt: String(created.updated_at),
        },
      });
      return true;
    }

    // 19. PUT /api/liabilities/:id & DELETE /api/liabilities/:id
    if (pathname.startsWith('/api/liabilities/') && pathname.split('/').length === 4) {
      const resolved = resolveAuthenticatedUser(db, req);
      if (!resolved) {
        sendJson(res, 401, { error: 'Authentication required' });
        return true;
      }
      const { user } = resolved;
      const liabilityId = pathname.split('/')[3];

      const existing = db.prepare('SELECT * FROM liabilities WHERE id = ? AND user_id = ?').get(liabilityId, user.id) as Record<string, unknown> | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Liability not found' });
        return true;
      }

      if (method === 'DELETE') {
        db.prepare('DELETE FROM liabilities WHERE id = ? AND user_id = ?').run(liabilityId, user.id);
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : String(existing.name);
        const category = typeof body.category === 'string' ? body.category.trim() : String(existing.category);
        const lenderOrInstitution: string | null =
          body.lenderOrInstitution !== undefined
            ? typeof body.lenderOrInstitution === 'string'
              ? body.lenderOrInstitution.trim()
              : null
            : existing.lender_or_institution
            ? String(existing.lender_or_institution)
            : null;
        const currentBalancePaise =
          body.currentBalancePaise !== undefined
            ? Number(body.currentBalancePaise)
            : Number(existing.current_balance_paise);
        const originalAmountPaise: number | null =
          body.originalAmountPaise !== undefined
            ? body.originalAmountPaise !== null
              ? Number(body.originalAmountPaise)
              : null
            : existing.original_amount_paise !== null && existing.original_amount_paise !== undefined
            ? Number(existing.original_amount_paise)
            : null;
        const interestRatePercent: number | null =
          body.interestRatePercent !== undefined
            ? body.interestRatePercent !== null
              ? Number(body.interestRatePercent)
              : null
            : existing.interest_rate_percent !== null && existing.interest_rate_percent !== undefined
            ? Number(existing.interest_rate_percent)
            : null;
        const monthlyEmiPaise: number | null =
          body.monthlyEmiPaise !== undefined
            ? body.monthlyEmiPaise !== null
              ? Number(body.monthlyEmiPaise)
              : null
            : existing.monthly_emi_paise !== null && existing.monthly_emi_paise !== undefined
            ? Number(existing.monthly_emi_paise)
            : null;
        const dueDateDay: number | null =
          body.dueDateDay !== undefined
            ? body.dueDateDay !== null
              ? Number(body.dueDateDay)
              : null
            : existing.due_date_day !== null && existing.due_date_day !== undefined
            ? Number(existing.due_date_day)
            : null;
        const notes: string | null =
          body.notes !== undefined
            ? typeof body.notes === 'string'
              ? body.notes.trim()
              : null
            : existing.notes
            ? String(existing.notes)
            : null;
        const now = new Date().toISOString();

        db.prepare(`
          UPDATE liabilities
          SET name = ?, category = ?, lender_or_institution = ?, current_balance_paise = ?, original_amount_paise = ?, interest_rate_percent = ?, monthly_emi_paise = ?, due_date_day = ?, notes = ?, updated_at = ?
          WHERE id = ? AND user_id = ?
        `).run(name, category, lenderOrInstitution, currentBalancePaise, originalAmountPaise, interestRatePercent, monthlyEmiPaise, dueDateDay, notes, now, liabilityId, user.id);

        const updated = db.prepare('SELECT * FROM liabilities WHERE id = ?').get(liabilityId) as Record<string, unknown>;
        sendJson(res, 200, {
          liability: {
            id: String(updated.id),
            userId: String(updated.user_id),
            name: String(updated.name),
            category: String(updated.category) as any,
            lenderOrInstitution: updated.lender_or_institution ? String(updated.lender_or_institution) : null,
            currentBalancePaise: Number(updated.current_balance_paise || 0),
            originalAmountPaise: updated.original_amount_paise !== null && updated.original_amount_paise !== undefined ? Number(updated.original_amount_paise) : null,
            interestRatePercent: updated.interest_rate_percent !== null && updated.interest_rate_percent !== undefined ? Number(updated.interest_rate_percent) : null,
            monthlyEmiPaise: updated.monthly_emi_paise !== null && updated.monthly_emi_paise !== undefined ? Number(updated.monthly_emi_paise) : null,
            dueDateDay: updated.due_date_day !== null && updated.due_date_day !== undefined ? Number(updated.due_date_day) : null,
            notes: updated.notes ? String(updated.notes) : null,
            createdAt: String(updated.created_at),
            updatedAt: String(updated.updated_at),
          },
        });
        return true;
      }
    }

    sendJson(res, 404, { error: `API endpoint not found: ${method} ${pathname}` });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    sendJson(res, 500, { error: message });
    return true;
  }
}

export function cashflowApiPlugin(): Plugin {
  return {
    name: 'cashflow-sqlite-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handleApiRequest(req, res);
        if (!handled) {
          next();
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handleApiRequest(req, res);
        if (!handled) {
          next();
        }
      });
    },
  };
}
