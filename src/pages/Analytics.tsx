import { useMemo, useEffect, useState } from "react";
import { useStudyData } from "@/hooks/useStudyData";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { BarChart3, Clock, Target, TrendingUp, Flame, Award } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { format, subDays, eachDayOfInterval } from "date-fns";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow } from "@/hooks/useTutorial";

const analyticsSteps: TutorialStep[] = [
  { target: "analytics-header", title: "Your Analytics", description: "Visualize how you're studying — focus time, completed tasks, streaks, quiz averages and subject-wise breakdowns.", position: "bottom" },
  { target: "analytics-stats", title: "Quick Stats", description: "Key numbers at a glance: progress %, total focus hours, completed tasks, current streak and average quiz score.", position: "bottom", highlight: "arrow" },
];

const COLORS = {
  primary: "hsl(var(--primary))",
  accent: "hsl(var(--accent))",
  success: "hsl(var(--success))",
  warning: "hsl(var(--warning))",
  destructive: "hsl(var(--destructive))",
  streak: "hsl(var(--streak))",
  muted: "hsl(var(--muted))",
};

const CustomTooltipStyle = {
  backgroundColor: "hsl(var(--card) / 0.96)",
  border: "1px solid hsl(var(--accent) / 0.25)",
  borderRadius: "12px",
  padding: "8px 12px",
  color: "hsl(var(--foreground))",
  fontSize: "12px",
};

const chartTickColor = "hsl(var(--muted-foreground))";

const Analytics = () => {
  const { tasks, focusSessions, subjects, progressPercent, streak, loading } = useStudyData();
  const { user } = useAuth();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-analytics");
  const [quizResults, setQuizResults] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase.from("quiz_results").select("*").eq("user_id", user.id).order("created_at", { ascending: true })
      .then(({ data }) => { if (data) setQuizResults(data); });
  }, [user]);

  const totalFocusMinutes = focusSessions.reduce((sum, s) => sum + s.duration_minutes, 0);
  const completedTasks = tasks.filter(t => t.status === "completed").length;
  const pendingTasks = tasks.filter(t => t.status === "pending").length;
  const avgQuizScore = quizResults.length > 0 ? Math.round(quizResults.reduce((s, q) => s + q.score_percent, 0) / quizResults.length) : 0;

  const studyHoursData = useMemo(() => {
    const today = new Date();
    const days = eachDayOfInterval({ start: subDays(today, 13), end: today });
    return days.map(day => {
      const dateStr = format(day, "yyyy-MM-dd");
      const minutes = focusSessions
        .filter(s => s.session_date === dateStr)
        .reduce((sum, s) => sum + s.duration_minutes, 0);
      return { date: format(day, "MMM d"), hours: Math.round((minutes / 60) * 10) / 10, minutes };
    });
  }, [focusSessions]);

  const completionData = useMemo(() => {
    const today = new Date();
    const days = eachDayOfInterval({ start: subDays(today, 13), end: today });
    return days.map(day => {
      const dateStr = format(day, "yyyy-MM-dd");
      const dayTasks = tasks.filter(t => t.due_date === dateStr);
      const done = dayTasks.filter(t => t.status === "completed").length;
      const total = dayTasks.length;
      return { date: format(day, "MMM d"), completed: done, pending: Math.max(0, total - done), rate: total > 0 ? Math.round((done / total) * 100) : 0 };
    });
  }, [tasks]);

  const streakData = useMemo(() => {
    const today = new Date();
    const days = eachDayOfInterval({ start: subDays(today, 13), end: today });
    const sessionDates = new Set(focusSessions.map(s => s.session_date));
    return days.map(day => {
      const dateStr = format(day, "yyyy-MM-dd");
      return { date: format(day, "EEE"), fullDate: format(day, "MMM d"), active: sessionDates.has(dateStr) ? 1 : 0 };
    });
  }, [focusSessions]);

  const statusData = useMemo(() => {
    const completed = tasks.filter(t => t.status === "completed").length;
    const pending = tasks.filter(t => t.status === "pending").length;
    const incomplete = tasks.filter(t => t.status === "incomplete").length;
    const review = tasks.filter(t => t.status === "review").length;
    return [
      { name: "Completed", value: completed, color: COLORS.success },
      { name: "Pending", value: pending, color: COLORS.warning },
      { name: "Incomplete", value: incomplete, color: COLORS.destructive },
      { name: "Review", value: review, color: COLORS.accent },
    ].filter(d => d.value > 0);
  }, [tasks]);

  const quizScoreData = useMemo(() => {
    return quizResults.slice(-20).map((q, i) => ({
      label: `Q${i + 1}`,
      score: q.score_percent,
      correct: q.correct_answers,
      total: q.total_questions,
      subject: q.subject,
      chapter: q.chapter,
    }));
  }, [quizResults]);

  const quizBySubject = useMemo(() => {
    const map: Record<string, { total: number; sum: number }> = {};
    quizResults.forEach(q => {
      if (!map[q.subject]) map[q.subject] = { total: 0, sum: 0 };
      map[q.subject].total++;
      map[q.subject].sum += q.score_percent;
    });
    return Object.entries(map).map(([subject, { total, sum }]) => ({
      subject,
      avgScore: Math.round(sum / total),
      quizzes: total,
    }));
  }, [quizResults]);

  const subjectStats = subjects.map(sub => {
    const subTasks = tasks.filter(t => t.subject_id === sub.id);
    const done = subTasks.filter(t => t.status === "completed").length;
    return { name: sub.name, total: subTasks.length, done, percent: subTasks.length > 0 ? Math.round((done / subTasks.length) * 100) : 0 };
  });

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <FeatureTutorial steps={analyticsSteps} storageKey="studyflow-tutorial-analytics" forceShow={forceTutorial} />
      <h1 data-tour="analytics-header" className="text-2xl font-bold text-foreground neon-text-primary" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Analytics</h1>

      <div className="neon-line animate-neon-breathe" />

      {/* Stats Cards */}
      <div data-tour="analytics-stats" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { icon: Target, label: "Progress", value: `${progressPercent}%`, color: "text-primary" },
          { icon: Clock, label: "Focus Time", value: `${Math.round(totalFocusMinutes / 60)}h ${totalFocusMinutes % 60}m`, color: "text-accent" },
          { icon: BarChart3, label: "Completed", value: completedTasks, color: "text-success" },
          { icon: TrendingUp, label: "Pending", value: pendingTasks, color: "text-warning" },
          { icon: Flame, label: "Streak", value: `${streak} days`, color: "text-streak" },
          { icon: Award, label: "Avg Quiz", value: `${avgQuizScore}%`, color: "text-primary" },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className="glass neon-card rounded-2xl p-5 text-center animate-neon-breathe">
            <stat.icon className={`w-6 h-6 mx-auto mb-2 ${stat.color}`} />
            <div className="text-2xl font-bold text-foreground">{stat.value}</div>
            <div className="text-xs text-muted-foreground">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="glass neon-card neon-border-accent rounded-2xl p-6 animate-neon-breathe">
          <h2 className="text-base font-semibold text-foreground mb-4">Study Hours (Last 14 Days)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={studyHoursData}>
              <defs>
                <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS.accent} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={COLORS.accent} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={COLORS.muted} />
              <XAxis dataKey="date" tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
              <Tooltip contentStyle={CustomTooltipStyle} formatter={(v: number) => [`${v}h`, "Study Hours"]} />
              <Area type="monotone" dataKey="hours" stroke={COLORS.accent} fill="url(#studyGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass neon-card neon-border-green rounded-2xl p-6 animate-neon-breathe">
          <h2 className="text-base font-semibold text-foreground mb-4">Daily Task Completion</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={completionData}>
              <CartesianGrid strokeDasharray="3 3" stroke={COLORS.muted} />
              <XAxis dataKey="date" tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={CustomTooltipStyle} />
              <Bar dataKey="completed" stackId="a" fill={COLORS.success} radius={[0, 0, 0, 0]} name="Completed" />
              <Bar dataKey="pending" stackId="a" fill={COLORS.muted} radius={[4, 4, 0, 0]} name="Remaining" />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="glass neon-card neon-border-accent rounded-2xl p-6 animate-neon-breathe">
          <h2 className="text-base font-semibold text-foreground mb-4">Study Streak (Last 14 Days)</h2>
          <div className="flex items-end gap-2 justify-center h-[180px] overflow-x-auto pb-2">
            {streakData.map((day, i) => (
              <div key={i} className="flex flex-col items-center gap-2 flex-1">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: day.active ? 100 : 20 }}
                  transition={{ delay: i * 0.05, duration: 0.5 }}
                  className={`w-full max-w-[32px] rounded-lg transition-colors ${
                    day.active ? "bg-streak/80" : "bg-muted/50"
                  }`}
                  style={day.active ? { boxShadow: "0 0 10px hsl(var(--streak) / 0.35)" } : {}}
                  title={`${day.fullDate}: ${day.active ? "Studied" : "No activity"}`}
                />
                <span className="text-[10px] text-muted-foreground">{day.date}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
          className="glass neon-card neon-border-green rounded-2xl p-6 animate-neon-breathe">
          <h2 className="text-base font-semibold text-foreground mb-4">Task Status Overview</h2>
          {statusData.length === 0 ? (
            <p className="text-muted-foreground text-center py-12 text-sm">No tasks yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value">
                  {statusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip contentStyle={CustomTooltipStyle} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "11px", color: chartTickColor }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </motion.div>
      </div>

      {subjectStats.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
          className="glass neon-card neon-border-accent rounded-2xl p-6 animate-neon-breathe">
          <h2 className="text-base font-semibold text-foreground mb-4">Subject Breakdown</h2>
          <div className="space-y-4">
            {subjectStats.map((sub, i) => (
              <motion.div key={sub.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="text-foreground font-medium">{sub.name}</span>
                  <span className="text-muted-foreground">{sub.done}/{sub.total} tasks · {sub.percent}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <motion.div className="h-full bg-primary rounded-full" initial={{ width: 0 }} animate={{ width: `${sub.percent}%` }} transition={{ duration: 1, delay: i * 0.1 }}
                    style={{ boxShadow: "0 0 10px hsl(var(--primary) / 0.4)" }} />
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Quiz Performance Charts */}
      {quizResults.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
            className="glass neon-card neon-border-accent rounded-2xl p-6 animate-neon-breathe">
            <h2 className="text-base font-semibold text-foreground mb-4">Quiz Scores Over Time</h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={quizScoreData}>
                <defs>
                  <linearGradient id="quizGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.muted} />
                <XAxis dataKey="label" tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
                <Tooltip contentStyle={CustomTooltipStyle} formatter={(v: number, name: string) => [`${v}%`, "Score"]}
                  labelFormatter={(label, payload) => {
                    if (payload?.[0]?.payload) {
                      const p = payload[0].payload;
                      return `${p.subject} · ${p.chapter} (${p.correct}/${p.total})`;
                    }
                    return label;
                  }} />
                <Line type="monotone" dataKey="score" stroke={COLORS.primary} strokeWidth={2.5} dot={{ fill: COLORS.primary, r: 4 }} activeDot={{ r: 6, strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
            className="glass neon-card neon-border-green rounded-2xl p-6 animate-neon-breathe">
            <h2 className="text-base font-semibold text-foreground mb-4">Avg Score by Subject</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={quizBySubject}>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.muted} />
                <XAxis dataKey="subject" tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: chartTickColor, fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
                <Tooltip contentStyle={CustomTooltipStyle}
                  formatter={(v: number, name: string) => {
                    if (name === "avgScore") return [`${v}%`, "Avg Score"];
                    return [v, "Quizzes"];
                  }} />
                <Bar dataKey="avgScore" fill={COLORS.accent} radius={[6, 6, 0, 0]} name="avgScore" />
              </BarChart>
            </ResponsiveContainer>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Analytics;
