CREATE TABLE public.vip_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  min_volume numeric NOT NULL DEFAULT 0,
  perks text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.vip_tiers TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.vip_tiers TO authenticated;
GRANT ALL ON public.vip_tiers TO service_role;
ALTER TABLE public.vip_tiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users view tiers" ON public.vip_tiers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage tiers" ON public.vip_tiers FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  activity_type text NOT NULL CHECK (activity_type IN ('deposit','withdrawal','investment','streak')),
  target_count integer NOT NULL DEFAULT 1 CHECK (target_count > 0),
  reward_amount numeric NOT NULL DEFAULT 0 CHECK (reward_amount >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quests TO authenticated;
GRANT ALL ON public.quests TO service_role;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view active quests" ON public.quests FOR SELECT TO authenticated USING (is_active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins manage quests" ON public.quests FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.quest_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  reward_amount numeric NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, quest_id)
);
GRANT SELECT ON public.quest_claims TO authenticated;
GRANT ALL ON public.quest_claims TO service_role;
ALTER TABLE public.quest_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own claims" ON public.quest_claims FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.compute_streak(p_user uuid)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE d date := current_date; n int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM transactions WHERE user_id=p_user AND status='approved' AND type IN ('deposit','withdrawal','investment') AND created_at::date = d) THEN
    d := d - 1;
  END IF;
  WHILE EXISTS (SELECT 1 FROM transactions WHERE user_id=p_user AND status='approved' AND type IN ('deposit','withdrawal','investment') AND created_at::date = d) LOOP
    n := n + 1; d := d - 1;
  END LOOP;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.get_my_rewards()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v uuid := auth.uid(); v_vol numeric; v_streak int; v_tier jsonb; v_next jsonb; v_quests jsonb;
BEGIN
  IF v IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT COALESCE(SUM(amount),0) INTO v_vol FROM transactions WHERE user_id=v AND status='approved' AND type IN ('deposit','investment');
  v_streak := public.compute_streak(v);
  SELECT to_jsonb(t) INTO v_tier FROM vip_tiers t WHERE min_volume <= v_vol ORDER BY min_volume DESC LIMIT 1;
  SELECT to_jsonb(t) INTO v_next FROM vip_tiers t WHERE min_volume > v_vol ORDER BY min_volume ASC LIMIT 1;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id',q.id,'title',q.title,'description',q.description,'activity_type',q.activity_type,
    'target_count',q.target_count,'reward_amount',q.reward_amount,
    'progress', CASE WHEN q.activity_type='streak' THEN v_streak ELSE
      (SELECT count(*) FROM transactions x WHERE x.user_id=v AND x.status='approved' AND x.type::text=q.activity_type) END,
    'claimed', EXISTS (SELECT 1 FROM quest_claims c WHERE c.user_id=v AND c.quest_id=q.id)
  ) ORDER BY q.created_at),'[]'::jsonb) INTO v_quests FROM quests q WHERE q.is_active;
  RETURN jsonb_build_object('volume',v_vol,'streak',v_streak,'tier',v_tier,'next_tier',v_next,'quests',v_quests);
END $$;

CREATE OR REPLACE FUNCTION public.claim_quest(p_quest_id uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v uuid := auth.uid(); q record; prog int;
BEGIN
  IF v IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO q FROM quests WHERE id=p_quest_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quest not available'; END IF;
  IF q.activity_type='streak' THEN prog := public.compute_streak(v);
  ELSE SELECT count(*) INTO prog FROM transactions WHERE user_id=v AND status='approved' AND type::text=q.activity_type; END IF;
  IF prog < q.target_count THEN RAISE EXCEPTION 'Quest not completed yet'; END IF;
  INSERT INTO quest_claims (user_id, quest_id, reward_amount) VALUES (v, q.id, q.reward_amount);
  UPDATE profiles SET balance = COALESCE(balance,0) + q.reward_amount, updated_at=now() WHERE id=v;
  INSERT INTO transactions (user_id,type,amount,status,reference_id,admin_note)
    VALUES (v,'reward',q.reward_amount,'approved',q.id,'Quest reward: '||q.title);
  RETURN q.reward_amount;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Reward already claimed';
END $$;

REVOKE EXECUTE ON FUNCTION public.compute_streak(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_my_rewards() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.claim_quest(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_rewards() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_quest(uuid) TO authenticated;