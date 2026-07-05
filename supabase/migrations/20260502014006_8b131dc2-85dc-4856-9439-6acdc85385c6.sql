CREATE TABLE public.competitive_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  exam_type TEXT NOT NULL DEFAULT 'JEE',
  custom_exam_name TEXT,
  target_date DATE,
  daily_study_hours NUMERIC(4,1) NOT NULL DEFAULT 6,
  daily_topic_goal INTEGER NOT NULL DEFAULT 3,
  roadmap_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  syllabus_source TEXT NOT NULL DEFAULT 'preset',
  pressure_level TEXT NOT NULL DEFAULT 'on_track',
  recovery_plan TEXT,
  ai_insights JSONB NOT NULL DEFAULT '[]'::jsonb,
  quick_focus_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.competitive_syllabus_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  competitive_profile_id UUID NOT NULL REFERENCES public.competitive_profiles(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  chapter_name TEXT NOT NULL,
  priority_level TEXT NOT NULL DEFAULT 'medium',
  difficulty_level TEXT NOT NULL DEFAULT 'medium',
  estimated_hours NUMERIC(5,1) NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  completion_percent INTEGER NOT NULL DEFAULT 0,
  mastery_score INTEGER NOT NULL DEFAULT 0,
  target_week INTEGER,
  target_day DATE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.competitive_focus_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  competitive_profile_id UUID REFERENCES public.competitive_profiles(id) ON DELETE SET NULL,
  subject_name TEXT,
  topic_name TEXT,
  mode TEXT NOT NULL DEFAULT 'deep_focus',
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  target_minutes INTEGER NOT NULL DEFAULT 25,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  completed BOOLEAN NOT NULL DEFAULT false,
  distraction_free BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.competitive_quiz_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  competitive_profile_id UUID REFERENCES public.competitive_profiles(id) ON DELETE SET NULL,
  subject_name TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  difficulty_level TEXT NOT NULL DEFAULT 'medium',
  total_questions INTEGER NOT NULL DEFAULT 10,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  accuracy_percent INTEGER NOT NULL DEFAULT 0,
  time_spent_minutes INTEGER NOT NULL DEFAULT 0,
  speed_rating TEXT NOT NULL DEFAULT 'steady',
  suggestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  weak_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.competitive_badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  badge_key TEXT NOT NULL,
  badge_name TEXT NOT NULL,
  description TEXT NOT NULL,
  earned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (user_id, badge_key)
);

ALTER TABLE public.competitive_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_syllabus_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own competitive profile"
ON public.competitive_profiles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive profile"
ON public.competitive_profiles
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive profile"
ON public.competitive_profiles
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive profile"
ON public.competitive_profiles
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive syllabus"
ON public.competitive_syllabus_items
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive syllabus"
ON public.competitive_syllabus_items
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive syllabus"
ON public.competitive_syllabus_items
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive syllabus"
ON public.competitive_syllabus_items
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive focus sessions"
ON public.competitive_focus_sessions
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive focus sessions"
ON public.competitive_focus_sessions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive focus sessions"
ON public.competitive_focus_sessions
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive focus sessions"
ON public.competitive_focus_sessions
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive quiz attempts"
ON public.competitive_quiz_attempts
FOR DELETE
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own competitive badges"
ON public.competitive_badges
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create own competitive badges"
ON public.competitive_badges
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own competitive badges"
ON public.competitive_badges
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own competitive badges"
ON public.competitive_badges
FOR DELETE
USING (auth.uid() = user_id);

CREATE INDEX idx_competitive_profiles_user_id ON public.competitive_profiles(user_id);
CREATE INDEX idx_competitive_syllabus_items_user_profile ON public.competitive_syllabus_items(user_id, competitive_profile_id);
CREATE INDEX idx_competitive_syllabus_items_status ON public.competitive_syllabus_items(user_id, status);
CREATE INDEX idx_competitive_focus_sessions_user_date ON public.competitive_focus_sessions(user_id, session_date DESC);
CREATE INDEX idx_competitive_quiz_attempts_user_created ON public.competitive_quiz_attempts(user_id, created_at DESC);
CREATE INDEX idx_competitive_badges_user_earned ON public.competitive_badges(user_id, earned_at DESC);

CREATE TRIGGER update_competitive_profiles_updated_at
BEFORE UPDATE ON public.competitive_profiles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_competitive_syllabus_items_updated_at
BEFORE UPDATE ON public.competitive_syllabus_items
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();