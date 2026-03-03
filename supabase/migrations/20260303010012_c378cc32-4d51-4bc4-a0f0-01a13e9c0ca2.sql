
-- Fix: Create wrapper functions in public schema that reference pgcrypto in extensions schema

-- 3. Create function to set withdrawal PIN (hashed)
CREATE OR REPLACE FUNCTION public.set_withdrawal_pin(pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  UPDATE profiles 
  SET withdrawal_password_hash = crypt(pin, gen_salt('bf', 10)),
      withdrawal_password = NULL
  WHERE id = auth.uid();
  RETURN FOUND;
END;
$$;

-- 4. Create function to verify withdrawal PIN
CREATE OR REPLACE FUNCTION public.verify_withdrawal_pin(pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT (withdrawal_password_hash = crypt(pin, withdrawal_password_hash))
  INTO result
  FROM profiles WHERE id = auth.uid();
  RETURN COALESCE(result, false);
END;
$$;
