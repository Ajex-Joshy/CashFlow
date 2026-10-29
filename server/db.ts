import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { createRequire } from 'node:module';
import { randomUUID, scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_EXPENSE_CATEGORIES } from '../src/lib/constants';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (location: string) => DatabaseSyncType;
};
type DatabaseSync = DatabaseSyncType;

let dbInstance: DatabaseSync | null = null;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derivedBuf = scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

export function getDb(customPath?: string): DatabaseSync {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  const dbPath =
    customPath ||
    process.env.SQLITE_DB_PATH ||
    path.resolve(process.cwd(), 'data', 'cashflow.db');

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initializeSchema(db);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL DEFAULT '',
      google_sub TEXT UNIQUE,
      avatar_url TEXT,
      full_name TEXT NOT NULL DEFAULT 'Personal Workspace',
      currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
      number_format TEXT NOT NULL DEFAULT 'en-IN' CHECK (number_format IN ('en-IN', 'en-US')),
      date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY' CHECK (date_format IN ('DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD')),
      theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
      opening_balance_paise INTEGER NOT NULL DEFAULT 0,
      opening_balance_date TEXT NOT NULL DEFAULT '2026-01-01',
      quick_expense_json TEXT DEFAULT NULL,
      quick_income_json TEXT DEFAULT NULL,
      income_sources_json TEXT DEFAULT NULL,
      enable_payment_method INTEGER NOT NULL DEFAULT 0,
      enable_deposit_method INTEGER NOT NULL DEFAULT 0,
      payment_methods_json TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
      slug TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#059669',
      icon TEXT NOT NULL DEFAULT 'Utensils',
      type TEXT NOT NULL DEFAULT 'expense' CHECK (type IN ('expense', 'income')),
      monthly_budget_paise INTEGER DEFAULT NULL CHECK (monthly_budget_paise IS NULL OR monthly_budget_paise >= 0),
      budget_bucket TEXT DEFAULT 'needs' CHECK (budget_bucket IN ('needs', 'wants', 'savings')),
      is_default INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, slug, type)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
      title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0 AND amount_paise <= 99999999999),
      transaction_date TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
      income_source TEXT,
      payment_method TEXT,
      meal_slot TEXT CHECK (meal_slot IS NULL OR meal_slot IN ('morning', 'noon', 'evening', 'night', 'mess')),
      place_name TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (
        (type = 'expense' AND category_id IS NOT NULL) OR
        (type = 'income')
      )
    );

    CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id, is_archived);
    CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, transaction_date DESC, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_transactions_user_type_date ON transactions(user_id, type, transaction_date DESC);
    CREATE INDEX IF NOT EXISTS idx_transactions_user_category ON transactions(user_id, category_id);

    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
      category TEXT NOT NULL,
      institution_or_platform TEXT,
      value_paise INTEGER NOT NULL CHECK (value_paise >= 0),
      is_liquid INTEGER NOT NULL DEFAULT 1,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_assets_user ON assets(user_id, category);

    CREATE TABLE IF NOT EXISTS liabilities (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
      category TEXT NOT NULL,
      lender_or_institution TEXT,
      current_balance_paise INTEGER NOT NULL CHECK (current_balance_paise >= 0),
      original_amount_paise INTEGER,
      interest_rate_percent REAL,
      monthly_emi_paise INTEGER,
      due_date_day INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_liabilities_user ON liabilities(user_id, category);
  `);

  // Safe schema migration for existing DB files
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const colNames = new Set(userCols.map((c) => c.name));
  if (!colNames.has('google_sub')) {
    db.exec('ALTER TABLE users ADD COLUMN google_sub TEXT;');
  }
  if (!colNames.has('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT;');
  }
  if (!colNames.has('quick_expense_json')) {
    db.exec('ALTER TABLE users ADD COLUMN quick_expense_json TEXT DEFAULT NULL;');
  }
  if (!colNames.has('quick_income_json')) {
    db.exec('ALTER TABLE users ADD COLUMN quick_income_json TEXT DEFAULT NULL;');
  }
  if (!colNames.has('income_sources_json')) {
    db.exec('ALTER TABLE users ADD COLUMN income_sources_json TEXT DEFAULT NULL;');
  }
  if (!colNames.has('enable_payment_method')) {
    db.exec('ALTER TABLE users ADD COLUMN enable_payment_method INTEGER NOT NULL DEFAULT 0;');
  }
  if (!colNames.has('enable_deposit_method')) {
    db.exec('ALTER TABLE users ADD COLUMN enable_deposit_method INTEGER NOT NULL DEFAULT 0;');
  }
  if (!colNames.has('payment_methods_json')) {
    db.exec('ALTER TABLE users ADD COLUMN payment_methods_json TEXT DEFAULT NULL;');
  }

  // Purge any legacy auto-seeded "Aarav Sharma" placeholder user or demo rows
  db.prepare("DELETE FROM users WHERE email = 'personal@ledgerly.in'").run();
  const txCols = db.prepare('PRAGMA table_info(transactions)').all() as Array<{ name: string }>;
  const txColNames = new Set(txCols.map((c) => c.name));
  if (!txColNames.has('meal_slot')) {
    db.exec('ALTER TABLE transactions ADD COLUMN meal_slot TEXT;');
  }
  if (!txColNames.has('place_name')) {
    db.exec('ALTER TABLE transactions ADD COLUMN place_name TEXT;');
  }
  if (txColNames.has('is_demo')) {
    db.prepare('DELETE FROM transactions WHERE is_demo = 1').run();
  }

  const catCols = db.prepare('PRAGMA table_info(categories)').all() as Array<{ name: string }>;
  const catColNames = new Set(catCols.map((c) => c.name));
  if (!catColNames.has('budget_bucket')) {
    db.exec("ALTER TABLE categories ADD COLUMN budget_bucket TEXT DEFAULT 'needs';");
  }
}

export function seedDefaultCategoriesForUser(db: DatabaseSync, userId: string): void {
  const now = new Date().toISOString();
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO categories (
      id, user_id, name, slug, color, icon, type, monthly_budget_paise, budget_bucket, is_default, is_archived, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'expense', ?, ?, 1, 0, ?, ?)
  `);

  for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
    insertStmt.run(
      randomUUID(),
      userId,
      cat.name,
      cat.slug,
      cat.color,
      cat.icon,
      cat.monthlyBudgetPaise,
      cat.budgetBucket || 'needs',
      now,
      now
    );
  }
}
