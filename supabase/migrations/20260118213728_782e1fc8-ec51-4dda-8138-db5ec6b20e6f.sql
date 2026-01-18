-- Add balance_locked column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS balance_locked boolean DEFAULT false;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.balance_locked IS 'When true, user cannot withdraw or use their balance';