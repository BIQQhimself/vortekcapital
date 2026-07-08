-- Add lifecycle fields to user_investments
ALTER TABLE public.user_investments
  ADD COLUMN IF NOT EXISTS auto_reinvest boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_penalty numeric NOT NULL DEFAULT 0;

-- Plan-level guardrails
ALTER TABLE public.investment_plans
  ADD COLUMN IF NOT EXISTS max_slots integer,
  ADD COLUMN IF NOT EXISTS current_slots integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_concurrent_per_user integer;

-- Toggle auto-reinvest
CREATE OR REPLACE FUNCTION public.toggle_auto_reinvest(p_investment_id uuid, p_enabled boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  UPDATE public.user_investments
    SET auto_reinvest = COALESCE(p_enabled, false), updated_at = now()
    WHERE id = p_investment_id AND user_id = v_user AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Investment not found or not active'; END IF;
  RETURN true;
END;
$$;

-- Cancel investment early with penalty on accrued returns
CREATE OR REPLACE FUNCTION public.cancel_investment(p_investment_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_inv record;
  v_penalty numeric;
  v_kept_returns numeric;
  v_refund numeric;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_inv FROM public.user_investments
    WHERE id = p_investment_id AND user_id = v_user AND is_active = true
    FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Investment not found or already closed'; END IF;

  -- 20% penalty on accrued returns; principal fully returned
  v_penalty := ROUND(COALESCE(v_inv.total_earned, 0) * 0.20, 2);
  v_kept_returns := COALESCE(v_inv.total_earned, 0) - v_penalty;
  v_refund := v_inv.amount;

  UPDATE public.user_investments
    SET is_active = false,
        cancelled_at = now(),
        cancel_penalty = v_penalty,
        updated_at = now()
    WHERE id = v_inv.id;

  -- Refund principal to available balance; keep already-credited returns net of penalty
  UPDATE public.profiles
    SET balance = balance + v_refund,
        investment_returns = GREATEST(0, investment_returns - v_penalty),
        updated_at = now()
    WHERE id = v_user;

  INSERT INTO public.transactions (user_id, type, amount, status, reference_id, admin_note)
    VALUES (v_user, 'investment_cancel', v_refund, 'approved', v_inv.id,
            'Early cancel — 20% penalty on returns ($' || v_penalty::text || ')');

  INSERT INTO public.balance_changes (user_id, amount, change_type)
    VALUES (v_user, v_refund, 'credit');

  RETURN v_refund;
END;
$$;
