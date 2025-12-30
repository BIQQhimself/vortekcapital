-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create transaction status enum
CREATE TYPE public.transaction_status AS ENUM ('pending', 'approved', 'rejected');

-- Create transaction type enum
CREATE TYPE public.transaction_type AS ENUM ('deposit', 'withdrawal', 'investment', 'return', 'refund', 'referral_bonus', 'referral_commission');

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  phone TEXT,
  full_name TEXT,
  balance DECIMAL(15,2) DEFAULT 0.00,
  investment_returns DECIMAL(15,2) DEFAULT 0.00,
  referral_code TEXT UNIQUE,
  referred_by UUID REFERENCES public.profiles(id),
  bonus_code TEXT UNIQUE,
  password_reset_required BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- User roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  UNIQUE (user_id, role)
);

-- Investment plans table
CREATE TABLE public.investment_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  min_amount DECIMAL(15,2) NOT NULL,
  max_amount DECIMAL(15,2),
  daily_return_rate DECIMAL(5,2) NOT NULL DEFAULT 15.00,
  duration_days INTEGER NOT NULL,
  image_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User investments (active investments)
CREATE TABLE public.user_investments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  plan_id UUID REFERENCES public.investment_plans(id) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  total_earned DECIMAL(15,2) DEFAULT 0.00,
  start_date TIMESTAMPTZ DEFAULT NOW(),
  end_date TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transactions table
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  type transaction_type NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  status transaction_status DEFAULT 'pending',
  network TEXT,
  wallet_address TEXT,
  receipt_url TEXT,
  rejection_reason TEXT,
  reference_id UUID,
  admin_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Balance change indicators (for 3-minute visual display)
CREATE TABLE public.balance_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('credit', 'debit')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '3 minutes'),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Referral tracking
CREATE TABLE public.referral_deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  referred_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  deposit_number INTEGER NOT NULL,
  deposit_amount DECIMAL(15,2) NOT NULL,
  commission_rate DECIMAL(5,2) NOT NULL,
  commission_amount DECIMAL(15,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.balance_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_deposits ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to generate unique referral code
CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::INTEGER, 1);
  END LOOP;
  RETURN 'REF' || result;
END;
$$;

-- Function to generate unique bonus code
CREATE OR REPLACE FUNCTION public.generate_bonus_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::INTEGER, 1);
  END LOOP;
  RETURN 'BONUS' || result;
END;
$$;

-- Handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  referrer_id_val UUID;
  ref_code TEXT;
BEGIN
  -- Check if referred by someone
  ref_code := NEW.raw_user_meta_data ->> 'referral_code';
  IF ref_code IS NOT NULL THEN
    SELECT id INTO referrer_id_val FROM public.profiles 
    WHERE referral_code = ref_code OR bonus_code = ref_code;
  END IF;

  -- Insert profile
  INSERT INTO public.profiles (id, email, full_name, phone, referral_code, bonus_code, referred_by)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.raw_user_meta_data ->> 'phone',
    public.generate_referral_code(),
    public.generate_bonus_code(),
    referrer_id_val
  );

  -- Assign default user role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');

  -- Give referrer signup bonus ($9)
  IF referrer_id_val IS NOT NULL THEN
    UPDATE public.profiles SET balance = balance + 9.00 WHERE id = referrer_id_val;
    INSERT INTO public.transactions (user_id, type, amount, status)
    VALUES (referrer_id_val, 'referral_bonus', 9.00, 'approved');
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger for new user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- RLS Policies

-- Profiles: Users can read/update their own, admins can read/update all
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

-- User roles: Only admins can view/manage
CREATE POLICY "Admins can manage roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own role" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id);

-- Investment plans: Everyone can view active plans
CREATE POLICY "Anyone can view active plans" ON public.investment_plans
  FOR SELECT USING (is_active = TRUE OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage plans" ON public.investment_plans
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- User investments: Users see own, admins see all
CREATE POLICY "Users can view own investments" ON public.user_investments
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create investments" ON public.user_investments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage investments" ON public.user_investments
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Transactions: Users see own, admins see all
CREATE POLICY "Users can view own transactions" ON public.transactions
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create transactions" ON public.transactions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage transactions" ON public.transactions
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Balance changes: Users see own
CREATE POLICY "Users can view own balance changes" ON public.balance_changes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert balance changes" ON public.balance_changes
  FOR INSERT WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Referral deposits: Users see own referrals
CREATE POLICY "Users can view own referral deposits" ON public.referral_deposits
  FOR SELECT USING (auth.uid() = referrer_id OR public.has_role(auth.uid(), 'admin'));

-- Insert initial investment plans (15+ plans with 15% daily return)
INSERT INTO public.investment_plans (name, description, min_amount, max_amount, daily_return_rate, duration_days, image_url) VALUES
('Starter Growth', 'Perfect for beginners looking to grow their wealth', 100, 999, 15.00, 7, 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=400'),
('Bronze Trader', 'Ideal for conservative investors', 1000, 4999, 15.00, 14, 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=400'),
('Silver Elite', 'For those ready to take the next step', 5000, 9999, 15.00, 21, 'https://images.unsplash.com/photo-1642790106117-e829e14a795f?w=400'),
('Gold Premium', 'Premium returns for serious investors', 10000, 24999, 15.00, 30, 'https://images.unsplash.com/photo-1618044733300-9472054094ee?w=400'),
('Platinum Pro', 'Professional grade investment plan', 25000, 49999, 15.00, 45, 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?w=400'),
('Diamond VIP', 'Exclusive VIP investment opportunity', 50000, 99999, 15.00, 60, 'https://images.unsplash.com/photo-1605792657660-596af9009e82?w=400'),
('Crypto Starter', 'Entry-level cryptocurrency investment', 250, 2499, 15.00, 10, 'https://images.unsplash.com/photo-1518546305927-5a555bb7020d?w=400'),
('Tech Growth Fund', 'Technology sector focused growth', 3000, 14999, 15.00, 25, 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400'),
('Energy Sector', 'Invest in the future of energy', 2000, 9999, 15.00, 20, 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=400'),
('Real Estate Growth', 'Property market investment returns', 15000, 74999, 15.00, 40, 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400'),
('Global Markets', 'Diversified international portfolio', 5000, 29999, 15.00, 30, 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=400'),
('Healthcare Fund', 'Healthcare sector investment', 4000, 19999, 15.00, 28, 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1f?w=400'),
('AI Technology', 'Artificial intelligence focused fund', 7500, 39999, 15.00, 35, 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400'),
('Green Energy', 'Sustainable energy investments', 3500, 17499, 15.00, 22, 'https://images.unsplash.com/photo-1509391366360-2e959784a276?w=400'),
('Ultimate Wealth', 'Maximum returns for elite investors', 100000, 500000, 15.00, 90, 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=400'),
('Quantum Trading', 'Advanced algorithmic trading fund', 20000, 99999, 15.00, 50, 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=400'),
('Maritime Trade', 'Global shipping and trade fund', 8000, 44999, 15.00, 33, 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=400'),
('Aerospace Ventures', 'Space and aviation investments', 12000, 59999, 15.00, 38, 'https://images.unsplash.com/photo-1516849841032-87cbac4d88f7?w=400');