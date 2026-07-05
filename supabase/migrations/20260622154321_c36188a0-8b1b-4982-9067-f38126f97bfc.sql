
-- 1) competitive_badges: remove client-side INSERT, expose award_badge() instead.
DROP POLICY IF EXISTS "Users can create own competitive badges" ON public.competitive_badges;

CREATE OR REPLACE FUNCTION public.award_badge(_badge_key text)
RETURNS public.competitive_badges
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _name text;
  _desc text;
  _row public.competitive_badges;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Server-side allowlist; clients can ONLY award these exact badges.
  CASE _badge_key
    WHEN 'first_chapter'  THEN _name := 'First Conquest';  _desc := 'Mastered your first chapter';
    WHEN 'ten_chapters'   THEN _name := 'Decathlon';       _desc := '10 chapters completed';
    WHEN 'fifty_chapters' THEN _name := 'Half Centurion';  _desc := '50 chapters down';
    WHEN 'two_hour_focus' THEN _name := 'Deep Diver';      _desc := '120+ minutes of focus in a day';
    WHEN 'sharpshooter'   THEN _name := 'Sharpshooter';    _desc := '90%+ accuracy';
    WHEN 'century_q'      THEN _name := 'Century Solver';  _desc := '100 questions solved';
    WHEN 'streak_5'       THEN _name := '5-Day Streak';    _desc := '5 consecutive focus days';
    WHEN 'streak_14'      THEN _name := 'Iron Will';       _desc := '14-day focus streak';
    ELSE RAISE EXCEPTION 'Unknown badge_key %', _badge_key;
  END CASE;

  -- Idempotent: return the existing row if already earned.
  SELECT * INTO _row
    FROM public.competitive_badges
    WHERE user_id = auth.uid() AND badge_key = _badge_key
    LIMIT 1;
  IF FOUND THEN
    RETURN _row;
  END IF;

  INSERT INTO public.competitive_badges (user_id, badge_key, badge_name, description)
    VALUES (auth.uid(), _badge_key, _name, _desc)
    RETURNING * INTO _row;
  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.award_badge(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_badge(text) TO authenticated;

-- 2) direct_messages: ensure no receiver UPDATE policy exists. (Sender-only UPDATE remains.)
DROP POLICY IF EXISTS "Receiver can mark read" ON public.direct_messages;
DROP POLICY IF EXISTS "Receiver can update own dms" ON public.direct_messages;

-- 3) Realtime: replace LIKE-substring policies with anchored, token-bounded matches
--    so a topic that merely contains another user's UUID as a substring cannot pass.
DROP POLICY IF EXISTS "Users read own realtime topics" ON realtime.messages;
DROP POLICY IF EXISTS "Users write own realtime topics" ON realtime.messages;

CREATE POLICY "Users read own realtime topics"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    realtime.topic() IN ('community-presence','community-fr')
    OR realtime.topic() ~ ('(^|[^0-9a-fA-F-])' || (auth.uid())::text || '([^0-9a-fA-F-]|$)')
  );

CREATE POLICY "Users write own realtime topics"
  ON realtime.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    realtime.topic() IN ('community-presence','community-fr')
    OR realtime.topic() ~ ('(^|[^0-9a-fA-F-])' || (auth.uid())::text || '([^0-9a-fA-F-]|$)')
  );

-- 4) Revoke EXECUTE from PUBLIC/anon for every SECURITY DEFINER function in public schema.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT n.nspname, p.proname,
           pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC', r.nspname, r.proname, r.args);
    EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM anon',   r.nspname, r.proname, r.args);
    -- Grant to authenticated where it makes sense (handle_new_user trigger fn doesn't need any grant)
    IF r.proname <> 'handle_new_user' AND r.proname <> 'update_updated_at_column' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated', r.nspname, r.proname, r.args);
    END IF;
  END LOOP;
END $$;
