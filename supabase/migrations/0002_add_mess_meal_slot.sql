-- Add 'mess' to meal_slot check constraint on transactions table
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_meal_slot_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_meal_slot_check CHECK (meal_slot IS NULL OR meal_slot IN ('morning', 'noon', 'evening', 'night', 'mess'));

