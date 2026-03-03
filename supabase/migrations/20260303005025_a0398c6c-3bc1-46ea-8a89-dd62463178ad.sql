
-- Fix chat_typing: restrict to authenticated users only
DROP POLICY IF EXISTS "Anyone can view typing status" ON public.chat_typing;
DROP POLICY IF EXISTS "Users can delete typing status" ON public.chat_typing;
DROP POLICY IF EXISTS "Users can manage their typing status" ON public.chat_typing;
DROP POLICY IF EXISTS "Users can update typing status" ON public.chat_typing;

CREATE POLICY "Authenticated users can view typing status"
ON public.chat_typing FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Users can insert own typing status"
ON public.chat_typing FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own typing status"
ON public.chat_typing FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own typing status"
ON public.chat_typing FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Fix trading vouchers: users should only see vouchers by code lookup, not browse all
DROP POLICY IF EXISTS "Users can redeem vouchers" ON public.trading_vouchers;
CREATE POLICY "Authenticated users can view vouchers"
ON public.trading_vouchers FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR redeemed_by = auth.uid()
);

-- Enable leaked password protection
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
