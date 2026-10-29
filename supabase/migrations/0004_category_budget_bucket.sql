-- Migration 0004: Category Budget Bucket (50/30/20 Macro Allocation)

ALTER TABLE public.categories 
ADD COLUMN IF NOT EXISTS budget_bucket TEXT DEFAULT 'needs' 
CHECK (budget_bucket IN ('needs', 'wants', 'savings'));

-- Populate sensible defaults for existing rows based on slug
UPDATE public.categories
SET budget_bucket = 'wants'
WHERE slug IN ('shopping', 'entertainment', 'subscriptions', 'miscellaneous', 'travel-trips', 'dining-out');

UPDATE public.categories
SET budget_bucket = 'savings'
WHERE slug IN ('investments-sip', 'emergency-fund', 'savings');

