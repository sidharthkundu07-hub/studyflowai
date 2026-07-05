-- Add missing DELETE and UPDATE policies for focus_history
CREATE POLICY "Users can delete own focus history"
ON public.focus_history
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Users can update own focus history"
ON public.focus_history
FOR UPDATE
USING (auth.uid() = user_id);

-- Add missing UPDATE policy for question_papers
CREATE POLICY "Users can update own question papers"
ON public.question_papers
FOR UPDATE
USING (auth.uid() = user_id);

-- Add missing DELETE policy for profiles
CREATE POLICY "Users can delete own profile"
ON public.profiles
FOR DELETE
USING (auth.uid() = user_id);