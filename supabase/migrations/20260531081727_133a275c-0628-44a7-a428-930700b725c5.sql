
-- 1. binary_trades: remove user UPDATE policy (settlement is server-side)
DROP POLICY IF EXISTS "Users can update their own trades" ON public.binary_trades;

-- 2. user_roles: drop overly broad ALL policy; keep explicit per-command policies
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;

-- 3. chat-attachments storage: make private + tighten policies
UPDATE storage.buckets SET public = false WHERE id = 'chat-attachments';

DROP POLICY IF EXISTS "Anyone can view chat attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload chat attachments" ON storage.objects;

-- Allow reads only to the file owner (path prefix == auth uid) or admins
CREATE POLICY "Chat attachments owner or admin read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'chat-attachments'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'moderator'::app_role)
  )
);

-- 4. Revoke EXECUTE from anon/public on sensitive SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_withdrawal_pin() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.verify_withdrawal_pin(text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_balance(uuid, numeric, numeric) FROM anon, PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_set_withdrawal_pin(uuid, text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_investment(uuid, numeric) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.redeem_voucher(text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_voucher_code() FROM anon, PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_referral_code() FROM anon, PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_bonus_code() FROM anon, PUBLIC, authenticated;

-- Grant back the minimum needed
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_withdrawal_pin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_withdrawal_pin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_investment(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_voucher(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_withdrawal_pin(uuid, text) TO authenticated;
-- update_balance stays service_role only (used by edge functions)
GRANT EXECUTE ON FUNCTION public.update_balance(uuid, numeric, numeric) TO service_role;
