CREATE OR REPLACE FUNCTION public.place_binary_trade(p_symbol text, p_name text, p_direction text, p_amount numeric, p_entry numeric, p_duration integer, p_payout numeric)
RETURNS public.binary_trades LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid := auth.uid(); v_p record; v_t public.binary_trades;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF p_direction NOT IN ('up','down') THEN RAISE EXCEPTION 'Invalid direction'; END IF;
  IF p_duration < 5 OR p_duration > 86400 THEN RAISE EXCEPTION 'Invalid duration'; END IF;
  IF p_payout <= 0 OR p_payout > 1 THEN RAISE EXCEPTION 'Invalid payout'; END IF;
  SELECT balance, COALESCE(balance_locked,false) AS locked INTO v_p FROM public.profiles WHERE id = v_user FOR UPDATE;
  IF v_p.locked THEN RAISE EXCEPTION 'Account is locked'; END IF;
  IF COALESCE(v_p.balance,0) < p_amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
  UPDATE public.profiles SET balance = balance - p_amount, updated_at = now() WHERE id = v_user;
  INSERT INTO public.binary_trades (user_id, asset_symbol, asset_name, direction, amount, entry_price, duration_seconds, payout_rate, expires_at)
    VALUES (v_user, p_symbol, p_name, p_direction, p_amount, p_entry, p_duration, p_payout, now() + make_interval(secs => p_duration))
    RETURNING * INTO v_t;
  INSERT INTO public.transactions (user_id, type, amount, status, admin_note)
    VALUES (v_user, 'trade', p_amount, 'approved', 'Binary trade: ' || p_symbol || ' ' || upper(p_direction) || ' for ' || p_duration || 's');
  RETURN v_t;
END; $$;

CREATE OR REPLACE FUNCTION public.settle_binary_trade(p_trade_id uuid, p_exit numeric)
RETURNS public.binary_trades LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid := auth.uid(); v_t public.binary_trades; v_won boolean; v_profit numeric;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_t FROM public.binary_trades WHERE id = p_trade_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
  IF v_t.status <> 'active' THEN RETURN v_t; END IF;
  IF now() < v_t.expires_at - interval '2 seconds' THEN RAISE EXCEPTION 'Trade not expired yet'; END IF;
  v_won := CASE WHEN v_t.direction = 'up' THEN p_exit > v_t.entry_price ELSE p_exit < v_t.entry_price END;
  v_profit := CASE WHEN v_won THEN ROUND(v_t.amount * v_t.payout_rate, 2) ELSE -v_t.amount END;
  UPDATE public.binary_trades SET exit_price = p_exit, status = CASE WHEN v_won THEN 'won' ELSE 'lost' END,
    profit_amount = v_profit, settled_at = now() WHERE id = v_t.id RETURNING * INTO v_t;
  IF v_won THEN
    UPDATE public.profiles SET balance = balance + v_t.amount + v_profit, updated_at = now() WHERE id = v_user;
    INSERT INTO public.transactions (user_id, type, amount, status, admin_note)
      VALUES (v_user, 'trade_profit', v_t.amount + v_profit, 'approved', 'Binary trade WIN: ' || v_t.asset_symbol);
  END IF;
  RETURN v_t;
END; $$;

REVOKE ALL ON FUNCTION public.place_binary_trade(text,text,text,numeric,numeric,integer,numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.settle_binary_trade(uuid,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_binary_trade(text,text,text,numeric,numeric,integer,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_binary_trade(uuid,numeric) TO authenticated;