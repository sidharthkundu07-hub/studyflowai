import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { flattenCompetitiveSubjects, getCompetitiveExamPreset } from "@/data/competitiveSyllabus";
import type { Database } from "@/integrations/supabase/types";

type CompetitiveProfile = Database["public"]["Tables"]["competitive_profiles"]["Row"];
type CompetitiveSyllabusItem = Database["public"]["Tables"]["competitive_syllabus_items"]["Row"];
type CompetitiveFocusSession = Database["public"]["Tables"]["competitive_focus_sessions"]["Row"];
type CompetitiveQuizAttempt = Database["public"]["Tables"]["competitive_quiz_attempts"]["Row"];
type CompetitiveBadge = Database["public"]["Tables"]["competitive_badges"]["Row"];

const todayIso = () => new Date().toISOString().split("T")[0];

export const useCompetitiveData = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<CompetitiveProfile | null>(null);
  const [syllabusItems, setSyllabusItems] = useState<CompetitiveSyllabusItem[]>([]);
  const [focusSessions, setFocusSessions] = useState<CompetitiveFocusSession[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<CompetitiveQuizAttempt[]>([]);
  const [badges, setBadges] = useState<CompetitiveBadge[]>([]);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [profileRes, syllabusRes, sessionsRes, attemptsRes, badgesRes] = await Promise.all([
      supabase.from("competitive_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("competitive_syllabus_items").select("*").eq("user_id", user.id).order("target_week").order("subject_name").order("chapter_name"),
      supabase.from("competitive_focus_sessions").select("*").eq("user_id", user.id).order("session_date", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("competitive_quiz_attempts").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("competitive_badges").select("*").eq("user_id", user.id).order("earned_at", { ascending: false }),
    ]);

    if (profileRes.data) setProfile(profileRes.data);
    else setProfile(null);
    setSyllabusItems((syllabusRes.data as CompetitiveSyllabusItem[]) || []);
    setFocusSessions((sessionsRes.data as CompetitiveFocusSession[]) || []);
    setQuizAttempts((attemptsRes.data as CompetitiveQuizAttempt[]) || []);
    setBadges((badgesRes.data as CompetitiveBadge[]) || []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const upsertProfile = useCallback(async (values: Database["public"]["Tables"]["competitive_profiles"]["Insert"]) => {
    const { data, error } = await supabase
      .from("competitive_profiles")
      .upsert(values, { onConflict: "user_id" })
      .select()
      .single();

    if (error) throw error;
    setProfile(data);
    return data;
  }, []);

  const replaceSyllabusWithPreset = useCallback(async (profileId: string, examType: string, weeksAvailable?: number) => {
    if (!user) return;
    const preset = getCompetitiveExamPreset(examType);
    if (!preset) return;

    await supabase.from("competitive_syllabus_items").delete().eq("user_id", user.id);

    const flat = flattenCompetitiveSubjects(preset.subjects);
    const totalWeeks = Math.max(1, weeksAvailable || Math.ceil(flat.length / 4));
    const rows = flat.map((item, index) => ({
      user_id: user.id,
      competitive_profile_id: profileId,
      subject_name: item.subjectName,
      chapter_name: item.chapterName,
      priority_level: index < 8 ? "high" : index < 18 ? "medium" : "low",
      difficulty_level: index % 4 === 0 ? "hard" : index % 2 === 0 ? "medium" : "easy",
      estimated_hours: index % 3 === 0 ? 2 : 1.5,
      status: "pending",
      completion_percent: 0,
      mastery_score: 0,
      target_week: Math.min(totalWeeks, Math.floor((index * totalWeeks) / Math.max(flat.length, 1)) + 1),
      target_day: null,
      notes: null,
    }));

    const { data, error } = await supabase.from("competitive_syllabus_items").insert(rows).select();
    if (error) throw error;
    setSyllabusItems((data as CompetitiveSyllabusItem[]) || []);
    return data;
  }, [user]);

  const clearAllCompetitive = useCallback(async () => {
    if (!user) return;
    await Promise.all([
      supabase.from("competitive_syllabus_items").delete().eq("user_id", user.id),
      supabase.from("competitive_focus_sessions").delete().eq("user_id", user.id),
      supabase.from("competitive_quiz_attempts").delete().eq("user_id", user.id),
      supabase.from("competitive_badges").delete().eq("user_id", user.id),
      supabase.from("competitive_profiles").delete().eq("user_id", user.id),
    ]);
    setProfile(null);
    setSyllabusItems([]);
    setFocusSessions([]);
    setQuizAttempts([]);
    setBadges([]);
  }, [user]);

  const updateQuizAttempt = useCallback(async (id: string, values: Database["public"]["Tables"]["competitive_quiz_attempts"]["Update"]) => {
    const { data, error } = await supabase.from("competitive_quiz_attempts").update(values).eq("id", id).select().single();
    if (error) throw error;
    setQuizAttempts((prev) => prev.map((item) => (item.id === id ? data : item)));
    return data;
  }, []);

  const deleteQuizAttempt = useCallback(async (id: string) => {
    const { error } = await supabase.from("competitive_quiz_attempts").delete().eq("id", id);
    if (error) throw error;
    setQuizAttempts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateSyllabusItem = useCallback(async (id: string, values: Database["public"]["Tables"]["competitive_syllabus_items"]["Update"]) => {
    const { data, error } = await supabase.from("competitive_syllabus_items").update(values).eq("id", id).select().single();
    if (error) throw error;
    setSyllabusItems((prev) => prev.map((item) => (item.id === id ? data : item)));
    return data;
  }, []);

  const addFocusSession = useCallback(async (values: Database["public"]["Tables"]["competitive_focus_sessions"]["Insert"]) => {
    const { data, error } = await supabase.from("competitive_focus_sessions").insert(values).select().single();
    if (error) throw error;
    setFocusSessions((prev) => [data, ...prev]);
    return data;
  }, []);

  const addQuizAttempt = useCallback(async (values: Database["public"]["Tables"]["competitive_quiz_attempts"]["Insert"]) => {
    const { data, error } = await supabase.from("competitive_quiz_attempts").insert(values).select().single();
    if (error) throw error;
    setQuizAttempts((prev) => [data, ...prev]);
    return data;
  }, []);

  const ensureBadge = useCallback(async (badge: Database["public"]["Tables"]["competitive_badges"]["Insert"]) => {
    const exists = badges.some((item) => item.badge_key === badge.badge_key);
    if (exists) return null;

    // Badges are now awarded server-side via a SECURITY DEFINER allowlisted RPC.
    const { data, error } = await (supabase.rpc as any)("award_badge", { _badge_key: badge.badge_key });
    if (error) throw error;
    if (data) setBadges((prev) => (prev.some((b) => b.badge_key === data.badge_key) ? prev : [data, ...prev]));
    return data;
  }, [badges]);

  const metrics = useMemo(() => {
    const totalChapters = syllabusItems.length;
    const completedChapters = syllabusItems.filter((item) => item.status === "completed").length;
    const today = todayIso();
    const goal = profile?.daily_topic_goal || 3;
    const completedToday = syllabusItems.filter(
      (item) => item.status === "completed" && (item.updated_at || "").startsWith(today),
    );
    const pendingItems = syllabusItems.filter((item) => item.status !== "completed");
    const slotsLeft = Math.max(0, goal - completedToday.length);
    const todayTargetItems = [...completedToday, ...pendingItems.slice(0, slotsLeft)];
    const todayTargetCompleted = completedToday.length;
    const focusMinutesToday = focusSessions
      .filter((session) => session.session_date === todayIso())
      .reduce((sum, session) => sum + session.duration_minutes, 0);
    const avgAccuracy = quizAttempts.length
      ? Math.round(quizAttempts.reduce((sum, attempt) => sum + attempt.accuracy_percent, 0) / quizAttempts.length)
      : 0;
    const weakSubject = (() => {
      if (quizAttempts.length === 0) return null;
      const grouped = quizAttempts.reduce<Record<string, { total: number; count: number }>>((acc, item) => {
        if (!acc[item.subject_name]) acc[item.subject_name] = { total: 0, count: 0 };
        acc[item.subject_name].total += item.accuracy_percent;
        acc[item.subject_name].count += 1;
        return acc;
      }, {});

      return Object.entries(grouped)
        .map(([subject, value]) => ({ subject, score: value.total / value.count }))
        .sort((a, b) => a.score - b.score)[0]?.subject ?? null;
    })();

    // Streak: consecutive days (ending today or yesterday) with at least one focus session
    const dayStrings = new Set(focusSessions.map((s) => s.session_date));
    let streak = 0;
    const cursor = new Date();
    if (!dayStrings.has(cursor.toISOString().split("T")[0])) cursor.setDate(cursor.getDate() - 1);
    while (dayStrings.has(cursor.toISOString().split("T")[0])) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    const totalQuestionsSolved = quizAttempts.reduce((sum, a) => sum + a.total_questions, 0);
    const strongSubject = (() => {
      if (quizAttempts.length === 0) return null;
      const grouped = quizAttempts.reduce<Record<string, { total: number; count: number }>>((acc, item) => {
        if (!acc[item.subject_name]) acc[item.subject_name] = { total: 0, count: 0 };
        acc[item.subject_name].total += item.accuracy_percent;
        acc[item.subject_name].count += 1;
        return acc;
      }, {});
      return Object.entries(grouped)
        .map(([subject, value]) => ({ subject, score: value.total / value.count }))
        .sort((a, b) => b.score - a.score)[0]?.subject ?? null;
    })();

    return {
      totalChapters,
      completedChapters,
      remainingChapters: Math.max(0, totalChapters - completedChapters),
      syllabusProgress: totalChapters ? Math.round((completedChapters / totalChapters) * 100) : 0,
      todayTargetItems,
      todayTargetCompleted,
      todayGoal: goal,
      focusMinutesToday,
      avgAccuracy,
      weakSubject,
      streak,
      totalQuestionsSolved,
      strongSubject,
    };
  }, [focusSessions, profile?.daily_topic_goal, quizAttempts, syllabusItems]);

  return {
    loading,
    profile,
    syllabusItems,
    focusSessions,
    quizAttempts,
    badges,
    metrics,
    fetchAll,
    upsertProfile,
    replaceSyllabusWithPreset,
    updateSyllabusItem,
    addFocusSession,
    addQuizAttempt,
    updateQuizAttempt,
    deleteQuizAttempt,
    ensureBadge,
    clearAllCompetitive,
  };
};