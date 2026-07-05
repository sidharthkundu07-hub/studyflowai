import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  difficulty: "easy" | "medium" | "hard";
  notes: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  status: "pending" | "completed" | "incomplete" | "review";
  difficulty: "easy" | "medium" | "hard";
  due_date: string | null;
  weightage: "low" | "medium" | "high";
  created_at: string;
}

export interface FocusSession {
  id: string;
  user_id: string;
  duration_minutes: number;
  session_date: string;
  created_at: string;
}

export interface Profile {
  id: string;
  user_id: string;
  exam_name: string | null;
  target_date: string | null;
  target_score: string | null;
  study_start_time: string | null;
  study_end_time: string | null;
  onboarding_complete: boolean;
  created_at: string;
  username?: string | null;
}

export const useStudyData = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [profileRes, subjectsRes, tasksRes, focusRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("subjects").select("*").eq("user_id", user.id).order("created_at"),
      supabase.from("tasks").select("*").eq("user_id", user.id).order("due_date"),
      supabase.from("focus_history").select("*").eq("user_id", user.id).order("session_date", { ascending: false }),
    ]);

    if (profileRes.data) setProfile(profileRes.data as unknown as Profile);
    if (subjectsRes.data) setSubjects(subjectsRes.data as unknown as Subject[]);
    if (tasksRes.data) setTasks(tasksRes.data as unknown as Task[]);
    if (focusRes.data) setFocusSessions(focusRes.data as unknown as FocusSession[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const updateTaskStatus = async (taskId: string, status: Task["status"]) => {
    await supabase.from("tasks").update({ status }).eq("id", taskId);
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status } : t));

    // Spaced repetition: only for non-review tasks becoming completed
    if (status === "completed") {
      const task = tasks.find(t => t.id === taskId);
      if (task && task.status !== "review") {
        const reviewDays = [1, 3, 7];
        const reviews = reviewDays.map(days => {
          const date = new Date();
          date.setDate(date.getDate() + days);
          return {
            user_id: user!.id,
            subject_id: task.subject_id,
            title: `Review: ${task.title}`,
            status: "review" as const,
            difficulty: task.difficulty,
            due_date: date.toISOString().split("T")[0],
            weightage: task.weightage,
          };
        });
        const { data } = await supabase.from("tasks").insert(reviews).select();
        if (data) setTasks(prev => [...prev, ...(data as unknown as Task[])]);
      }
    }
  };

  const deleteTask = async (taskId: string) => {
    await supabase.from("tasks").delete().eq("id", taskId);
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  const addFocusSession = async (minutes: number) => {
    if (!user) return;
    const today = new Date().toISOString().split("T")[0];
    const { data } = await supabase.from("focus_history").insert({
      user_id: user.id,
      duration_minutes: minutes,
      session_date: today,
    }).select().single();
    if (data) setFocusSessions(prev => [data, ...prev]);
  };

  const todayTasks = tasks.filter(t => {
    const today = new Date().toISOString().split("T")[0];
    return t.due_date === today;
  });

  const completedCount = tasks.filter(t => t.status === "completed").length;
  const totalTasks = tasks.filter(t => t.status !== "review").length;
  const progressPercent = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  // Study streak
  const getStreak = () => {
    if (focusSessions.length === 0) return 0;
    const dates = [...new Set(focusSessions.map(s => s.session_date))].sort().reverse();
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < dates.length; i++) {
      const expected = new Date(today);
      expected.setDate(expected.getDate() - i);
      if (dates[i] === expected.toISOString().split("T")[0]) {
        streak++;
      } else break;
    }
    return streak;
  };

  const addSubject = async (name: string, difficulty: "easy" | "medium" | "hard") => {
    if (!user) return;
    const { data, error } = await supabase.from("subjects").insert({
      user_id: user.id,
      name,
      difficulty,
    }).select().single();
    if (data) setSubjects(prev => [...prev, data as unknown as Subject]);
    return { data, error };
  };

  const deleteSubject = async (subjectId: string) => {
    await supabase.from("subjects").delete().eq("id", subjectId);
    setSubjects(prev => prev.filter(s => s.id !== subjectId));
  };

  return {
    profile, subjects, tasks, focusSessions, loading, fetchAll,
    updateTaskStatus, deleteTask, addFocusSession, todayTasks,
    progressPercent, streak: getStreak(), setProfile, setSubjects, setTasks,
    addSubject, deleteSubject,
  };
};
