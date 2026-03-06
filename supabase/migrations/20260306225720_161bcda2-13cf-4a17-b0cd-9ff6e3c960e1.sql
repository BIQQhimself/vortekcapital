
CREATE OR REPLACE FUNCTION public.admin_set_withdrawal_pin(target_user_id uuid, pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  
  UPDATE profiles 
  SET withdrawal_password_hash = crypt(pin, gen_salt('bf', 10)),
      withdrawal_password = NULL
  WHERE id = target_user_id;
  RETURN FOUND;
END;
$$;

-- Also create has_withdrawal_pin function if not exists
CREATE OR REPLACE FUNCTION public.has_withdrawal_pin()
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND withdrawal_password_hash IS NOT NULL
  );
END;
$$;
