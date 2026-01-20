-- Create binary_trades table to track user trades
CREATE TABLE public.binary_trades (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    asset_symbol TEXT NOT NULL,
    asset_name TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('up', 'down')),
    amount DECIMAL NOT NULL,
    entry_price DECIMAL NOT NULL,
    exit_price DECIMAL,
    duration_seconds INTEGER NOT NULL,
    payout_rate DECIMAL NOT NULL DEFAULT 0.85,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'won', 'lost')),
    profit_amount DECIMAL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    settled_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.binary_trades ENABLE ROW LEVEL SECURITY;

-- Users can view their own trades
CREATE POLICY "Users can view their own trades"
ON public.binary_trades
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Users can create their own trades
CREATE POLICY "Users can create their own trades"
ON public.binary_trades
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can update their own active trades (for settlement)
CREATE POLICY "Users can update their own trades"
ON public.binary_trades
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Admins can view all trades
CREATE POLICY "Admins can view all trades"
ON public.binary_trades
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Add balance_lock_reason column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS balance_lock_reason TEXT;

-- Enable realtime for binary_trades
ALTER PUBLICATION supabase_realtime ADD TABLE public.binary_trades;