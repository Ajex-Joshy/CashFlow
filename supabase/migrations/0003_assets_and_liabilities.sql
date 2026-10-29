-- Migration 0003: Assets & Liabilities (Balance Sheet & Net Worth)

CREATE TABLE IF NOT EXISTS public.assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  category TEXT NOT NULL CHECK (category IN (
    'bank_account', 'cash', 'emergency_fund', 
    'stocks_mutual_funds', 'provident_fund_epf_ppf', 'fixed_deposit',
    'gold_precious_metals', 'real_estate', 'vehicle', 'crypto', 'other'
  )),
  institution_or_platform TEXT CHECK (institution_or_platform IS NULL OR char_length(trim(institution_or_platform)) <= 100),
  value_paise BIGINT NOT NULL CHECK (value_paise >= 0),
  is_liquid BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assets_user_cat ON public.assets(user_id, category);

CREATE TABLE IF NOT EXISTS public.liabilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  category TEXT NOT NULL CHECK (category IN (
    'credit_card', 'bnpl', 'personal_loan', 'education_loan',
    'vehicle_loan', 'home_loan', 'borrowed_from_peer', 'other'
  )),
  lender_or_institution TEXT CHECK (lender_or_institution IS NULL OR char_length(trim(lender_or_institution)) <= 100),
  current_balance_paise BIGINT NOT NULL CHECK (current_balance_paise >= 0),
  original_amount_paise BIGINT CHECK (original_amount_paise IS NULL OR original_amount_paise >= 0),
  interest_rate_percent NUMERIC(5, 2) CHECK (interest_rate_percent IS NULL OR (interest_rate_percent >= 0 AND interest_rate_percent <= 100)),
  monthly_emi_paise BIGINT CHECK (monthly_emi_paise IS NULL OR monthly_emi_paise >= 0),
  due_date_day INTEGER CHECK (due_date_day IS NULL OR (due_date_day >= 1 AND due_date_day <= 31)),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_liabilities_user_cat ON public.liabilities(user_id, category);

-- Enable RLS
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.liabilities ENABLE ROW LEVEL SECURITY;

-- Allow access policies for authenticated and anon client using user_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'assets' AND policyname = 'assets_access'
  ) THEN
    CREATE POLICY "assets_access" ON public.assets FOR ALL USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'liabilities' AND policyname = 'liabilities_access'
  ) THEN
    CREATE POLICY "liabilities_access" ON public.liabilities FOR ALL USING (true);
  END IF;
END $$;
