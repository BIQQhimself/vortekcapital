CREATE OR REPLACE FUNCTION public.prevent_protected_profile_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  -- Trusted server-side functions (run as owner) and admins may change anything
  IF current_user NOT IN ('authenticated','anon') OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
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
END; $$;

CREATE OR REPLACE FUNCTION public.admin_review_transaction(p_tx_id uuid, p_approve boolean, p_reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_tx record;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  SELECT * INTO v_tx FROM public.transactions WHERE id = p_tx_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Transaction not found'; END IF;
  IF v_tx.status <> 'pending' THEN RAISE EXCEPTION 'Transaction already processed'; END IF;

  UPDATE public.transactions SET
    status = CASE WHEN p_approve THEN 'approved'::transaction_status ELSE 'rejected'::transaction_status END,
    rejection_reason = CASE WHEN p_approve THEN NULL ELSE p_reason END,
    admin_note = CASE WHEN p_approve THEN 'Approved by the system' ELSE 'Rejected by the system: ' || COALESCE(p_reason,'') END,
    updated_at = now()
  WHERE id = p_tx_id;

  IF (v_tx.type = 'deposit' AND p_approve) OR (v_tx.type = 'withdrawal' AND NOT p_approve) THEN
    UPDATE public.profiles SET balance = COALESCE(balance,0) + v_tx.amount, updated_at = now() WHERE id = v_tx.user_id;
    INSERT INTO public.balance_changes (user_id, amount, change_type)
      VALUES (v_tx.user_id, v_tx.amount, CASE WHEN p_approve THEN 'deposit' ELSE 'refund' END);
  END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_adjust_balance(p_user_id uuid, p_balance_delta numeric, p_returns_delta numeric, p_type transaction_type, p_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
  UPDATE public.profiles SET
    balance = COALESCE(balance,0) + COALESCE(p_balance_delta,0),
    investment_returns = COALESCE(investment_returns,0) + COALESCE(p_returns_delta,0),
    updated_at = now()
  WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;
  INSERT INTO public.transactions (user_id, type, amount, status, admin_note)
    VALUES (p_user_id, p_type, ABS(COALESCE(p_balance_delta,0) + COALESCE(p_returns_delta,0)), 'approved', COALESCE(p_note, 'System adjustment'));
END; $$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount numeric, p_network text, p_wallet text, p_source text, p_pin text)
RETURNS public.transactions LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_p record;
  v_bal numeric := 0; v_ret numeric := 0;
  v_tx public.transactions;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF COALESCE(trim(p_wallet),'') = '' OR COALESCE(trim(p_network),'') = '' THEN RAISE EXCEPTION 'Wallet address and network are required'; END IF;

  SELECT * INTO v_p FROM public.profiles WHERE id = v_user FOR UPDATE;
  IF v_p.withdrawal_password_hash IS NULL OR v_p.withdrawal_password_hash <> crypt(p_pin, v_p.withdrawal_password_hash) THEN
    RAISE EXCEPTION 'Incorrect withdrawal PIN';
  END IF;
  IF COALESCE(v_p.balance_locked,false) THEN RAISE EXCEPTION 'Account is locked'; END IF;

  v_bal := COALESCE(v_p.balance,0); v_ret := COALESCE(v_p.investment_returns,0);
  IF p_source = 'returns_only' THEN
    IF p_amount > v_ret THEN RAISE EXCEPTION 'Insufficient investment returns'; END IF;
    v_ret := v_ret - p_amount;
  ELSIF p_source = 'balance_only' THEN
    IF p_amount > v_bal THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
    v_bal := v_bal - p_amount;
  ELSE
    IF p_amount > v_bal + v_ret THEN RAISE EXCEPTION 'Insufficient funds'; END IF;
    IF p_source = 'balance_first' THEN
      IF p_amount <= v_bal THEN v_bal := v_bal - p_amount; ELSE v_ret := v_ret - (p_amount - v_bal); v_bal := 0; END IF;
    ELSE
      IF p_amount <= v_ret THEN v_ret := v_ret - p_amount; ELSE v_bal := v_bal - (p_amount - v_ret); v_ret := 0; END IF;
    END IF;
  END IF;

  UPDATE public.profiles SET balance = v_bal, investment_returns = v_ret, updated_at = now() WHERE id = v_user;
  INSERT INTO public.transactions (user_id, type, amount, network, wallet_address, status)
    VALUES (v_user, 'withdrawal', p_amount, p_network, p_wallet, 'pending') RETURNING * INTO v_tx;
  INSERT INTO public.balance_changes (user_id, amount, change_type) VALUES (v_user, -p_amount, 'withdrawal');
  RETURN v_tx;
END; $$;

REVOKE ALL ON FUNCTION public.admin_review_transaction(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_adjust_balance(uuid, numeric, numeric, transaction_type, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.request_withdrawal(numeric, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_transaction(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_balance(uuid, numeric, numeric, transaction_type, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric, text, text, text, text) TO authenticated;