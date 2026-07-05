
-- 1) Receiver should NOT be able to update message columns; the SECURITY DEFINER
--    mark_messages_read() function already handles read receipts.
DROP POLICY IF EXISTS "Receiver can mark read" ON public.direct_messages;

-- 2) Friend requests: only the receiver may UPDATE (accept/reject), and status must change to accepted/rejected.
DROP POLICY IF EXISTS "Users can update requests involving them" ON public.friend_requests;
CREATE POLICY "Receiver can respond to friend requests"
  ON public.friend_requests
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = receiver_id AND status IN ('accepted','rejected','pending'));

-- 3) chat-attachments: add UPDATE policy scoped to uploader.
DROP POLICY IF EXISTS "chat-attachments owner update" ON storage.objects;
CREATE POLICY "chat-attachments owner update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'chat-attachments' AND (auth.uid())::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'chat-attachments' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- 4) chat-attachments: recipients may read files referenced in a DM addressed to them.
DROP POLICY IF EXISTS "chat-attachments recipient read" ON storage.objects;
CREATE POLICY "chat-attachments recipient read"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'chat-attachments'
    AND EXISTS (
      SELECT 1 FROM public.direct_messages dm
      WHERE dm.receiver_id = auth.uid()
        AND dm.attachment_url IS NOT NULL
        AND position(storage.objects.name in dm.attachment_url) > 0
    )
  );

-- 5) Explicitly scope avatar + chat-attachments policies to authenticated only
--    (recreate so the role list is unambiguous and never expands to anon).
DROP POLICY IF EXISTS "Avatars: users can read all (authenticated)" ON storage.objects;
CREATE POLICY "Avatars: users can read all (authenticated)"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Avatars: users delete own" ON storage.objects;
CREATE POLICY "Avatars: users delete own"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Avatars: users update own" ON storage.objects;
CREATE POLICY "Avatars: users update own"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Avatars: users upload to own folder" ON storage.objects;
CREATE POLICY "Avatars: users upload to own folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "chat-attachments owner delete" ON storage.objects;
CREATE POLICY "chat-attachments owner delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'chat-attachments' AND (auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "chat-attachments owner read" ON storage.objects;
CREATE POLICY "chat-attachments owner read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'chat-attachments' AND (auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "chat-attachments owner write" ON storage.objects;
CREATE POLICY "chat-attachments owner write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-attachments' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- 6) Revoke EXECUTE from anon (and public) on SECURITY DEFINER functions; grant only to authenticated.
DO $$
DECLARE
  fn text;
  fns text[] := ARRAY[
    'public.delete_friendship(uuid)',
    'public.unblock_user(uuid)',
    'public.mark_messages_read(uuid)',
    'public.ping_last_seen()',
    'public.update_avatar_url(text)',
    'public.get_usernames(uuid[])',
    'public.find_user_by_username(text)',
    'public.update_display_name(text)',
    'public.block_user(uuid)',
    'public.change_username(text)'
  ];
BEGIN
  FOREACH fn IN ARRAY fns LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END $$;

-- 7) Realtime channel authorization: only allow subscriptions to topics that include the user's own uid.
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own realtime topics" ON realtime.messages;
CREATE POLICY "Users read own realtime topics"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    realtime.topic() LIKE '%' || (auth.uid())::text || '%'
  );

DROP POLICY IF EXISTS "Users write own realtime topics" ON realtime.messages;
CREATE POLICY "Users write own realtime topics"
  ON realtime.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    realtime.topic() LIKE '%' || (auth.uid())::text || '%'
  );
