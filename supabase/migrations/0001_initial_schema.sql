-- =============================================================================
-- Ledgerly Personal Finance & Cash-Flow Application
-- Supabase / PostgreSQL Production Schema & RLS Setup
-- =============================================================================
-- Run this script in your Supabase project:
-- Dashboard -> SQL Editor -> New Query -> Run

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User Profiles & Financial Settings
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',
  google_sub TEXT UNIQUE,
  avatar_url TEXT,
  full_name TEXT NOT NULL DEFAULT 'Personal Workspace',
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
  number_format TEXT NOT NULL DEFAULT 'en-IN' CHECK (number_format IN ('en-IN', 'en-US')),
  date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY' CHECK (date_format IN ('DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD')),
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  opening_balance_paise BIGINT NOT NULL DEFAULT 0,
  opening_balance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  quick_expense_json JSONB DEFAULT NULL,
  income_sources_json JSONB DEFAULT NULL,
  enable_payment_method BOOLEAN NOT NULL DEFAULT FALSE,
  enable_deposit_method BOOLEAN NOT NULL DEFAULT FALSE,
  payment_methods_json JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Auth Sessions Table
CREATE TABLE IF NOT EXISTS public.sessions (
  token TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Expense Categories (Per-User Customizable)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
  slug TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#10B981',
  icon TEXT NOT NULL DEFAULT 'Utensils',
  type TEXT NOT NULL DEFAULT 'expense' CHECK (type IN ('expense', 'income')),
  monthly_budget_paise BIGINT DEFAULT NULL CHECK (monthly_budget_paise IS NULL OR monthly_budget_paise >= 0),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug, type)
);

-- 4. Transactions (Expenses & Incomes in Integer Paise)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0 AND amount_paise <= 99999999999),
  transaction_date DATE NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  income_source TEXT CHECK (income_source IS NULL OR char_length(trim(income_source)) <= 100),
  payment_method TEXT CHECK (payment_method IS NULL OR char_length(trim(payment_method)) <= 60),
  meal_slot TEXT CHECK (meal_slot IS NULL OR meal_slot IN ('morning', 'noon', 'evening', 'night', 'mess')),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT expense_requires_category CHECK (
    (type = 'expense' AND category_id IS NOT NULL) OR
    (type = 'income')
  ),
  CONSTRAINT income_requires_source CHECK (
    (type = 'income' AND income_source IS NOT NULL AND char_length(trim(income_source)) > 0) OR
    (type = 'expense')
  )
);

-- 5. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_user_id ON public.categories(user_id, is_archived);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, transaction_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_type_date ON public.transactions(user_id, type, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_category ON public.transactions(user_id, category_id);

-- 6. Row-Level Security (RLS) & Policies
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Allow public access with anon key (auth is handled via sessions table & token header)
CREATE POLICY "Public full access to user_profiles" ON public.user_profiles FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access to sessions" ON public.sessions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access to categories" ON public.categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public full access to transactions" ON public.transactions FOR ALL USING (true) WITH CHECK (true);
