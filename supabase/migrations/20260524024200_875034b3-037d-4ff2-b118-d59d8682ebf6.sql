
-- 1. Drop plaintext withdrawal password
ALTER TABLE public.profiles DROP COLUMN IF EXISTS withdrawal_password;

-- 2. Profiles INSERT policy (own row only)
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = id);

-- 3. Lock down balance_changes inserts to admin/service only
DROP POLICY IF EXISTS "System can insert balance changes" ON public.balance_changes;
CREATE POLICY "Admins can insert balance changes"
ON public.balance_changes FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4. Restrict voucher redemption to currently-unredeemed rows; user can only set themselves as redeemer
DROP POLICY IF EXISTS "Users can update to redeem vouchers" ON public.trading_vouchers;
CREATE POLICY "Users can redeem unredeemed vouchers"
ON public.trading_vouchers FOR UPDATE
TO authenticated
USING (is_redeemed = false AND redeemed_by IS NULL)
WITH CHECK (is_redeemed = true AND redeemed_by = auth.uid());

-- 5. user_roles: explicit deny for non-admin inserts via restrictive policy
DROP POLICY IF EXISTS "Only admins can insert roles" ON public.user_roles;
CREATE POLICY "Only admins can insert roles"
ON public.user_roles FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Only admins can update roles" ON public.user_roles;
CREATE POLICY "Only admins can update roles"
ON public.user_roles FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Only admins can delete roles" ON public.user_roles;
CREATE POLICY "Only admins can delete roles"
ON public.user_roles FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

-- 6. Make receipts bucket private
UPDATE storage.buckets SET public = false WHERE id = 'receipts';

-- Scoped policies for receipts
DROP POLICY IF EXISTS "Receipts owner read" ON storage.objects;
CREATE POLICY "Receipts owner read"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'receipts' AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin')
  )
);

DROP POLICY IF EXISTS "Receipts owner upload" ON storage.objects;
CREATE POLICY "Receipts owner upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Receipts owner delete" ON storage.objects;
CREATE POLICY "Receipts owner delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'receipts' AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin')
  )
);

-- 7. chat-attachments: require first folder to be auth.uid()
DROP POLICY IF EXISTS "Chat attachments owner upload" ON storage.objects;
CREATE POLICY "Chat attachments owner upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'chat-attachments' AND auth.uid()::text = (storage.foldername(name))[1]
);
