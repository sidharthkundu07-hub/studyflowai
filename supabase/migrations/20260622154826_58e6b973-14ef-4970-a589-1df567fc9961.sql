
ALTER TABLE public.direct_messages
  ADD COLUMN IF NOT EXISTS deleted_for_receiver boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.delete_dm_for_me(_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.direct_messages;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _row FROM public.direct_messages WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Message not found'; END IF;
  IF _row.sender_id = auth.uid() THEN
    UPDATE public.direct_messages SET deleted_for_sender = true WHERE id = _id;
  ELSIF _row.receiver_id = auth.uid() THEN
    UPDATE public.direct_messages SET deleted_for_receiver = true WHERE id = _id;
  ELSE
    RAISE EXCEPTION 'Not a participant';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_dm_for_me(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_dm_for_me(uuid) TO authenticated;
