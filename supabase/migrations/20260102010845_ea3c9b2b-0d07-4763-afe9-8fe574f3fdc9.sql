-- Add withdrawal password to profiles table
ALTER TABLE public.profiles 
ADD COLUMN withdrawal_password TEXT;

-- Allow admins to update withdrawal passwords
-- Existing policy already allows admin updates via has_role check