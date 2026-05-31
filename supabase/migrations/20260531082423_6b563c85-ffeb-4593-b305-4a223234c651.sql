
-- 1) Hide withdrawal_password_hash from client SELECT (column-level)
REVOKE SELECT (withdrawal_password_hash) ON public.profiles FROM anon, authenticated;
-- Keep service_role full access (it has ALL by default)

-- 2) Tighten chat_typing visibility
DROP POLICY IF EXISTS "Authenticated users can view typing status" ON public.chat_typing;
CREATE POLICY "View typing status (own/admin/mod)"
ON public.chat_typing
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'moderator')
);

-- 3) Lock down activity_logs INSERT — remove direct user writes; route through SECURITY DEFINER
DROP POLICY IF EXISTS "System can insert activity logs" ON public.activity_logs;

CREATE POLICY "Admins can insert activity logs"
ON public.activity_logs
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Trusted logger: only allows safe self-attributed action types from the client
CREATE OR REPLACE FUNCTION public.log_user_activity(
  p_action_type text,
  p_description text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_action_type NOT IN ('login','logout') THEN
    RAISE EXCEPTION 'Unsupported action_type';
  END IF;

  INSERT INTO public.activity_logs (user_id, action_type, description, metadata)
  VALUES (
    v_user,
    p_action_type,
    LEFT(COALESCE(p_description, ''), 500),
    COALESCE(p_metadata, '{}'::jsonb)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_user_activity(text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_user_activity(text, text, jsonb) TO authenticated;
