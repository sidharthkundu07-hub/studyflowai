import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy, Target, Calendar, Flame, Brain, Zap, AlertTriangle, CheckCircle2, Circle,
  Loader2, BookOpen, TrendingUp, Award, Sparkles, Plus, Play, X, Pencil, Trash2,
  Maximize2, Minimize2, Coffee, Pause, RefreshCw, Rocket, Crown, Medal, Shuffle, History, Activity,
  MessageSquareHeart, Volume2, VolumeX, Download, Timer, BarChart3, CalendarClock,
} from "lucide-react";
import { format, differenceInDays, parseISO, addDays } from "date-fns";
import jsPDF from "jspdf";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCompetitiveData } from "@/hooks/useCompetitiveData";
import { COMPETITIVE_EXAM_PRESETS, getCompetitiveExamPreset } from "@/data/competitiveSyllabus";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow } from "@/hooks/useTutorial";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const tutorialSteps: TutorialStep[] = [
  { target: "comp-header", title: "Competitive Focus", description: "Your serious exam-prep cockpit — set a goal, follow an AI roadmap, lock in deep focus and beat your targets.", position: "bottom" },
  { target: "comp-goal", title: "Goal Setup", description: "Pick JEE / NEET / UPSC for an instant syllabus, or 'Custom' for any other exam. Roadmap auto-fits your remaining days.", position: "bottom" },
  { target: "comp-today", title: "Today's Target", description: "Your daily kill-list — based on chapters/day goal. Tick them off to keep momentum.", position: "bottom", highlight: "arrow" },
  { target: "comp-roadmap", title: "Smart Roadmap", description: "Chapters auto-distributed across your remaining weeks. Mark them as you master each one.", position: "top" },
  { target: "comp-focus", title: "Deep Focus", description: "Distraction-free 25 / 50 min sessions with break reminders. Tap fullscreen to truly lock in.", position: "top" },
  { target: "comp-practice", title: "Smart Practice", description: "Log practice attempts, see weak areas, edit/delete anytime.", position: "top", highlight: "arrow" },
];

type ExamKey = "JEE" | "NEET" | "UPSC" | "Custom";
const FOCUS_DURATIONS = [25, 50] as const;
const BREAK_MINUTES = 5;

const Competitive = () => {
  const { user } = useAuth();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-competitive");
  const {
    loading, profile, syllabusItems, focusSessions, quizAttempts, badges, metrics,
    upsertProfile, replaceSyllabusWithPreset, updateSyllabusItem, addFocusSession,
    addQuizAttempt, updateQuizAttempt, deleteQuizAttempt, ensureBadge, fetchAll, clearAllCompetitive,
  } = useCompetitiveData();

  // Goal setup
  const [examType, setExamType] = useState<ExamKey>("JEE");
  const [customExamName, setCustomExamName] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [dailyHours, setDailyHours] = useState(6);
  const [dailyTopicGoal, setDailyTopicGoal] = useState(3);
  const [savingGoal, setSavingGoal] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);

  useEffect(() => {
    if (profile) {
      setExamType((profile.exam_type as ExamKey) || "JEE");
      setCustomExamName(profile.custom_exam_name || "");
      setTargetDate(profile.target_date || "");
      setDailyHours(Number(profile.daily_study_hours) || 6);
      setDailyTopicGoal(profile.daily_topic_goal || 3);
    }
  }, [profile]);

  const daysLeft = useMemo(() => {
    if (!targetDate) return null;
    try { return Math.max(0, differenceInDays(parseISO(targetDate), new Date())); } catch { return null; }
  }, [targetDate]);

  const weeksLeft = daysLeft ? Math.max(1, Math.ceil(daysLeft / 7)) : null;

  const pressure: "on_track" | "stretch" | "behind" = useMemo(() => {
    if (!daysLeft) return "on_track";
    const remaining = metrics.remainingChapters;
    if (remaining === 0) return "on_track";
    const chaptersPerDay = remaining / Math.max(daysLeft, 1);
    if (chaptersPerDay > 1.5) return "behind";
    if (chaptersPerDay > 0.7) return "stretch";
    return "on_track";
  }, [daysLeft, metrics.remainingChapters]);

  const recoveryPlan = useMemo(() => {
    if (pressure === "on_track" || !daysLeft) return null;
    const need = Math.ceil(metrics.remainingChapters / Math.max(daysLeft, 1));
    return `Hit ${need} chapters/day + ${Math.max(dailyHours, need)} focus hrs to recover.`;
  }, [pressure, daysLeft, metrics.remainingChapters, dailyHours]);

  const handleSaveGoal = async (useAi = false) => {
    if (!user) return;
    setSavingGoal(true);
    try {
      const saved = await upsertProfile({
        user_id: user.id,
        exam_type: examType,
        custom_exam_name: examType === "Custom" ? customExamName : null,
        target_date: targetDate || null,
        daily_study_hours: dailyHours,
        daily_topic_goal: dailyTopicGoal,
        syllabus_source: examType === "Custom" ? "ai" : "preset",
        pressure_level: pressure,
      });

      if (saved && examType !== "Custom") {
        await replaceSyllabusWithPreset(saved.id, examType, weeksLeft || undefined);
        toast.success(`${examType} roadmap loaded across ${weeksLeft || "?"} weeks.`);
      } else if (saved && examType === "Custom" && useAi) {
        await generateAiSyllabus(saved.id);
      } else {
        toast.success("Goal saved!");
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to save goal");
    } finally {
      setSavingGoal(false);
    }
  };

  const generateAiSyllabus = async (profileId: string) => {
    if (!customExamName.trim()) { toast.error("Enter a custom exam name first."); return; }
    setGeneratingAi(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-competitive-syllabus", {
        body: { examName: customExamName, targetDate, dailyHours },
      });
      if (error) throw error;
      const subjects: { subjectName: string; chapters: string[] }[] = data?.subjects || [];
      if (!subjects.length) throw new Error("AI returned no chapters");

      await supabase.from("competitive_syllabus_items").delete().eq("user_id", user!.id);
      const flat = subjects.flatMap((s) => s.chapters.map((ch) => ({ subjectName: s.subjectName, chapterName: ch })));
      const totalWeeks = Math.max(1, weeksLeft || Math.ceil(flat.length / 4));
      const rows = flat.map((item, index) => ({
        user_id: user!.id,
        competitive_profile_id: profileId,
        subject_name: item.subjectName,
        chapter_name: item.chapterName,
        priority_level: index < 8 ? "high" : index < 18 ? "medium" : "low",
        difficulty_level: index % 4 === 0 ? "hard" : index % 2 === 0 ? "medium" : "easy",
        estimated_hours: 1.5,
        target_week: Math.min(totalWeeks, Math.floor((index * totalWeeks) / Math.max(flat.length, 1)) + 1),
      }));
      await supabase.from("competitive_syllabus_items").insert(rows);
      await fetchAll();
      toast.success(`AI built a roadmap with ${rows.length} chapters across ${totalWeeks} weeks!`);
    } catch (e: any) {
      toast.error(e.message || "AI generation failed.");
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllCompetitive();
      setTargetDate(""); setCustomExamName(""); setExamType("JEE");
      toast.success("Competitive data cleared.");
    } catch (e: any) { toast.error(e.message || "Failed to clear"); }
  };

  // Roadmap interactions
  const toggleChapter = async (id: string, currentStatus: string) => {
    const next = currentStatus === "completed" ? "pending" : "completed";
    await updateSyllabusItem(id, { status: next, completion_percent: next === "completed" ? 100 : 0 });
    if (next === "completed") {
      const newCompleted = metrics.completedChapters + 1;
      if (newCompleted === 1) await ensureBadge({ user_id: user!.id, badge_key: "first_chapter", badge_name: "First Conquest", description: "Mastered your first chapter" });
      if (newCompleted === 10) await ensureBadge({ user_id: user!.id, badge_key: "ten_chapters", badge_name: "Decathlon", description: "10 chapters completed" });
      if (newCompleted === 50) await ensureBadge({ user_id: user!.id, badge_key: "fifty_chapters", badge_name: "Half Centurion", description: "50 chapters down" });
    }
  };

  // Deep focus state
  const [focusSubject, setFocusSubject] = useState("");
  const [focusTopic, setFocusTopic] = useState("");
  const [focusDuration, setFocusDuration] = useState<number>(25);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusEndAt, setFocusEndAt] = useState<number | null>(null);
  const [focusRemaining, setFocusRemaining] = useState(0);
  const [focusFullscreen, setFocusFullscreen] = useState(false);
  const [onBreak, setOnBreak] = useState(false);

  useEffect(() => {
    if (!focusRunning || !focusEndAt) return;
    const tick = () => {
      const remaining = Math.max(0, Math.round((focusEndAt - Date.now()) / 1000));
      setFocusRemaining(remaining);
      if (remaining <= 0) { onBreak ? endBreak() : finishFocus(true); }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRunning, focusEndAt, onBreak]);

  const startFocus = (fs = false) => {
    if (!focusSubject.trim()) { toast.error("Pick a subject first"); return; }
    setOnBreak(false);
    setFocusRunning(true);
    setFocusEndAt(Date.now() + focusDuration * 60 * 1000);
    setFocusRemaining(focusDuration * 60);
    if (fs) setFocusFullscreen(true);
    toast.success(`Deep focus started — ${focusDuration} min`);
  };

  const finishFocus = async (completed: boolean) => {
    setFocusRunning(false);
    setFocusEndAt(null);
    if (!user) return;
    const minutes = completed ? focusDuration : Math.max(1, focusDuration - Math.ceil(focusRemaining / 60));
    await addFocusSession({
      user_id: user.id,
      competitive_profile_id: profile?.id,
      subject_name: focusSubject,
      topic_name: focusTopic || null,
      duration_minutes: minutes,
      target_minutes: focusDuration,
      completed,
      mode: "deep_focus",
    });
    if (completed) {
      toast.success(`+${minutes} min logged!`);
      const total = metrics.focusMinutesToday + minutes;
      if (total >= 120) await ensureBadge({ user_id: user.id, badge_key: "two_hour_focus", badge_name: "Deep Diver", description: "120+ minutes of focus in a day" });
      // start break
      setOnBreak(true);
      setFocusRunning(true);
      setFocusEndAt(Date.now() + BREAK_MINUTES * 60 * 1000);
      setFocusRemaining(BREAK_MINUTES * 60);
      toast.info(`Break time! ${BREAK_MINUTES} min.`);
    } else toast.info("Session ended early — partial progress saved.");
  };

  const endBreak = () => {
    setOnBreak(false);
    setFocusRunning(false);
    setFocusEndAt(null);
    setFocusFullscreen(false);
    toast.success("Break done — ready for another session?");
  };

  // Smart Practice
  const [practiceSubject, setPracticeSubject] = useState("");
  const [practiceTopic, setPracticeTopic] = useState("");
  const [practiceTotal, setPracticeTotal] = useState(10);
  const [practiceCorrect, setPracticeCorrect] = useState(8);
  const [practiceTime, setPracticeTime] = useState(15);
  const [practiceDifficulty, setPracticeDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetPracticeForm = () => {
    setEditingId(null); setPracticeSubject(""); setPracticeTopic("");
    setPracticeTotal(10); setPracticeCorrect(8); setPracticeTime(15); setPracticeDifficulty("medium");
  };

  const logPractice = async () => {
    if (!user || !practiceSubject.trim() || !practiceTopic.trim()) {
      toast.error("Fill subject and topic"); return;
    }
    if (practiceCorrect > practiceTotal) { toast.error("Correct > total"); return; }
    const accuracy = Math.round((practiceCorrect / practiceTotal) * 100);
    const speed = practiceTime / practiceTotal < 1 ? "fast" : practiceTime / practiceTotal < 2 ? "steady" : "slow";
    const payload = {
      subject_name: practiceSubject, topic_name: practiceTopic,
      total_questions: practiceTotal, correct_answers: practiceCorrect,
      accuracy_percent: accuracy, time_spent_minutes: practiceTime,
      speed_rating: speed, difficulty_level: practiceDifficulty,
      weak_areas: accuracy < 60 ? [practiceTopic] : [],
    };
    if (editingId) {
      await updateQuizAttempt(editingId, payload);
      toast.success("Practice updated.");
    } else {
      await addQuizAttempt({ user_id: user.id, competitive_profile_id: profile?.id, ...payload });
      toast.success(`Logged — ${accuracy}% accuracy.`);
    }
    if (accuracy >= 90) await ensureBadge({ user_id: user!.id, badge_key: "sharpshooter", badge_name: "Sharpshooter", description: "90%+ accuracy" });
    if (metrics.totalQuestionsSolved + practiceTotal >= 100)
      await ensureBadge({ user_id: user!.id, badge_key: "century_q", badge_name: "Century Solver", description: "100 questions solved" });
    resetPracticeForm();
  };

  const startEditAttempt = (a: any) => {
    setEditingId(a.id);
    setPracticeSubject(a.subject_name); setPracticeTopic(a.topic_name);
    setPracticeTotal(a.total_questions); setPracticeCorrect(a.correct_answers);
    setPracticeTime(a.time_spent_minutes); setPracticeDifficulty(a.difficulty_level || "medium");
  };

  // streak badge effect
  useEffect(() => {
    if (!user) return;
    if (metrics.streak >= 5) ensureBadge({ user_id: user.id, badge_key: "streak_5", badge_name: "5-Day Streak", description: "5 consecutive focus days" });
    if (metrics.streak >= 14) ensureBadge({ user_id: user.id, badge_key: "streak_14", badge_name: "Iron Will", description: "14-day focus streak" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metrics.streak]);

  const presetSubjects = examType === "Custom" ? [] : getCompetitiveExamPreset(examType)?.subjects || [];

  // Subjects available for dropdowns: from current syllabus (so works for AI/Custom too), fallback to preset
  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    syllabusItems.forEach((i) => set.add(i.subject_name));
    if (set.size === 0) presetSubjects.forEach((s) => set.add(s.subjectName));
    return Array.from(set);
  }, [syllabusItems, presetSubjects]);

  const topicsForSubject = (subject: string) =>
    Array.from(new Set(syllabusItems.filter((i) => i.subject_name === subject).map((i) => i.chapter_name)));

  // Reshuffle: rotate today's pending picks
  const [reshuffleSeed, setReshuffleSeed] = useState(0);
  const todayDisplay = useMemo(() => {
    if (!reshuffleSeed) return metrics.todayTargetItems;
    const completed = metrics.todayTargetItems.filter((i) => i.status === "completed");
    const pendingPool = syllabusItems.filter((i) => i.status !== "completed");
    const slots = Math.max(0, (metrics.todayGoal ?? 3) - completed.length);
    const rotated = pendingPool.slice(reshuffleSeed % Math.max(pendingPool.length, 1))
      .concat(pendingPool.slice(0, reshuffleSeed % Math.max(pendingPool.length, 1)));
    return [...completed, ...rotated.slice(0, slots)];
  }, [reshuffleSeed, metrics.todayTargetItems, metrics.todayGoal, syllabusItems]);

  // 7-day focus heatmap
  const focusByDay = useMemo(() => {
    const map: Record<string, number> = {};
    focusSessions.forEach((s) => { map[s.session_date] = (map[s.session_date] || 0) + s.duration_minutes; });
    const days: { date: string; minutes: number; label: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      days.push({ date: key, minutes: map[key] || 0, label: format(d, "EEE") });
    }
    return days;
  }, [focusSessions]);
  const maxFocus = Math.max(60, ...focusByDay.map((d) => d.minutes));

  // Revision queue: chapters with weak quiz attempts (<60%) that aren't completed
  const revisionQueue = useMemo(() => {
    const weak = new Set(
      quizAttempts.filter((a) => a.accuracy_percent < 60).map((a) => `${a.subject_name}::${a.topic_name}`),
    );
    return syllabusItems.filter(
      (i) => i.status !== "completed" && weak.has(`${i.subject_name}::${i.chapter_name}`),
    ).slice(0, 6);
  }, [quizAttempts, syllabusItems]);

  // --- Subject Mastery (from quiz attempts) ---
  const subjectMastery = useMemo(() => {
    const grouped: Record<string, { sum: number; n: number }> = {};
    quizAttempts.forEach((a) => {
      if (!grouped[a.subject_name]) grouped[a.subject_name] = { sum: 0, n: 0 };
      grouped[a.subject_name].sum += a.accuracy_percent;
      grouped[a.subject_name].n += 1;
    });
    return Object.entries(grouped)
      .map(([subject, v]) => ({ subject, score: Math.round(v.sum / v.n), attempts: v.n }))
      .sort((a, b) => b.score - a.score);
  }, [quizAttempts]);

  // --- Burn-down chart: ideal vs actual chapters remaining over time ---
  const burnDown = useMemo(() => {
    if (!profile?.target_date || metrics.totalChapters === 0) return null;
    const start = profile.created_at ? parseISO(profile.created_at) : new Date();
    const end = parseISO(profile.target_date);
    const totalDays = Math.max(1, differenceInDays(end, start));
    const elapsed = Math.max(0, Math.min(totalDays, differenceInDays(new Date(), start)));
    const idealRemaining = Math.round(metrics.totalChapters * (1 - elapsed / totalDays));
    const actualRemaining = metrics.remainingChapters;
    const onPace = actualRemaining <= idealRemaining;
    return { totalDays, elapsed, idealRemaining, actualRemaining, onPace, total: metrics.totalChapters };
  }, [profile?.target_date, profile?.created_at, metrics.totalChapters, metrics.remainingChapters]);

  // --- Smart Coach: rule-based daily insight ---
  const coachInsight = useMemo(() => {
    const tips: { tone: "warn" | "info" | "good"; text: string }[] = [];
    if (pressure === "behind") tips.push({ tone: "warn", text: `You're behind pace. Push ${Math.ceil((metrics.remainingChapters / Math.max(daysLeft || 1, 1)))} chapters/day to recover.` });
    if (metrics.focusMinutesToday < 60 && profile) tips.push({ tone: "info", text: `Only ${metrics.focusMinutesToday}m focus today — aim for ${Math.round(Number(profile.daily_study_hours) * 60)}m.` });
    if (metrics.weakSubject) tips.push({ tone: "warn", text: `Revise "${metrics.weakSubject}" — your accuracy is dragging here.` });
    if (metrics.streak >= 3) tips.push({ tone: "good", text: `🔥 ${metrics.streak}-day streak — don't break it tonight!` });
    if (subjectMastery[0]?.score >= 85) tips.push({ tone: "good", text: `Mastery in ${subjectMastery[0].subject} (${subjectMastery[0].score}%). Time to attack tougher chapters.` });
    if (tips.length === 0) tips.push({ tone: "info", text: "Set a goal, log a focus session, and run a practice attempt to unlock personalized coaching." });
    return tips.slice(0, 3);
  }, [pressure, metrics, daysLeft, profile, subjectMastery]);

  // --- Mock test countdown (stored in roadmap_summary jsonb) ---
  const mockTestDate: string | null = (profile?.roadmap_summary as any)?.mockTestDate || null;
  const [mockInput, setMockInput] = useState<string>("");
  useEffect(() => { setMockInput(mockTestDate || ""); }, [mockTestDate]);
  const mockDaysLeft = mockTestDate ? Math.max(0, differenceInDays(parseISO(mockTestDate), new Date())) : null;
  const saveMockDate = async () => {
    if (!user || !profile) return;
    try {
      await upsertProfile({
        user_id: user.id,
        exam_type: profile.exam_type,
        roadmap_summary: { ...(profile.roadmap_summary as any || {}), mockTestDate: mockInput || null },
      } as any);
      toast.success(mockInput ? "Mock test scheduled." : "Mock test cleared.");
    } catch (e: any) { toast.error(e.message || "Failed"); }
  };

  // --- Ambient focus sound (brown noise via WebAudio) ---
  const [ambientOn, setAmbientOn] = useState(false);
  const audioRef = useRef<{ ctx: AudioContext; src: AudioBufferSourceNode; gain: GainNode } | null>(null);
  const startAmbient = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const bufferSize = 2 * ctx.sampleRate;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const gain = ctx.createGain(); gain.gain.value = 0.15;
      src.connect(gain).connect(ctx.destination); src.start(0);
      audioRef.current = { ctx, src, gain };
      setAmbientOn(true);
    } catch { toast.error("Audio not supported"); }
  };
  const stopAmbient = () => {
    try { audioRef.current?.src.stop(); audioRef.current?.ctx.close(); } catch {}
    audioRef.current = null; setAmbientOn(false);
  };
  useEffect(() => () => stopAmbient(), []);
  useEffect(() => { if (!focusRunning && ambientOn) stopAmbient(); }, [focusRunning, ambientOn]);

  // --- Export progress as a NEON dark-mode PDF report ---
  const exportProgress = () => {
    try {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const W = doc.internal.pageSize.getWidth();
      const H = doc.internal.pageSize.getHeight();

      // ---------- Neon palette ----------
      const BG: [number, number, number] = [5, 6, 15];
      const CARD: [number, number, number] = [18, 14, 38];
      const CYAN: [number, number, number] = [0, 229, 255];
      const MAGENTA: [number, number, number] = [255, 0, 229];
      const LIME: [number, number, number] = [163, 255, 18];
      const ORANGE: [number, number, number] = [255, 122, 0];
      const MUTED: [number, number, number] = [170, 170, 200];
      const WHITE: [number, number, number] = [240, 240, 255];

      const examLabel = profile?.exam_type === "Custom" ? (profile?.custom_exam_name || "Custom Exam") : (profile?.exam_type || "Competitive Exam");
      const totalFocus = focusByDay.reduce((s, d) => s + d.minutes, 0);

      let pageNum = 0;
      const startPage = () => {
        if (pageNum > 0) doc.addPage();
        pageNum++;
        // background
        doc.setFillColor(BG[0], BG[1], BG[2]);
        doc.rect(0, 0, W, H, "F");
        // top neon bar
        doc.setFillColor(CYAN[0], CYAN[1], CYAN[2]);
        doc.rect(0, 0, W, 3, "F");
        doc.setFillColor(MAGENTA[0], MAGENTA[1], MAGENTA[2]);
        doc.rect(0, 3, W / 2, 1.5, "F");
        // footer
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 160);
        doc.text("StudyFlow · Competitive Focus", 36, H - 18);
        doc.text(`Page ${pageNum}`, W - 36, H - 18, { align: "right" });
      };

      const heading = (text: string, y: number, color: [number, number, number] = CYAN) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.setTextColor(color[0], color[1], color[2]);
        doc.text(text, 36, y);
        // underline glow
        doc.setDrawColor(color[0], color[1], color[2]);
        doc.setLineWidth(1.2);
        doc.line(36, y + 4, 36 + doc.getTextWidth(text), y + 4);
      };

      const neonCard = (x: number, y: number, w: number, h: number, color: [number, number, number]) => {
        doc.setFillColor(CARD[0], CARD[1], CARD[2]);
        doc.roundedRect(x, y, w, h, 10, 10, "F");
        doc.setDrawColor(color[0], color[1], color[2]);
        doc.setLineWidth(1.2);
        doc.roundedRect(x, y, w, h, 10, 10, "S");
      };

      // ===================== COVER PAGE =====================
      startPage();

      // Big title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(36);
      doc.setTextColor(CYAN[0], CYAN[1], CYAN[2]);
      doc.text("COMPETITIVE", 36, 110);
      doc.setTextColor(MAGENTA[0], MAGENTA[1], MAGENTA[2]);
      doc.text("PROGRESS", 36, 150);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(13);
      doc.setTextColor(WHITE[0], WHITE[1], WHITE[2]);
      doc.text(examLabel.toUpperCase(), 36, 180);
      doc.setFontSize(10);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(`Generated ${format(new Date(), "PPP")}  ·  Target ${profile?.target_date ? format(parseISO(profile.target_date), "PPP") : "—"}`, 36, 198);

      // Neon ring (overall %)
      const cx = W / 2, cy = 360, r = 90;
      const pct = metrics.syllabusProgress || 0;
      // background ring
      doc.setDrawColor(40, 30, 70);
      doc.setLineWidth(14);
      doc.circle(cx, cy, r, "S");
      // progress arc via line segments
      doc.setDrawColor(LIME[0], LIME[1], LIME[2]);
      doc.setLineWidth(14);
      const segs = 80;
      const filled = Math.round((pct / 100) * segs);
      for (let i = 0; i < filled; i++) {
        const a1 = -Math.PI / 2 + (i / segs) * Math.PI * 2;
        const a2 = -Math.PI / 2 + ((i + 1) / segs) * Math.PI * 2;
        doc.line(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
      }
      // center text
      doc.setFont("helvetica", "bold");
      doc.setFontSize(44);
      doc.setTextColor(LIME[0], LIME[1], LIME[2]);
      doc.text(`${pct}%`, cx, cy + 12, { align: "center" });
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text("SYLLABUS MASTERED", cx, cy + 30, { align: "center" });

      // Quick stats row (cover)
      const coverStats: { k: string; v: string; c: [number, number, number] }[] = [
        { k: "Days Left", v: String(daysLeft ?? "—"), c: ORANGE },
        { k: "Streak", v: `${metrics.streak}d`, c: MAGENTA },
        { k: "Focus / 7d", v: `${totalFocus}m`, c: CYAN },
        { k: "Badges", v: String(badges.length), c: LIME },
      ];
      const csw = (W - 72 - 36) / 4;
      const csy = 510;
      coverStats.forEach((s, i) => {
        const x = 36 + i * (csw + 12);
        neonCard(x, csy, csw, 70, s.c);
        doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text(s.k.toUpperCase(), x + 12, csy + 22);
        doc.setTextColor(s.c[0], s.c[1], s.c[2]);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text(s.v, x + 12, csy + 52);
      });

      // ===================== PAGE 2 — Burn-down =====================
      startPage();
      heading("BURN-DOWN  ·  Ideal vs Actual", 70, CYAN);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text("Tracks how fast chapters should be falling vs how fast they are.", 36, 90);

      const chartX = 50, chartY = 130, chartW = W - 100, chartH = 280;
      // panel
      neonCard(36, chartY - 16, W - 72, chartH + 60, CYAN);
      // axes
      doc.setDrawColor(60, 50, 90);
      doc.setLineWidth(0.5);
      doc.line(chartX, chartY, chartX, chartY + chartH);
      doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);
      // grid lines + y labels
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.setFontSize(8);
      const total = burnDown?.total || metrics.totalChapters || 1;
      for (let i = 0; i <= 4; i++) {
        const y = chartY + (chartH * i) / 4;
        doc.setDrawColor(40, 32, 68);
        doc.line(chartX, y, chartX + chartW, y);
        doc.text(String(Math.round((total * (4 - i)) / 4)), chartX - 6, y + 3, { align: "right" });
      }
      // x labels
      const totalDays = burnDown?.totalDays || 1;
      const elapsed = burnDown?.elapsed || 0;
      doc.text("Start", chartX, chartY + chartH + 14);
      doc.text("Today", chartX + (chartW * elapsed) / totalDays, chartY + chartH + 14, { align: "center" });
      doc.text("Target", chartX + chartW, chartY + chartH + 14, { align: "right" });

      // ideal line (diagonal)
      doc.setDrawColor(LIME[0], LIME[1], LIME[2]);
      doc.setLineWidth(2);
      doc.setLineDashPattern([4, 3], 0);
      doc.line(chartX, chartY, chartX + chartW, chartY + chartH);
      doc.setLineDashPattern([], 0);

      // actual line (start -> today)
      if (burnDown) {
        const yStart = chartY;
        const xToday = chartX + (chartW * elapsed) / totalDays;
        const yToday = chartY + (chartH * (total - burnDown.actualRemaining)) / total;
        const behind = burnDown.actualRemaining > burnDown.idealRemaining;
        const col = behind ? ORANGE : CYAN;
        doc.setDrawColor(col[0], col[1], col[2]);
        doc.setLineWidth(3);
        doc.line(chartX, yStart, xToday, yToday);
        // marker
        doc.setFillColor(col[0], col[1], col[2]);
        doc.circle(xToday, yToday, 4, "F");
      }

      // legend
      const legY = chartY + chartH + 36;
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(LIME[0], LIME[1], LIME[2]);
      doc.text("— — Ideal pace", 50, legY);
      doc.setTextColor(CYAN[0], CYAN[1], CYAN[2]);
      doc.text("——— Your actual", 180, legY);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.setFont("helvetica", "normal");
      doc.text(`Remaining: ${metrics.remainingChapters}/${total} chapters`, 320, legY);

      if (recoveryPlan) {
        doc.setFillColor(40, 18, 18);
        doc.roundedRect(36, legY + 20, W - 72, 36, 8, 8, "F");
        doc.setDrawColor(255, 80, 80);
        doc.setLineWidth(1);
        doc.roundedRect(36, legY + 20, W - 72, 36, 8, 8, "S");
        doc.setTextColor(255, 120, 120);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text("RECOVERY PLAN", 48, legY + 36);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(WHITE[0], WHITE[1], WHITE[2]);
        doc.text(recoveryPlan, 48, legY + 50);
      }

      // ===================== PAGE 3 — Subject mastery =====================
      startPage();
      heading("SUBJECT MASTERY", 70, MAGENTA);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text("Average practice accuracy per subject.", 36, 90);

      let my = 120;
      const subjects = subjectMastery.length ? subjectMastery : [{ subject: "No practice data yet", score: 0, attempts: 0 }];
      subjects.slice(0, 10).forEach((s) => {
        if (my > H - 80) { startPage(); my = 70; }
        doc.setTextColor(WHITE[0], WHITE[1], WHITE[2]);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text(s.subject, 36, my);
        doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text(`${s.score}%  ·  ${s.attempts} attempts`, W - 36, my, { align: "right" });
        // bar
        const barY = my + 8;
        doc.setFillColor(28, 22, 52);
        doc.roundedRect(36, barY, W - 72, 14, 6, 6, "F");
        const c: [number, number, number] = s.score >= 75 ? LIME : s.score >= 50 ? ORANGE : MAGENTA;
        const fw = ((W - 72) * (s.score || 0)) / 100;
        doc.setFillColor(c[0], c[1], c[2]);
        doc.roundedRect(36, barY, Math.max(4, fw), 14, 6, 6, "F");
        my += 44;
      });

      // Legend
      const lgY = Math.min(my + 8, H - 60);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(LIME[0], LIME[1], LIME[2]); doc.text("■ Strong ≥75%", 36, lgY);
      doc.setTextColor(ORANGE[0], ORANGE[1], ORANGE[2]); doc.text("■ Steady 50–74%", 150, lgY);
      doc.setTextColor(MAGENTA[0], MAGENTA[1], MAGENTA[2]); doc.text("■ Weak <50%", 280, lgY);

      // ===================== PAGE 4 — 7-day focus =====================
      startPage();
      heading("FOCUS  ·  Last 7 Days", 70, ORANGE);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(`Total: ${totalFocus} minutes  ·  Avg ${Math.round(totalFocus / 7)} min/day`, 36, 90);

      const fcx = 50, fcy = 130, fcw = W - 100, fch = 280;
      neonCard(36, fcy - 16, W - 72, fch + 60, ORANGE);
      const maxM = Math.max(60, ...focusByDay.map(d => d.minutes));
      // y grid
      doc.setFontSize(8);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      for (let i = 0; i <= 4; i++) {
        const y = fcy + (fch * i) / 4;
        doc.setDrawColor(40, 32, 68);
        doc.line(fcx, y, fcx + fcw, y);
        doc.text(`${Math.round((maxM * (4 - i)) / 4)}m`, fcx - 6, y + 3, { align: "right" });
      }
      const bw = (fcw - 6 * 7) / 7;
      focusByDay.forEach((d, i) => {
        const x = fcx + i * (bw + 7);
        const h = (d.minutes / maxM) * fch;
        // bar bg
        doc.setFillColor(28, 22, 52);
        doc.roundedRect(x, fcy, bw, fch, 4, 4, "F");
        // bar
        const c = d.minutes >= 90 ? LIME : d.minutes >= 30 ? CYAN : MAGENTA;
        doc.setFillColor(c[0], c[1], c[2]);
        doc.roundedRect(x, fcy + fch - h, bw, Math.max(2, h), 4, 4, "F");
        // label
        doc.setTextColor(WHITE[0], WHITE[1], WHITE[2]);
        doc.setFontSize(9);
        doc.text(d.label, x + bw / 2, fcy + fch + 16, { align: "center" });
        if (d.minutes > 0) {
          doc.setTextColor(c[0], c[1], c[2]);
          doc.setFontSize(9);
          doc.text(`${d.minutes}m`, x + bw / 2, fcy + fch - h - 4, { align: "center" });
        }
      });
      // legend
      const fly = fcy + fch + 36;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(LIME[0], LIME[1], LIME[2]); doc.text("■ Deep ≥90m", 50, fly);
      doc.setTextColor(CYAN[0], CYAN[1], CYAN[2]); doc.text("■ Solid 30–89m", 160, fly);
      doc.setTextColor(MAGENTA[0], MAGENTA[1], MAGENTA[2]); doc.text("■ Light <30m", 290, fly);

      // ===================== PAGE 5 — Badges (if any) =====================
      if (badges.length) {
        startPage();
        heading(`BADGES  ·  ${badges.length} earned`, 70, LIME);
        let bx = 36, by = 110;
        const bw2 = (W - 72 - 24) / 3, bh = 70;
        badges.slice(0, 18).forEach((b, i) => {
          if (i > 0 && i % 3 === 0) { by += bh + 14; bx = 36; }
          if (by > H - 100) { startPage(); by = 70; bx = 36; }
          neonCard(bx, by, bw2, bh, LIME);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(11);
          doc.setTextColor(LIME[0], LIME[1], LIME[2]);
          doc.text(`★ ${b.badge_name}`, bx + 12, by + 24);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
          const desc = (b.description || "").slice(0, 60);
          doc.text(desc, bx + 12, by + 42);
          bx += bw2 + 12;
        });
      }

      doc.save(`competitive-progress-${format(new Date(), "yyyyMMdd")}.pdf`);
      toast.success("Neon progress PDF exported.");
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "Export failed");
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>;
  }

  const focusMinDisplay = `${String(Math.floor(focusRemaining / 60)).padStart(2, "0")}:${String(focusRemaining % 60).padStart(2, "0")}`;
  const groupedRoadmap = syllabusItems.reduce<Record<string, typeof syllabusItems>>((acc, item) => {
    if (!acc[item.subject_name]) acc[item.subject_name] = [];
    acc[item.subject_name].push(item);
    return acc;
  }, {});

  // --- Competitive accent palette: red/orange + neon ---
  const accentBox = "bg-gradient-to-br from-orange-500/15 via-red-500/10 to-amber-500/10 border-orange-500/30";
  const urgentChip = pressure === "on_track" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
    : pressure === "stretch" ? "bg-orange-500/15 text-orange-400 border-orange-500/30"
    : "bg-red-500/15 text-red-400 border-red-500/30";

  const dailyProgress = metrics.todayTargetItems.length
    ? Math.round((metrics.todayTargetCompleted / metrics.todayTargetItems.length) * 100) : 0;

  // Badge color mapping (colorful aesthetic)
  const badgePalette = (key: string) => {
    const palettes = [
      "from-orange-500 to-red-500", "from-amber-400 to-orange-600", "from-pink-500 to-rose-600",
      "from-emerald-400 to-teal-600", "from-indigo-500 to-purple-600", "from-yellow-400 to-orange-500",
      "from-cyan-400 to-blue-600", "from-fuchsia-500 to-pink-600",
    ];
    let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return palettes[h % palettes.length];
  };
  const badgeIcon = (key: string) => {
    if (key.includes("streak")) return Flame;
    if (key.includes("focus")) return Brain;
    if (key.includes("sharp") || key.includes("century")) return Crown;
    if (key.includes("chapter")) return Medal;
    return Trophy;
  };

  return (
    <div data-neon="vivid" className="competitive-scope max-w-5xl mx-auto space-y-4 sm:space-y-6 animate-fade-in pb-24 px-1 sm:px-0">
      <FeatureTutorial steps={tutorialSteps} storageKey="studyflow-tutorial-competitive" forceShow={forceTutorial} />

      {/* Header with red/orange urgency */}
      <div data-tour="comp-header" className={`glass neon-card rounded-2xl p-3 sm:p-6 border ${accentBox} relative overflow-hidden`}>
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-orange-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-red-500/10 rounded-full blur-3xl" />
        <div className="relative flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-500/30 flex-shrink-0">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent leading-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Competitive Focus</h1>
              <p className="text-[11px] sm:text-sm text-muted-foreground line-clamp-1">Train like you mean it. Exam-prep cockpit.</p>
            </div>
          </div>
          {profile && (
            <div className={`px-2.5 py-1 rounded-xl text-[10px] sm:text-xs font-bold border uppercase tracking-wide whitespace-nowrap ${urgentChip}`}>
              {pressure === "on_track" ? "✓ On track" : pressure === "stretch" ? "⚡ Stretch" : "⚠ Behind"}
            </div>
          )}
        </div>

        {profile && (
          <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mt-5">
            <Stat label="Days left" value={daysLeft ?? "—"} icon={Calendar} accent />
            <Stat label="Syllabus" value={`${metrics.syllabusProgress}%`} icon={Target} accent />
            <Stat label="Focus today" value={`${metrics.focusMinutesToday}m`} icon={Flame} accent />
            <Stat label="Streak" value={`${metrics.streak}🔥`} icon={TrendingUp} accent />
          </div>
        )}

        {recoveryPlan && (
          <div className="relative mt-4 flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div><strong>Recovery plan:</strong> {recoveryPlan}</div>
          </div>
        )}
      </div>

      {/* Today's daily target */}
      {profile && metrics.totalChapters > 0 && (
        <section data-tour="comp-today" className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3 border border-orange-500/20">
          <div className="flex items-center justify-between gap-2">
            <SectionTitle icon={Rocket} title="Today's Target" desc={`${metrics.todayTargetCompleted}/${metrics.todayGoal ?? metrics.todayTargetItems.length} complete`} />
            <button onClick={() => setReshuffleSeed((s) => s + 1)} title="Reshuffle picks"
              className="p-2 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 hover:bg-orange-500/25 transition-all">
              <Shuffle className="w-4 h-4" />
            </button>
          </div>
          <div className="h-3 rounded-full bg-secondary/50 overflow-hidden">
            <motion.div
              initial={{ width: 0 }} animate={{ width: `${dailyProgress}%` }}
              transition={{ duration: 0.6 }}
              className="h-full bg-gradient-to-r from-orange-500 to-red-500"
            />
          </div>
          <div className="space-y-1.5">
            {todayDisplay.map((item) => (
              <button key={item.id} onClick={() => toggleChapter(item.id, item.status)}
                className="w-full flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg bg-secondary/30 hover:bg-orange-500/10 transition-all text-left">
                {item.status === "completed"
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  : <Circle className="w-4 h-4 text-orange-400 flex-shrink-0" />}
                <span className={`flex-1 text-xs sm:text-sm truncate ${item.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>{item.chapter_name}</span>
                <span className="text-[10px] text-muted-foreground truncate max-w-[80px] sm:max-w-none">{item.subject_name}</span>
              </button>
            ))}
            {todayDisplay.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-3">🎉 All caught up! Tomorrow's queue is loading.</p>
            )}
          </div>
        </section>
      )}

      {/* Goal Setup */}
      <section data-tour="comp-goal" className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-4">
        <SectionTitle icon={Target} title="Goal Setup" desc="Pick your exam — roadmap auto-distributes across remaining weeks." />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(["JEE", "NEET", "UPSC", "Custom"] as ExamKey[]).map((opt) => (
            <button key={opt} onClick={() => setExamType(opt)}
              className={`p-3 rounded-xl border text-sm font-semibold transition-all ${
                examType === opt
                  ? "bg-gradient-to-br from-orange-500/30 to-red-500/30 border-orange-500 text-orange-300 shadow-lg shadow-orange-500/20"
                  : "bg-secondary/40 border-border text-muted-foreground hover:text-foreground"
              }`}>
              {opt === "Custom" ? "Custom" : COMPETITIVE_EXAM_PRESETS[opt as keyof typeof COMPETITIVE_EXAM_PRESETS].label}
            </button>
          ))}
        </div>

        {examType === "Custom" && (
          <input value={customExamName} onChange={(e) => setCustomExamName(e.target.value)}
            placeholder="e.g. CAT, GATE-CS, CLAT, SSC CGL"
            className="w-full px-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Target date">
            <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground text-sm focus:outline-none" />
          </Field>
          <Field label="Daily study hours">
            <input type="number" min={1} max={16} value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground text-sm focus:outline-none" />
          </Field>
          <Field label="Chapters/day goal">
            <input type="number" min={1} max={20} value={dailyTopicGoal} onChange={(e) => setDailyTopicGoal(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground text-sm focus:outline-none" />
          </Field>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button onClick={() => handleSaveGoal(false)} disabled={savingGoal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 text-white text-sm font-semibold hover:shadow-lg hover:shadow-orange-500/30 disabled:opacity-50 transition-all">
            {savingGoal ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Save & Load Roadmap
          </button>
          {examType === "Custom" && profile && (
            <button onClick={() => generateAiSyllabus(profile.id)} disabled={generatingAi || !customExamName.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 text-sm font-semibold hover:bg-amber-500/30 disabled:opacity-50 transition-all">
              {generatingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              AI Generate
            </button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 text-sm font-semibold hover:bg-red-500/25 transition-all">
                <Trash2 className="w-4 h-4" /> Clear All
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-red-500">⚠ Clear all competitive data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes your goal, roadmap, focus history, practice attempts and badges in the Competitive tab. Your main dashboard data is untouched. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleClearAll} className="bg-red-600 hover:bg-red-700">Yes, clear everything</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {presetSubjects.length > 0 && (
          <div className="text-xs text-muted-foreground border-t border-border pt-3">
            <span className="font-semibold text-foreground">{examType} preview:</span> {presetSubjects.map((s) => s.subjectName).join(" · ")}
          </div>
        )}
      </section>

      {/* Roadmap */}
      <section data-tour="comp-roadmap" className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-4">
        <SectionTitle icon={BookOpen} title="Smart Roadmap" desc={`${metrics.completedChapters}/${metrics.totalChapters} chapters · ${metrics.remainingChapters} to go`} />
        {syllabusItems.length === 0 ? (
          <div className="text-center py-10 text-sm text-muted-foreground">Save your goal above to load a roadmap.</div>
        ) : (
          <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1 sm:pr-2">
            {Object.entries(groupedRoadmap).map(([subject, items]) => {
              const done = items.filter((i) => i.status === "completed").length;
              const pct = Math.round((done / items.length) * 100);
              return (
                <div key={subject}>
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <h3 className="text-sm font-semibold bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">{subject}</h3>
                    <span className="text-xs text-muted-foreground">{done}/{items.length} · {pct}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-secondary/50 mb-2 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-orange-500 to-red-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="space-y-1">
                    {items.map((item) => (
                      <button key={item.id} onClick={() => toggleChapter(item.id, item.status)}
                        className="w-full flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg bg-secondary/30 hover:bg-orange-500/10 transition-all text-left">
                        {item.status === "completed"
                          ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                          : <Circle className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                        <span className={`flex-1 text-xs sm:text-sm truncate ${item.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>{item.chapter_name}</span>
                        <span className={`text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          item.priority_level === "high" ? "bg-red-500/15 text-red-400" :
                          item.priority_level === "medium" ? "bg-orange-500/15 text-orange-400" :
                          "bg-emerald-500/15 text-emerald-400"
                        }`}>{item.priority_level}</span>
                        <span className="text-[10px] text-muted-foreground hidden sm:inline">W{item.target_week ?? "?"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Deep Focus + Smart Practice */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <section data-tour="comp-focus" className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-4">
          <SectionTitle icon={Brain} title="Deep Focus" desc="Distraction-free, with break reminders." />
          {!focusRunning ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                {availableSubjects.length > 0 ? (
                  <select value={focusSubject} onChange={(e) => { setFocusSubject(e.target.value); setFocusTopic(""); }}
                    className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none">
                    <option value="">Select subject</option>
                    {availableSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : (
                  <input value={focusSubject} onChange={(e) => setFocusSubject(e.target.value)} placeholder="Subject" className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" />
                )}
                {focusSubject && topicsForSubject(focusSubject).length > 0 ? (
                  <select value={focusTopic} onChange={(e) => setFocusTopic(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none">
                    <option value="">Topic (optional)</option>
                    {topicsForSubject(focusSubject).map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                ) : (
                  <input value={focusTopic} onChange={(e) => setFocusTopic(e.target.value)} placeholder="Topic (optional)" className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" />
                )}
              </div>
              <div className="flex gap-2">
                {FOCUS_DURATIONS.map((d) => (
                  <button key={d} onClick={() => setFocusDuration(d)}
                    className={`flex-1 px-3 py-2 rounded-lg text-sm font-semibold border transition-all ${focusDuration === d ? "bg-orange-500/20 border-orange-500 text-orange-400" : "bg-secondary/40 border-border text-muted-foreground"}`}>
                    {d} min
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => startFocus(false)} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 text-white font-semibold hover:shadow-lg hover:shadow-orange-500/30 transition-all">
                  <Play className="w-4 h-4" /> Start
                </button>
                <button onClick={() => startFocus(true)} className="px-4 py-2.5 rounded-xl bg-secondary/60 border border-border text-foreground font-semibold hover:bg-secondary transition-all">
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="text-center space-y-3 py-4">
              <div className={`text-5xl sm:text-6xl font-bold tabular-nums ${onBreak ? "text-emerald-400" : "text-orange-400"}`}>{focusMinDisplay}</div>
              <p className="text-sm text-muted-foreground">{onBreak ? "🍵 Break time" : `${focusSubject}${focusTopic ? ` — ${focusTopic}` : ""}`}</p>
              <div className="flex gap-2 justify-center">
                {!onBreak && <button onClick={() => setFocusFullscreen(true)} className="px-3 py-2 rounded-lg bg-secondary/60 text-sm"><Maximize2 className="w-4 h-4" /></button>}
                <button onClick={() => onBreak ? endBreak() : finishFocus(false)} className="px-4 py-2 rounded-xl bg-red-500/20 text-red-400 border border-red-500/40 text-sm font-semibold hover:bg-red-500/30">
                  {onBreak ? "Skip Break" : "End Early"}
                </button>
              </div>
            </div>
          )}
          {focusSessions.length > 0 && (
            <div className="text-xs text-muted-foreground border-t border-border pt-3 space-y-1 max-h-32 overflow-y-auto">
              {focusSessions.slice(0, 5).map((s) => (
                <div key={s.id} className="flex justify-between">
                  <span className="truncate">{s.subject_name}{s.topic_name && ` · ${s.topic_name}`}</span>
                  <span>{s.duration_minutes}m</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section data-tour="comp-practice" className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <SectionTitle icon={Zap} title={editingId ? "Edit Practice" : "Smart Practice Log"} desc="Log, edit or delete attempts. Adaptive insights live below." />
            {editingId && <button onClick={resetPracticeForm} className="text-xs text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {availableSubjects.length > 0 ? (
              <select value={practiceSubject} onChange={(e) => { setPracticeSubject(e.target.value); setPracticeTopic(""); }}
                className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none">
                <option value="">Select subject</option>
                {availableSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            ) : (
              <input value={practiceSubject} onChange={(e) => setPracticeSubject(e.target.value)} placeholder="Subject" className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" />
            )}
            {practiceSubject && topicsForSubject(practiceSubject).length > 0 ? (
              <select value={practiceTopic} onChange={(e) => setPracticeTopic(e.target.value)}
                className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none">
                <option value="">Select topic</option>
                {topicsForSubject(practiceSubject).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            ) : (
              <input value={practiceTopic} onChange={(e) => setPracticeTopic(e.target.value)} placeholder="Topic / chapter" className="px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" />
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Total Qs"><input type="number" min={1} value={practiceTotal} onChange={(e) => setPracticeTotal(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" /></Field>
            <Field label="Correct"><input type="number" min={0} max={practiceTotal} value={practiceCorrect} onChange={(e) => setPracticeCorrect(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" /></Field>
            <Field label="Time (min)"><input type="number" min={1} value={practiceTime} onChange={(e) => setPracticeTime(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-secondary/50 border border-border text-sm text-foreground focus:outline-none" /></Field>
          </div>
          <div className="flex gap-2">
            {(["easy", "medium", "hard"] as const).map((d) => (
              <button key={d} onClick={() => setPracticeDifficulty(d)}
                className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-semibold border capitalize ${practiceDifficulty === d ? "bg-orange-500/20 border-orange-500 text-orange-400" : "bg-secondary/40 border-border text-muted-foreground"}`}>
                {d}
              </button>
            ))}
          </div>
          <button onClick={logPractice} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-semibold hover:shadow-lg hover:shadow-orange-500/30 transition-all">
            <Plus className="w-4 h-4" /> {editingId ? "Update" : "Log Attempt"}
          </button>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {metrics.weakSubject && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" /><span className="truncate">Weak: <strong>{metrics.weakSubject}</strong></span>
              </div>
            )}
            {metrics.strongSubject && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5 flex-shrink-0" /><span className="truncate">Strong: <strong>{metrics.strongSubject}</strong></span>
              </div>
            )}
          </div>
          {quizAttempts.length > 0 && (
            <div className="text-xs border-t border-border pt-3 space-y-1 max-h-40 overflow-y-auto">
              {quizAttempts.slice(0, 8).map((a) => (
                <div key={a.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-secondary/40">
                  <span className="flex-1 text-muted-foreground truncate">{a.subject_name} · {a.topic_name}</span>
                  <span className={`font-semibold ${a.accuracy_percent >= 75 ? "text-emerald-400" : a.accuracy_percent >= 50 ? "text-orange-400" : "text-red-400"}`}>{a.accuracy_percent}%</span>
                  <button onClick={() => startEditAttempt(a)} className="p-1 hover:text-orange-400"><Pencil className="w-3 h-3" /></button>
                  <button onClick={() => deleteQuizAttempt(a.id)} className="p-1 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 7-day Focus Heatmap */}
      {profile && (
        <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
          <SectionTitle icon={Activity} title="Last 7 Days · Focus" desc={`Total ${focusByDay.reduce((s, d) => s + d.minutes, 0)} min`} />
          <div className="flex items-end gap-2 h-28">
            {focusByDay.map((d) => {
              const h = d.minutes ? Math.max(8, Math.round((d.minutes / maxFocus) * 100)) : 4;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex items-end h-20">
                    <motion.div initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ duration: 0.5 }}
                      className={`w-full rounded-t-md ${d.minutes ? "bg-gradient-to-t from-orange-500 to-red-500" : "bg-secondary/40"}`}
                      title={`${d.minutes} min`} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{d.label}</span>
                  <span className="text-[10px] font-semibold text-foreground">{d.minutes || ""}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Revision Queue */}
      {revisionQueue.length > 0 && (
        <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
          <SectionTitle icon={History} title="Revision Queue" desc="Chapters where your accuracy dipped below 60% — revisit & re-quiz." />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {revisionQueue.map((item) => (
              <button key={item.id} onClick={() => { setFocusSubject(item.subject_name); setFocusTopic(item.chapter_name); }}
                className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-left transition-all">
                <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-foreground truncate">{item.chapter_name}</div>
                  <div className="text-[10px] text-muted-foreground">{item.subject_name} · queue for focus</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Smart Coach */}
      {profile && (
        <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
          <SectionTitle icon={MessageSquareHeart} title="Smart Coach" desc="Personalized nudges based on today's data." />
          <div className="space-y-2">
            {coachInsight.map((tip, i) => (
              <div key={i} className={`flex items-start gap-2 p-3 rounded-xl border text-sm ${
                tip.tone === "warn" ? "bg-red-500/10 border-red-500/30 text-red-300"
                : tip.tone === "good" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-orange-500/10 border-orange-500/30 text-orange-300"
              }`}>
                <Sparkles className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{tip.text}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Subject Mastery */}
      {subjectMastery.length > 0 && (
        <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
          <SectionTitle icon={BarChart3} title="Subject Mastery" desc="Average accuracy across all practice attempts." />
          <div className="space-y-2.5">
            {subjectMastery.map((s) => (
              <div key={s.subject}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-foreground">{s.subject}</span>
                  <span className="text-muted-foreground">{s.score}% · {s.attempts} attempt{s.attempts > 1 ? "s" : ""}</span>
                </div>
                <div className="h-2 rounded-full bg-secondary/50 overflow-hidden">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${s.score}%` }} transition={{ duration: 0.6 }}
                    className={`h-full ${s.score >= 75 ? "bg-gradient-to-r from-emerald-400 to-emerald-600" : s.score >= 50 ? "bg-gradient-to-r from-orange-400 to-orange-600" : "bg-gradient-to-r from-red-500 to-red-700"}`} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Burn-down chart + Mock test countdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {burnDown && (() => {
          const gap = burnDown.actualRemaining - burnDown.idealRemaining;
          const W = 280, Hh = 120, padL = 28, padR = 8, padT = 10, padB = 22;
          const innerW = W - padL - padR;
          const innerH = Hh - padT - padB;
          const xAt = (day: number) => padL + (day / burnDown.totalDays) * innerW;
          const yAt = (rem: number) => padT + (1 - rem / burnDown.total) * innerH;
          const idealPath = `M ${xAt(0)} ${yAt(burnDown.total)} L ${xAt(burnDown.totalDays)} ${yAt(0)}`;
          const actualPath = `M ${xAt(0)} ${yAt(burnDown.total)} L ${xAt(burnDown.elapsed)} ${yAt(burnDown.actualRemaining)}`;
          return (
            <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
              <SectionTitle icon={TrendingUp} title="Burn-down" desc="Chapters remaining vs. ideal pace" />
              <div className="text-xs flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 text-emerald-400"><span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-emerald-400" />Ideal</span>
                <span className="flex items-center gap-1.5 text-orange-400"><span className="inline-block w-3 h-0.5 bg-orange-400 rounded-full" />Actual</span>
                <span className="ml-auto text-muted-foreground">Day {burnDown.elapsed}/{burnDown.totalDays}</span>
              </div>
              <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full h-auto">
                {/* grid */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                  <line key={t} x1={padL} x2={W - padR} y1={padT + t * innerH} y2={padT + t * innerH}
                    stroke="hsl(var(--border))" strokeWidth="0.5" strokeDasharray="2 3" />
                ))}
                {/* y-axis labels */}
                <text x={padL - 4} y={padT + 4} textAnchor="end" fontSize="8" fill="hsl(var(--muted-foreground))">{burnDown.total}</text>
                <text x={padL - 4} y={padT + innerH} textAnchor="end" fontSize="8" fill="hsl(var(--muted-foreground))">0</text>
                {/* x-axis labels */}
                <text x={padL} y={Hh - 6} fontSize="8" fill="hsl(var(--muted-foreground))">Start</text>
                <text x={W - padR} y={Hh - 6} textAnchor="end" fontSize="8" fill="hsl(var(--muted-foreground))">Exam</text>
                {/* ideal line */}
                <path d={idealPath} fill="none" stroke="rgb(52 211 153)" strokeWidth="1.5" strokeDasharray="4 3" />
                {/* actual line */}
                <path d={actualPath} fill="none" stroke={burnDown.onPace ? "rgb(52 211 153)" : "rgb(248 113 113)"} strokeWidth="2.5" strokeLinecap="round" />
                {/* current point */}
                <circle cx={xAt(burnDown.elapsed)} cy={yAt(burnDown.actualRemaining)} r="4"
                  fill={burnDown.onPace ? "rgb(52 211 153)" : "rgb(248 113 113)"} stroke="hsl(var(--background))" strokeWidth="1.5" />
                {/* today marker */}
                <line x1={xAt(burnDown.elapsed)} x2={xAt(burnDown.elapsed)} y1={padT} y2={padT + innerH}
                  stroke="hsl(var(--primary) / 0.4)" strokeWidth="0.5" strokeDasharray="2 2" />
              </svg>
              <div className={`p-2.5 rounded-xl text-xs ${burnDown.onPace ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300" : "bg-red-500/10 border border-red-500/30 text-red-300"}`}>
                {burnDown.onPace
                  ? `🚀 You're ${Math.abs(gap)} chapter${Math.abs(gap) === 1 ? "" : "s"} ahead of ideal pace.`
                  : `⚠ ${gap} chapter${gap === 1 ? "" : "s"} behind. ${burnDown.actualRemaining} left in ${Math.max(1, burnDown.totalDays - burnDown.elapsed)} days = ${Math.ceil(burnDown.actualRemaining / Math.max(1, burnDown.totalDays - burnDown.elapsed))}/day.`}
              </div>
            </section>
          );
        })()}

        {profile && (
          <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
            <SectionTitle icon={CalendarClock} title="Mock Test" desc={mockDaysLeft !== null ? `In ${mockDaysLeft} days` : "Schedule your next mock"} />
            <div className="flex gap-2">
              <input type="date" value={mockInput} onChange={(e) => setMockInput(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg bg-secondary/50 border border-border text-foreground text-sm focus:outline-none" />
              <button onClick={saveMockDate} className="px-3 py-2 rounded-lg bg-orange-500/20 border border-orange-500/40 text-orange-400 text-sm font-semibold hover:bg-orange-500/30">
                Save
              </button>
            </div>
            {mockDaysLeft !== null && (
              <div className={`p-3 rounded-xl text-sm font-semibold text-center ${mockDaysLeft <= 3 ? "bg-red-500/15 text-red-400 border border-red-500/30" : "bg-orange-500/10 text-orange-400 border border-orange-500/30"}`}>
                ⏱ {mockDaysLeft === 0 ? "Mock test is TODAY" : `${mockDaysLeft} day${mockDaysLeft > 1 ? "s" : ""} to mock test`}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Tools row */}
      {profile && (
        <section className="glass neon-card rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button onClick={ambientOn ? stopAmbient : startAmbient}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border transition-all ${ambientOn ? "bg-orange-500/20 border-orange-500 text-orange-400" : "bg-secondary/40 border-border text-muted-foreground hover:text-foreground"}`}>
              {ambientOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {ambientOn ? "Ambient on" : "Ambient sound"}
            </button>
          </div>
          <button onClick={exportProgress}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/40 border border-border text-foreground text-sm font-semibold hover:bg-secondary">
            <Download className="w-4 h-4" /> Export progress
          </button>
        </section>
      )}

      {/* Badges - colorful */}
      <section className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-4">
        <SectionTitle icon={Award} title="Badges" desc={`${badges.length} earned · ${metrics.totalQuestionsSolved} questions solved`} />
        {badges.length === 0 ? (
          <p className="text-sm text-muted-foreground">Complete chapters, hit focus streaks and ace practice to unlock colorful badges.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {badges.map((b) => {
              const Ico = badgeIcon(b.badge_key);
              return (
                <motion.div key={b.id} initial={{ opacity: 0, scale: 0.85, rotate: -5 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  whileHover={{ y: -4, scale: 1.03 }}
                  className={`relative p-3 rounded-2xl bg-gradient-to-br ${badgePalette(b.badge_key)} text-white shadow-lg overflow-hidden`}>
                  <div className="absolute -top-4 -right-4 w-16 h-16 bg-white/10 rounded-full blur-xl" />
                  <div className="relative flex items-center gap-2 mb-1">
                    <Ico className="w-5 h-5" />
                    <span className="text-sm font-bold">{b.badge_name}</span>
                  </div>
                  <p className="relative text-[11px] opacity-90 leading-tight">{b.description}</p>
                  <p className="relative text-[10px] opacity-70 mt-1">{format(new Date(b.earned_at), "MMM d")}</p>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Floating quick-start focus button */}
      {!focusRunning && profile && (
        <button onClick={() => { setFocusSubject(focusSubject || metrics.todayTargetItems[0]?.subject_name || "Quick Focus"); startFocus(false); }}
          className="fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-xl shadow-orange-500/40 flex items-center justify-center hover:scale-110 transition-transform sm:hidden"
          aria-label="Quick focus">
          <Play className="w-6 h-6" />
        </button>
      )}

      {/* Fullscreen focus overlay */}
      <AnimatePresence>
        {focusFullscreen && focusRunning && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-gradient-to-br from-black via-red-950/40 to-orange-950/30 flex flex-col items-center justify-center p-6">
            <button onClick={() => setFocusFullscreen(false)} className="absolute top-4 right-4 text-white/60 hover:text-white">
              <Minimize2 className="w-6 h-6" />
            </button>
            <div className="text-center space-y-6">
              <div className="text-xs uppercase tracking-widest text-orange-400">{onBreak ? "Break" : "Deep Focus"}</div>
              <div className={`text-7xl sm:text-9xl font-bold tabular-nums ${onBreak ? "text-emerald-400" : "text-orange-400"} drop-shadow-[0_0_30px_rgba(251,146,60,0.5)]`}>{focusMinDisplay}</div>
              <div className="text-lg text-white/80">{onBreak ? "🍵 Rest your mind" : focusSubject}</div>
              {focusTopic && !onBreak && <div className="text-sm text-white/50">{focusTopic}</div>}
              <button onClick={() => onBreak ? endBreak() : finishFocus(false)}
                className="mt-8 px-6 py-3 rounded-xl bg-red-500/20 text-red-300 border border-red-500/40 font-semibold hover:bg-red-500/30">
                {onBreak ? "Skip Break" : "End Session"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Stat = ({ label, value, icon: Icon, accent }: { label: string; value: any; icon: any; accent?: boolean }) => (
  <div className={`p-2.5 sm:p-3 rounded-xl border ${accent ? "bg-gradient-to-br from-orange-500/10 to-red-500/5 border-orange-500/20" : "bg-secondary/40 border-border"}`}>
    <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground mb-1"><Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> {label}</div>
    <div className="text-lg sm:text-xl font-bold text-foreground">{value}</div>
  </div>
);

const SectionTitle = ({ icon: Icon, title, desc }: { icon: any; title: string; desc?: string }) => (
  <div className="flex items-center gap-3">
    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 flex items-center justify-center"><Icon className="w-4 h-4 text-orange-400" /></div>
    <div className="min-w-0">
      <h2 className="text-sm sm:text-base font-bold text-foreground">{title}</h2>
      {desc && <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{desc}</p>}
    </div>
  </div>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="block text-[11px] sm:text-xs text-muted-foreground mb-1">{label}</span>
    {children}
  </label>
);

export default Competitive;
