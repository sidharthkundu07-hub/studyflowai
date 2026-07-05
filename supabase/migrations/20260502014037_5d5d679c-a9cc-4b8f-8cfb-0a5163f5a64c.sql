DROP POLICY IF EXISTS "Users can view own competitive profile" ON public.competitive_profiles;
DROP POLICY IF EXISTS "Users can create own competitive profile" ON public.competitive_profiles;
DROP POLICY IF EXISTS "Users can update own competitive profile" ON public.competitive_profiles;
DROP POLICY IF EXISTS "Users can delete own competitive profile" ON public.competitive_profiles;

DROP POLICY IF EXISTS "Users can view own competitive syllabus" ON public.competitive_syllabus_items;
DROP POLICY IF EXISTS "Users can create own competitive syllabus" ON public.competitive_syllabus_items;
DROP POLICY IF EXISTS "Users can update own competitive syllabus" ON public.competitive_syllabus_items;
DROP POLICY IF EXISTS "Users can delete own competitive syllabus" ON public.competitive_syllabus_items;

DROP POLICY IF EXISTS "Users can view own competitive focus sessions" ON public.competitive_focus_sessions;
DROP POLICY IF EXISTS "Users can create own competitive focus sessions" ON public.competitive_focus_sessions;
DROP POLICY IF EXISTS "Users can update own competitive focus sessions" ON public.competitive_focus_sessions;
DROP POLICY IF EXISTS "Users can delete own competitive focus sessions" ON public.competitive_focus_sessions;

DROP POLICY IF EXISTS "Users can view own competitive quiz attempts" ON public.competitive_quiz_attempts;
DROP POLICY IF EXISTS "Users can create own competitive quiz attempts" ON public.competitive_quiz_attempts;
DROP POLICY IF EXISTS "Users can update own competitive quiz attempts" ON public.competitive_quiz_attempts;
DROP POLICY IF EXISTS "Users can delete own competitive quiz attempts" ON public.competitive_quiz_attempts;

DROP POLICY IF EXISTS "Users can view own competitive badges" ON public.competitive_badges;
DROP POLICY IF EXISTS "Users can create own competitive badges" ON public.competitive_badges;
DROP POLICY IF EXISTS "Users can update own competitive badges" ON public.competitive_badges;
DROP POLICY IF EXISTS "Users can delete own competitive badges" ON public.competitive_badges;

CREATE POLICY "Users can view own competitive profile"
ON public.competitive_profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive profile"
ON public.competitive_profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive profile"
ON public.competitive_profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive profile"
ON public.competitive_profiles
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive syllabus"
ON public.competitive_syllabus_items
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive syllabus"
ON public.competitive_syllabus_items
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive syllabus"
ON public.competitive_syllabus_items
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive syllabus"
ON public.competitive_syllabus_items
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive focus sessions"
ON public.competitive_focus_sessions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive focus sessions"
ON public.competitive_focus_sessions
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive focus sessions"
ON public.competitive_focus_sessions
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive focus sessions"
ON public.competitive_focus_sessions
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive badges"
ON public.competitive_badges
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive badges"
ON public.competitive_badges
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive badges"
ON public.competitive_badges
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive badges"
ON public.competitive_badges
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);