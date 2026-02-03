-- Create trading vouchers table
CREATE TABLE public.trading_vouchers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  amount NUMERIC NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  redeemed_by UUID REFERENCES auth.users(id),
  is_redeemed BOOLEAN NOT NULL DEFAULT false,
  redeemed_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.trading_vouchers ENABLE ROW LEVEL SECURITY;

-- Admins can view and create vouchers
CREATE POLICY "Admins can manage vouchers"
ON public.trading_vouchers
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Users can view and redeem unredeemed vouchers
CREATE POLICY "Users can redeem vouchers"
ON public.trading_vouchers
FOR SELECT
TO authenticated
USING (is_redeemed = false OR redeemed_by = auth.uid());

CREATE POLICY "Users can update to redeem vouchers"
ON public.trading_vouchers
FOR UPDATE
TO authenticated
USING (is_redeemed = false)
WITH CHECK (redeemed_by = auth.uid() AND is_redeemed = true);

-- Create function to generate unique voucher codes
CREATE OR REPLACE FUNCTION public.generate_voucher_code()
RETURNS VARCHAR(20)
LANGUAGE plpgsql
AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result VARCHAR(20) := '';
  i INT;
BEGIN
  FOR i IN 1..12 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    IF i = 4 OR i = 8 THEN
      result := result || '-';
    END IF;
  END LOOP;
  RETURN result;
END;
$$;