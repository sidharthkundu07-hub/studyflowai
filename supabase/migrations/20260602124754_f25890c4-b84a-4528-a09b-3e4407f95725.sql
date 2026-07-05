
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;

DROP FUNCTION IF EXISTS public.get_usernames(uuid[]);
DROP FUNCTION IF EXISTS public.find_user_by_username(text);

CREATE FUNCTION public.get_usernames(_ids uuid[])
 RETURNS TABLE(user_id uuid, username text, display_name text, avatar_url text, last_seen_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT p.user_id, p.username, p.display_name, p.avatar_url, p.last_seen_at
  FROM public.profiles p
  WHERE p.user_id = ANY(_ids);
$function$;

CREATE FUNCTION public.find_user_by_username(_username text)
 RETURNS TABLE(user_id uuid, username text, display_name text, avatar_url text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT p.user_id, p.username, p.display_name, p.avatar_url
  FROM public.profiles p
  WHERE p.username IS NOT NULL AND lower(p.username) = lower(_username)
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.update_avatar_url(_url text)
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $function$
  UPDATE public.profiles SET avatar_url = NULLIF(trim(_url), '') WHERE user_id = auth.uid();
$function$;

REVOKE EXECUTE ON FUNCTION public.get_usernames(uuid[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.find_user_by_username(text) FROM public;
REVOKE EXECUTE ON FUNCTION public.update_avatar_url(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_usernames(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_user_by_username(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_avatar_url(text) TO authenticated;
