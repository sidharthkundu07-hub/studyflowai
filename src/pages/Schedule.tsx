import { useState } from "react";
import { useStudyData } from "@/hooks/useStudyData";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";
import { CheckCircle2, Circle, Clock, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow } from "@/hooks/useTutorial";

const scheduleSteps: TutorialStep[] = [
  { target: "schedule-header", title: "Your Full Schedule", description: "Every task you've created — grouped by day — so you can plan ahead and review what's coming up.", position: "bottom" },
  { target: "schedule-add", title: "Add a Task Anytime", description: "Create tasks with a due date, difficulty and subject. They'll appear here and on your Dashboard mission for that day.", position: "bottom", highlight: "arrow" },
];

const Schedule = () => {
  const { user } = useAuth();
  const { tasks, subjects, updateTaskStatus, deleteTask, loading, fetchAll } = useStudyData();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-schedule");
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [subjectId, setSubjectId] = useState("");

  const grouped = tasks.reduce<Record<string, typeof tasks>>((acc, task) => {
    const key = task.due_date || "Unscheduled";
    if (!acc[key]) acc[key] = [];
    acc[key].push(task);
    return acc;
  }, {});

  const sortedDates = Object.keys(grouped).sort();

  const handleAdd = async () => {
    if (!title.trim() || !user) return;
    const { error } = await supabase.from("tasks").insert({
      user_id: user.id,
      title: title.trim(),
      difficulty,
      due_date: dueDate || null,
      subject_id: subjectId || null,
      weightage: difficulty === "hard" ? "high" : difficulty === "medium" ? "medium" : "low",
      status: "pending",
    });
    if (error) { toast.error("Failed to add task"); return; }
    toast.success("Task added!");
    setTitle("");
    setDueDate("");
    setDifficulty("medium");
    setSubjectId("");
    setShowAdd(false);
    fetchAll();
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <FeatureTutorial steps={scheduleSteps} storageKey="studyflow-tutorial-schedule" forceShow={forceTutorial} />
      <div data-tour="schedule-header" className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground neon-text-primary" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Full Schedule</h1>
        <button data-tour="schedule-add" onClick={() => setShowAdd(!showAdd)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-all neon-btn">
          <Plus className="w-4 h-4" /> Add Task
        </button>
      </div>

      <div className="neon-line" />

      {showAdd && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="glass neon-card neon-border-accent rounded-2xl p-5 space-y-3 animate-neon-breathe">
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title"
            className="w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
            onKeyDown={e => e.key === "Enter" && handleAdd()}
          />
          <div className="flex flex-wrap items-center gap-3">
            <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-secondary/50 border border-border text-foreground text-sm focus:outline-none" />
            <div className="flex gap-1">
              {(["easy", "medium", "hard"] as const).map(d => (
                <button key={d} onClick={() => setDifficulty(d)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                    difficulty === d
                      ? d === "hard" ? "bg-destructive/20 text-destructive border-destructive/30"
                        : d === "medium" ? "bg-warning/20 text-warning border-warning/30"
                        : "bg-success/20 text-success border-success/30"
                      : "bg-secondary/30 text-muted-foreground border-transparent"
                  }`}>{d}</button>
              ))}
            </div>
            {subjects.length > 0 && (
              <select value={subjectId} onChange={e => setSubjectId(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-secondary/50 border border-border text-foreground text-xs focus:outline-none">
                <option value="">No subject</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
            <button onClick={handleAdd} disabled={!title.trim()}
              className="ml-auto px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all">
              Add
            </button>
          </div>
        </motion.div>
      )}

      {sortedDates.length === 0 ? (
        <div className="glass neon-card neon-border-accent rounded-2xl p-12 text-center animate-neon-breathe">
          <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No tasks yet. Complete onboarding or add tasks to build your schedule.</p>
        </div>
      ) : (
        sortedDates.map(date => (
          <div key={date} className="glass neon-card neon-border-accent rounded-2xl p-5 animate-neon-breathe">
            <h3 className="text-sm font-semibold text-primary mb-3">
              {date === "Unscheduled" ? date : format(parseISO(date), "EEEE, MMM d, yyyy")}
            </h3>
            <div className="space-y-2">
              {grouped[date].map((task, i) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className={`flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/30 transition-colors group ${task.status === "completed" ? "neon-border-green" : "neon-border-accent"}`}
                >
                  <button onClick={() => updateTaskStatus(task.id, task.status === "completed" ? "pending" : "completed")} className="flex-shrink-0">
                    {task.status === "completed" ? <CheckCircle2 className="w-5 h-5 text-success" /> : <Circle className="w-5 h-5 text-muted-foreground group-hover:text-primary" />}
                  </button>
                  <span className={`flex-1 text-sm ${task.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>{task.title}</span>
                  <span className={`text-xs px-1.5 sm:px-2 py-0.5 rounded-lg font-medium flex-shrink-0 ${
                    task.difficulty === "hard" ? "bg-destructive/20 text-destructive" :
                    task.difficulty === "medium" ? "bg-warning/20 text-warning" :
                    "bg-success/20 text-success"
                  }`}>{task.difficulty}</span>
                   {task.status === "review" && <span className="text-xs px-2 py-0.5 rounded bg-accent/20 text-accent">Review</span>}
                   <button onClick={() => { deleteTask(task.id); toast.success("Task deleted"); }} className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100">
                     <Trash2 className="w-4 h-4" />
                   </button>
                 </motion.div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default Schedule;
