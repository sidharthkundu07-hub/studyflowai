
-- ============================================================
-- 1. PROFILES: display name + username cooldown + last seen
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS username_changed_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz DEFAULT now();

-- Case-insensitive uniqueness for usernames
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uniq
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

-- ============================================================
-- 2. DIRECT_MESSAGES: read receipts, soft delete, edit, attachments
-- ============================================================
ALTER TABLE public.direct_messages
  ADD COLUMN IF NOT EXISTS read_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_for_sender boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_for_everyone boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS attachment_url text,
  ADD COLUMN IF NOT EXISTS attachment_type text,
  ADD COLUMN IF NOT EXISTS attachment_name text;

-- Allow content to be empty when there is an attachment
ALTER TABLE public.direct_messages
  ALTER COLUMN content DROP NOT NULL;

-- Allow sender to UPDATE their own messages (edit / soft delete / mark deleted-for-everyone)
DROP POLICY IF EXISTS "Sender can update own dms" ON public.direct_messages;
CREATE POLICY "Sender can update own dms"
  ON public.direct_messages
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = sender_id)
  WITH CHECK (auth.uid() = sender_id);

-- Receiver can update read_at on their incoming messages
DROP POLICY IF EXISTS "Receiver can mark read" ON public.direct_messages;
CREATE POLICY "Receiver can mark read"
  ON public.direct_messages
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = receiver_id);

-- ============================================================
-- 3. BLOCKED USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.blocked_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id)
);

GRANT SELECT, INSERT, DELETE ON public.blocked_users TO authenticated;
GRANT ALL ON public.blocked_users TO service_role;

ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see their own blocks"
  ON public.blocked_users FOR SELECT TO authenticated
  USING (auth.uid() = blocker_id);

CREATE POLICY "Users can create their own blocks"
  ON public.blocked_users FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = blocker_id);

CREATE POLICY "Users can remove their own blocks"
  ON public.blocked_users FOR DELETE TO authenticated
  USING (auth.uid() = blocker_id);

-- ============================================================
-- 4. TYPING INDICATORS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.typing_indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  peer_id uuid NOT NULL,
  is_typing boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, peer_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.typing_indicators TO authenticated;
GRANT ALL ON public.typing_indicators TO service_role;

ALTER TABLE public.typing_indicators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see typing for their convos"
  ON public.typing_indicators FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = peer_id);

CREATE POLICY "Users can set their own typing"
  ON public.typing_indicators FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own typing"
  ON public.typing_indicators FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own typing"
  ON public.typing_indicators FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Add to realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.typing_indicators;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;

-- ============================================================
-- 5. HARDEN SECURITY DEFINER FUNCTIONS (fix linter)
-- ============================================================
-- Drop and recreate with locked-down search_path and explicit grants

DROP FUNCTION IF EXISTS public.get_usernames(uuid[]);
CREATE FUNCTION public.get_usernames(_ids uuid[])
RETURNS TABLE(user_id uuid, username text, display_name text, last_seen_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.user_id, p.username, p.display_name, p.last_seen_at
  FROM public.profiles p
  WHERE p.user_id = ANY(_ids);
$$;
REVOKE EXECUTE ON FUNCTION public.get_usernames(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_usernames(uuid[]) TO authenticated;

DROP FUNCTION IF EXISTS public.find_user_by_username(text);
CREATE FUNCTION public.find_user_by_username(_username text)
RETURNS TABLE(user_id uuid, username text, display_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.user_id, p.username, p.display_name
  FROM public.profiles p
  WHERE p.username IS NOT NULL
    AND lower(p.username) = lower(_username)
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.find_user_by_username(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_user_by_username(text) TO authenticated;

-- Re-create handle_new_user with locked search_path
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

-- Re-create update_updated_at_column with locked search_path
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================
-- 6. NEW HELPER FUNCTIONS for community
-- ============================================================
CREATE OR REPLACE FUNCTION public.change_username(_new text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prev_changed timestamptz;
  v_existing uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _new IS NULL OR length(trim(_new)) < 3 OR length(trim(_new)) > 20 THEN
    RAISE EXCEPTION 'Username must be 3-20 characters';
  END IF;
  IF _new !~ '^[A-Za-z0-9_]+$' THEN
    RAISE EXCEPTION 'Username may contain only letters, numbers, underscore';
  END IF;

  SELECT username_changed_at INTO v_prev_changed
    FROM public.profiles WHERE user_id = auth.uid();

  IF v_prev_changed IS NOT NULL AND v_prev_changed > now() - interval '7 days' THEN
    RAISE EXCEPTION 'You can change your User ID again on %', to_char(v_prev_changed + interval '7 days', 'Mon DD, HH24:MI');
  END IF;

  SELECT user_id INTO v_existing FROM public.profiles
    WHERE lower(username) = lower(_new) AND user_id <> auth.uid() LIMIT 1;
  IF v_existing IS NOT NULL THEN
    RAISE EXCEPTION 'That User ID is already taken';
  END IF;

  UPDATE public.profiles
    SET username = _new,
        username_changed_at = CASE WHEN username IS NULL THEN NULL ELSE now() END
    WHERE user_id = auth.uid();
  RETURN _new;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.change_username(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_username(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_display_name(_new text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.profiles
    SET display_name = NULLIF(trim(_new), '')
    WHERE user_id = auth.uid();
$$;
REVOKE EXECUTE ON FUNCTION public.update_display_name(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_display_name(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_friendship(_other uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.friend_requests
   WHERE (sender_id = auth.uid() AND receiver_id = _other)
      OR (sender_id = _other AND receiver_id = auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.delete_friendship(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_friendship(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.block_user(_other uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR _other IS NULL OR _other = auth.uid() THEN
    RAISE EXCEPTION 'Invalid block';
  END IF;
  INSERT INTO public.blocked_users (blocker_id, blocked_id)
    VALUES (auth.uid(), _other)
    ON CONFLICT DO NOTHING;
  -- remove any friendship in either direction
  DELETE FROM public.friend_requests
   WHERE (sender_id = auth.uid() AND receiver_id = _other)
      OR (sender_id = _other AND receiver_id = auth.uid());
END;
$$;
REVOKE EXECUTE ON FUNCTION public.block_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.block_user(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.unblock_user(_other uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.blocked_users
   WHERE blocker_id = auth.uid() AND blocked_id = _other;
$$;
REVOKE EXECUTE ON FUNCTION public.unblock_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unblock_user(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_messages_read(_other uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.direct_messages
     SET read_at = now()
   WHERE receiver_id = auth.uid()
     AND sender_id = _other
     AND read_at IS NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.mark_messages_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.ping_last_seen()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.profiles
     SET last_seen_at = now()
   WHERE user_id = auth.uid();
$$;
REVOKE EXECUTE ON FUNCTION public.ping_last_seen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ping_last_seen() TO authenticated;

-- ============================================================
-- 7. STORAGE BUCKET for chat attachments
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
  VALUES ('chat-attachments', 'chat-attachments', false)
  ON CONFLICT (id) DO NOTHING;

-- Each user can read/write only inside their own folder ({userId}/...)
CREATE POLICY "chat-attachments owner read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-attachments'
         AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "chat-attachments owner write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-attachments'
              AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "chat-attachments owner delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'chat-attachments'
         AND auth.uid()::text = (storage.foldername(name))[1]);
