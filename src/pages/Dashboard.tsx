import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Circle, Flame, AlertTriangle, RefreshCw, BookOpen, Plus, Trash2, ChevronDown, ChevronUp, Trophy } from "lucide-react";
import { useStudyData } from "@/hooks/useStudyData";
import { useCompetitiveData } from "@/hooks/useCompetitiveData";
import { Link } from "react-router-dom";
import ProgressRing from "@/components/ProgressRing";
import PomodoroTimer from "@/components/PomodoroTimer";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow } from "@/hooks/useTutorial";
import { format, differenceInDays, parseISO } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

const tutorialSteps: TutorialStep[] = [
  {
    target: "dashboard-header",
    title: "Welcome to your Dashboard",
    description: "Your command center — exam countdown, progress, streaks and today's tasks all in one place.",
    position: "bottom",
  },
  {
    target: "stats-row",
    title: "Track Your Progress",
    description: "At-a-glance: syllabus completion, daily streak, subjects added and total hours studied.",
    position: "bottom",
  },
  {
    target: "todays-mission",
    title: "Today's Mission",
    description: "Tick tasks off as you go, add new ones with the + button, or hit Rebalance to redistribute overdue and incomplete tasks across the next 7 days.",
    position: "top",
  },
  {
    target: "rebalance-btn",
    title: "Smart Rebalance",
    description: "Falling behind? One click reshuffles all overdue and incomplete tasks evenly across the upcoming week so you never feel buried.",
    position: "bottom",
    highlight: "arrow",
  },
  {
    target: "subjects-section",
    title: "Manage Subjects",
    description: "Add subjects with difficulty levels — they power your quizzes, schedule and analytics breakdowns.",
    position: "top",
  },
  {
    target: "pomodoro-timer",
    title: "Pomodoro Focus Timer",
    description: "Tap this floating button anywhere in the app to start a 25-minute focus session. Completed sessions are auto-logged in Analytics.",
    position: "left",
    highlight: "arrow",
  },
  {
    target: "sidebar-nav",
    title: "Explore Every Feature",
    description: "Use the sidebar to jump to Schedule, AI Quiz, Question Paper generator, Analytics and Settings. Each tab has its own quick walkthrough on first visit!",
    position: "right",
  },
];

const Dashboard = () => {
  const { user } = useAuth();
  const { profile, todayTasks, tasks, progressPercent, streak, updateTaskStatus, deleteTask, addFocusSession, subjects, loading, fetchAll, focusSessions, addSubject, deleteSubject } = useStudyData();
  const { profile: compProfile, metrics: compMetrics } = useCompetitiveData();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-dashboard");
  const [panicMode, setPanicMode] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDifficulty, setNewTaskDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [newTaskSubjectId, setNewTaskSubjectId] = useState<string>("");
  const [showSubjects, setShowSubjects] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectDifficulty, setNewSubjectDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [showAddSubject, setShowAddSubject] = useState(false);

  const daysUntilExam = profile?.target_date ? differenceInDays(parseISO(profile.target_date), new Date()) : null;
  const showPanicButton = daysUntilExam !== null && daysUntilExam <= 7 && daysUntilExam >= 0;

  const displayTasks = panicMode
    ? todayTasks.filter(t => t.weightage === "high" || t.difficulty === "hard")
    : todayTasks;

  const totalFocusMinutes = focusSessions.reduce((sum, s) => sum + s.duration_minutes, 0);
  const totalFocusHours = (totalFocusMinutes / 60).toFixed(1);

  const rebalance = async () => {
    const incomplete = tasks.filter(t => t.status === "incomplete" || (t.status === "pending" && t.due_date && t.due_date < new Date().toISOString().split("T")[0]));
    if (incomplete.length === 0) { toast.info("No incomplete or overdue tasks to rebalance"); return; }
    const futureDays = 7;
    for (let i = 0; i < incomplete.length; i++) {
      const date = new Date();
      date.setDate(date.getDate() + 1 + (i % futureDays));
      await supabase.from("tasks").update({ due_date: date.toISOString().split("T")[0], status: "pending" }).eq("id", incomplete[i].id);
    }
    toast.success(`Rebalanced ${incomplete.length} tasks across the next week!`);
    fetchAll();
  };

  const handleAddTask = async () => {
    if (!newTaskTitle.trim() || !user) return;
    const today = new Date().toISOString().split("T")[0];
    const { error } = await supabase.from("tasks").insert({
      user_id: user.id,
      title: newTaskTitle.trim(),
      difficulty: newTaskDifficulty,
      due_date: today,
      subject_id: newTaskSubjectId || null,
      weightage: newTaskDifficulty === "hard" ? "high" : newTaskDifficulty === "medium" ? "medium" : "low",
      status: "pending",
    });
    if (error) { toast.error("Failed to add task"); return; }
    toast.success("Task added!");
    setNewTaskTitle("");
    setNewTaskDifficulty("medium");
    setNewTaskSubjectId("");
    setShowAddTask(false);
    fetchAll();
  };

  const handleDelete = async (taskId: string) => {
    await deleteTask(taskId);
    toast.success("Task deleted");
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      <FeatureTutorial steps={tutorialSteps} storageKey="studyflow-tutorial-dashboard" forceShow={forceTutorial} />
      <div data-tour="dashboard-header" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground neon-text-primary">
            {profile?.exam_name ? `Preparing for ${profile.exam_name}` : "Your Dashboard"}
          </h1>
          {profile?.target_date && (
            <p className="text-muted-foreground mt-1">
              {daysUntilExam !== null && daysUntilExam >= 0
                ? `${daysUntilExam} days until exam · ${format(parseISO(profile.target_date), "MMM d, yyyy")}`
                : "Exam date has passed"}
            </p>
          )}
        </div>
        {showPanicButton && (
          <motion.button
            onClick={() => setPanicMode(!panicMode)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition-all ${
              panicMode ? "bg-destructive text-destructive-foreground glow-primary" : "bg-warning text-warning-foreground"
            }`}
            animate={panicMode ? { scale: [1, 1.02, 1] } : {}}
            transition={{ repeat: Infinity, duration: 1.5 }}
          >
            <AlertTriangle className="w-5 h-5" />
            {panicMode ? "Exit Panic Mode" : "🚨 Panic Mode"}
          </motion.button>
        )}
      </div>

      {/* Neon separator */}
      <div className="neon-line" />

      {/* Stats Row */}
      <div data-tour="stats-row" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}
          className="glass neon-card rounded-2xl p-6 flex items-center justify-center animate-neon-breathe">
          <ProgressRing percent={progressPercent} />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
          className="glass neon-card neon-border-green rounded-2xl p-6 flex flex-col items-center justify-center animate-neon-breathe">
          <Flame className="w-10 h-10 text-streak mb-2 animate-float" />
          <span className="text-3xl font-bold text-foreground">{streak}</span>
          <span className="text-sm text-muted-foreground">Day Streak</span>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }}
          className="glass neon-card neon-border-accent rounded-2xl p-6 flex flex-col items-center justify-center animate-neon-breathe">
          <BookOpen className="w-10 h-10 text-accent mb-2" />
          <span className="text-3xl font-bold text-foreground">{subjects.length}</span>
          <span className="text-sm text-muted-foreground">Subjects</span>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }}
          className="glass neon-card neon-border-green rounded-2xl p-6 flex flex-col items-center justify-center animate-neon-breathe">
          <svg className="w-10 h-10 text-success mb-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span className="text-3xl font-bold text-foreground">{totalFocusHours}</span>
          <span className="text-sm text-muted-foreground">Hours Studied</span>
        </motion.div>
      </div>

      {/* Competitive sync banner */}
      {compProfile && (
        <Link to="/competitive" className="block">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-2xl p-4 sm:p-5 border border-orange-500/30 bg-gradient-to-r from-orange-500/15 via-red-500/10 to-amber-500/10 hover:shadow-lg hover:shadow-orange-500/20 transition-all">
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-orange-500/20 rounded-full blur-3xl" />
            <div className="relative flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-md shadow-orange-500/30">
                  <Trophy className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground">{compProfile.exam_type === "Custom" ? compProfile.custom_exam_name : compProfile.exam_type} Prep</div>
                  <div className="text-xs text-muted-foreground">{compMetrics.completedChapters}/{compMetrics.totalChapters} chapters · {compMetrics.focusMinutesToday}m focus today · {compMetrics.streak}🔥</div>
                </div>
              </div>
              <div className="text-xs font-semibold text-orange-400">Open →</div>
            </div>
            <div className="relative h-1.5 rounded-full bg-secondary/50 mt-3 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-orange-500 to-red-500" style={{ width: `${compMetrics.syllabusProgress}%` }} />
            </div>
          </motion.div>
        </Link>
      )}

      {/* Today's Mission */}
      <motion.div data-tour="todays-mission" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
        className="glass neon-card neon-border-accent rounded-2xl p-6 animate-neon-breathe">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">Today's Mission</h2>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowAddTask(!showAddTask)} className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors">
              <Plus className="w-4 h-4" /> Add Task
            </button>
            <button data-tour="rebalance-btn" onClick={rebalance} className="flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors">
              <RefreshCw className="w-4 h-4" /> Rebalance
            </button>
          </div>
        </div>

        {showAddTask && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="mb-4 p-4 rounded-xl bg-secondary/30 border border-border/50 space-y-3"
          >
            <input
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              placeholder="What do you need to study?"
              className="w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
              onKeyDown={e => e.key === "Enter" && handleAddTask()}
            />
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex gap-1">
                {(["easy", "medium", "hard"] as const).map(d => (
                  <button
                    key={d}
                    onClick={() => setNewTaskDifficulty(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                      newTaskDifficulty === d
                        ? d === "hard" ? "bg-destructive/20 text-destructive border-destructive/30"
                          : d === "medium" ? "bg-warning/20 text-warning border-warning/30"
                          : "bg-success/20 text-success border-success/30"
                        : "bg-secondary/30 text-muted-foreground border-transparent"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              {subjects.length > 0 && (
                <select
                  value={newTaskSubjectId}
                  onChange={e => setNewTaskSubjectId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-secondary/50 border border-border text-foreground text-xs focus:outline-none"
                >
                  <option value="">No subject</option>
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              )}
              <button
                onClick={handleAddTask}
                disabled={!newTaskTitle.trim()}
                className="ml-auto px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all neon-btn"
              >
                Add
              </button>
            </div>
          </motion.div>
        )}

        {displayTasks.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">No tasks for today. {panicMode ? "No high-priority tasks found." : "Add tasks or complete onboarding to get started!"}</p>
        ) : (
          <div className="space-y-3">
            {displayTasks.map((task, i) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`flex items-center gap-3 p-3 rounded-xl bg-secondary/30 hover:bg-secondary/50 transition-all group ${task.status === "completed" ? "neon-border-green" : "neon-border-accent"}`}
              >
                <button
                  onClick={() => updateTaskStatus(task.id, task.status === "completed" ? "pending" : "completed")}
                  className="flex-shrink-0"
                >
                  {task.status === "completed" ? (
                    <CheckCircle2 className="w-5 h-5 text-success" />
                  ) : (
                    <Circle className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  )}
                </button>
                <span className={`flex-1 font-medium text-sm sm:text-base ${task.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>
                  {task.title}
                </span>
                {task.status === "review" && (
                  <span className="text-xs px-2 py-0.5 rounded-lg bg-accent/20 text-accent font-medium">Review</span>
                )}
                <span className={`text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg font-medium ${
                  task.difficulty === "hard" ? "bg-destructive/20 text-destructive" :
                  task.difficulty === "medium" ? "bg-warning/20 text-warning" :
                  "bg-success/20 text-success"
                }`}>
                  {task.difficulty}
                </span>
                {task.status !== "completed" && task.status !== "incomplete" && (
                  <button
                    onClick={() => updateTaskStatus(task.id, "incomplete")}
                    className="text-xs text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                  >
                    Skip
                  </button>
                )}
                <button
                  onClick={() => handleDelete(task.id)}
                  className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      {/* My Subjects */}
      <motion.div data-tour="subjects-section" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="glass neon-card neon-border-accent rounded-2xl p-6 animate-neon-breathe">
        <button onClick={() => setShowSubjects(!showSubjects)} className="flex items-center justify-between w-full">
          <h2 className="text-lg font-semibold text-foreground">My Subjects ({subjects.length})</h2>
          {showSubjects ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
        </button>
        <AnimatePresence>
          {showSubjects && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-4 space-y-3">
              {subjects.map(s => (
                <div key={s.id} className={`flex items-center justify-between p-3 rounded-xl bg-secondary/30 ${s.difficulty === "easy" ? "neon-border-green" : "neon-border-accent"}`}>
                  <span className="font-medium text-foreground">{s.name}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-1 rounded-lg font-medium ${
                      s.difficulty === "hard" ? "bg-destructive/20 text-destructive" :
                      s.difficulty === "medium" ? "bg-warning/20 text-warning" :
                      "bg-success/20 text-success"
                    }`}>{s.difficulty}</span>
                    <button onClick={() => { deleteSubject(s.id); toast.success("Subject deleted"); }} className="text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {showAddSubject ? (
                <div className="p-4 rounded-xl bg-secondary/30 border border-border/50 space-y-3">
                  <input value={newSubjectName} onChange={e => setNewSubjectName(e.target.value)} placeholder="Subject name" className="w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" onKeyDown={e => { if (e.key === "Enter" && newSubjectName.trim()) { addSubject(newSubjectName.trim(), newSubjectDifficulty); setNewSubjectName(""); setShowAddSubject(false); toast.success("Subject added!"); }}} />
                  <div className="flex items-center gap-3">
                    <div className="flex gap-1">
                      {(["easy", "medium", "hard"] as const).map(d => (
                        <button key={d} onClick={() => setNewSubjectDifficulty(d)} className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                          newSubjectDifficulty === d
                            ? d === "hard" ? "bg-destructive/20 text-destructive border-destructive/30" : d === "medium" ? "bg-warning/20 text-warning border-warning/30" : "bg-success/20 text-success border-success/30"
                            : "bg-secondary/30 text-muted-foreground border-transparent"
                        }`}>{d}</button>
                      ))}
                    </div>
                    <button onClick={() => { if (newSubjectName.trim()) { addSubject(newSubjectName.trim(), newSubjectDifficulty); setNewSubjectName(""); setShowAddSubject(false); toast.success("Subject added!"); }}} disabled={!newSubjectName.trim()} className="ml-auto px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all neon-btn">Add</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setShowAddSubject(true)} className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors">
                  <Plus className="w-4 h-4" /> Add Subject
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <PomodoroTimer onSessionComplete={addFocusSession} />
    </div>
  );
};

export default Dashboard;
