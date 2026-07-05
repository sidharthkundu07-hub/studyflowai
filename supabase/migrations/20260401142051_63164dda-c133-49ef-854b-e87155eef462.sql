CREATE TABLE public.question_papers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  class_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  total_marks INTEGER NOT NULL,
  paper_data JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.question_papers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own question papers"
ON public.question_papers FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own question papers"
ON public.question_papers FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own question papers"
ON public.question_papers FOR DELETE
USING (auth.uid() = user_id);