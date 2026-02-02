-- Add new transaction types for binary trades
ALTER TYPE public.transaction_type ADD VALUE IF NOT EXISTS 'trade';
ALTER TYPE public.transaction_type ADD VALUE IF NOT EXISTS 'trade_profit';