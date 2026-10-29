-- 0004_add_place_name.sql
-- Add place_name to transactions table for storing restaurant names (Food), theater names (Movie), etc.

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS place_name TEXT;

