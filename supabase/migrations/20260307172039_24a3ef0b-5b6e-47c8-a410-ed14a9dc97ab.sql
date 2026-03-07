
CREATE OR REPLACE FUNCTION public.update_balance(
  p_user_id uuid,
  p_balance_delta numeric,
  p_returns_delta numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE profiles
  SET 
    balance = COALESCE(balance, 0) + p_balance_delta,
    investment_returns = COALESCE(investment_returns, 0) + p_returns_delta,
    updated_at = now()
  WHERE id = p_user_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;
