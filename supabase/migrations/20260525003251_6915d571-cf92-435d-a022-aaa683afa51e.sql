
-- 1) Receipts storage — remove the public SELECT policy and the duplicate insecure write policies
DROP POLICY IF EXISTS "Anyone can view receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own receipts" ON storage.objects;

-- 2) Profiles — prevent users from editing protected columns
CREATE OR REPLACE FUNCTION public.prevent_protected_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Admins can edit anything
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  -- Block any change to protected fields by non-admins
  IF NEW.balance IS DISTINCT FROM OLD.balance
    OR NEW.investment_returns IS DISTINCT FROM OLD.investment_returns
    OR NEW.balance_locked IS DISTINCT FROM OLD.balance_locked
    OR NEW.balance_lock_reason IS DISTINCT FROM OLD.balance_lock_reason
    OR NEW.withdrawal_password_hash IS DISTINCT FROM OLD.withdrawal_password_hash
    OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
    OR NEW.bonus_code IS DISTINCT FROM OLD.bonus_code
    OR NEW.referred_by IS DISTINCT FROM OLD.referred_by
    OR NEW.email IS DISTINCT FROM OLD.email
    OR NEW.id IS DISTINCT FROM OLD.id
  THEN
    RAISE EXCEPTION 'Permission denied: protected profile field';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_fields
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_protected_profile_fields();

-- 3) Investments — remove client INSERT, expose atomic RPC
DROP POLICY IF EXISTS "Users can create investments" ON public.user_investments;

CREATE OR REPLACE FUNCTION public.create_investment(p_plan_id uuid, p_amount numeric)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_plan record;
  v_balance numeric;
  v_investment_id uuid;
  v_locked boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid amount';
  END IF;

  SELECT * INTO v_plan FROM public.investment_plans WHERE id = p_plan_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan not found';
  END IF;

  IF p_amount < v_plan.min_amount THEN
    RAISE EXCEPTION 'Amount below plan minimum';
  END IF;
  IF v_plan.max_amount IS NOT NULL AND p_amount > v_plan.max_amount THEN
    RAISE EXCEPTION 'Amount exceeds plan maximum';
  END IF;

  -- Lock the profile row and validate balance
  SELECT balance, COALESCE(balance_locked, false) INTO v_balance, v_locked
  FROM public.profiles WHERE id = v_user_id FOR UPDATE;

  IF v_locked THEN
    RAISE EXCEPTION 'Account is locked';
  END IF;
  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;

  UPDATE public.profiles SET balance = balance - p_amount, updated_at = now() WHERE id = v_user_id;

  INSERT INTO public.user_investments (user_id, plan_id, amount, end_date)
  VALUES (v_user_id, p_plan_id, p_amount, now() + (v_plan.duration_days || ' days')::interval)
  RETURNING id INTO v_investment_id;

  INSERT INTO public.transactions (user_id, type, amount, status)
  VALUES (v_user_id, 'investment', p_amount, 'approved');

  INSERT INTO public.balance_changes (user_id, amount, change_type)
  VALUES (v_user_id, -p_amount, 'investment');

  RETURN v_investment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_investment(uuid, numeric) FROM public;
GRANT EXECUTE ON FUNCTION public.create_investment(uuid, numeric) TO authenticated;

-- balance_changes: allow the create_investment trigger? The function runs as definer; existing RLS only allows admin INSERT. SECURITY DEFINER bypasses RLS so this is fine.

-- 4) Chat message updates — only allow toggling is_read
CREATE OR REPLACE FUNCTION public.restrict_chat_message_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator') THEN
    RETURN NEW;
  END IF;
  -- Receiver may only mark read
  IF NEW.message IS DISTINCT FROM OLD.message
    OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
    OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id
    OR NEW.is_from_admin IS DISTINCT FROM OLD.is_from_admin
    OR NEW.image_url IS DISTINCT FROM OLD.image_url
  THEN
    RAISE EXCEPTION 'Only is_read may be updated';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_chat_msg_update ON public.chat_messages;
CREATE TRIGGER trg_restrict_chat_msg_update
BEFORE UPDATE ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.restrict_chat_message_update();

-- 5) Vouchers — atomic redemption RPC + lock down direct UPDATE policy
DROP POLICY IF EXISTS "Users can redeem unredeemed vouchers" ON public.trading_vouchers;

CREATE OR REPLACE FUNCTION public.redeem_voucher(p_code text)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_voucher record;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_voucher FROM public.trading_vouchers
  WHERE code = p_code FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Voucher not found'; END IF;
  IF v_voucher.is_redeemed THEN RAISE EXCEPTION 'Voucher already redeemed'; END IF;
  IF v_voucher.expires_at IS NOT NULL AND v_voucher.expires_at < now() THEN
    RAISE EXCEPTION 'Voucher expired';
  END IF;

  UPDATE public.trading_vouchers
  SET is_redeemed = true, redeemed_by = v_user, redeemed_at = now()
  WHERE id = v_voucher.id;

  UPDATE public.profiles SET balance = balance + v_voucher.amount, updated_at = now()
  WHERE id = v_user;

  INSERT INTO public.transactions (user_id, type, amount, status, admin_note)
  VALUES (v_user, 'deposit', v_voucher.amount, 'approved', 'Voucher redemption: ' || p_code);

  RETURN v_voucher.amount;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_voucher(text) FROM public;
GRANT EXECUTE ON FUNCTION public.redeem_voucher(text) TO authenticated;

-- 6) Transactions — restrict client INSERT to safe types only (deposit requests)
DROP POLICY IF EXISTS "Users can create transactions" ON public.transactions;
CREATE POLICY "Users can create deposit requests"
ON public.transactions
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND status = 'pending'
  AND type IN ('deposit', 'withdrawal')
);
