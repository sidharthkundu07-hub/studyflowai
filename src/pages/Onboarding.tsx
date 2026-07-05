import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowLeft, Plus, Trash2, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

interface SubjectInput {
  name: string;
  difficulty: "easy" | "medium" | "hard";
}

const Onboarding = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 1
  const [examName, setExamName] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [targetScore, setTargetScore] = useState("");

  // Step 2
  const [subjects, setSubjects] = useState<SubjectInput[]>([{ name: "", difficulty: "medium" }]);

  // Step 3
  const [startTime, setStartTime] = useState("17:00");
  const [endTime, setEndTime] = useState("21:00");

  // Step 4
  const [syllabusPaste, setSyllabusPaste] = useState("");

  const addSubject = () => setSubjects([...subjects, { name: "", difficulty: "medium" }]);
  const removeSubject = (i: number) => setSubjects(subjects.filter((_, idx) => idx !== i));
  const updateSubject = (i: number, field: keyof SubjectInput, value: string) => {
    setSubjects(subjects.map((s, idx) => idx === i ? { ...s, [field]: value } : s));
  };

  const handleComplete = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Upsert profile
      await supabase.from("profiles").upsert({
        user_id: user.id,
        exam_name: examName,
        target_date: targetDate || null,
        target_score: targetScore || null,
        study_start_time: startTime,
        study_end_time: endTime,
        onboarding_complete: true,
      }, { onConflict: "user_id" });

      // Insert subjects
      const validSubjects = subjects.filter(s => s.name.trim());
      if (validSubjects.length > 0) {
        const { data: inserted } = await supabase.from("subjects").insert(
          validSubjects.map(s => ({ user_id: user.id, name: s.name, difficulty: s.difficulty }))
        ).select();

        // Create initial tasks from subjects
        if (inserted) {
          const today = new Date();
          const tasks = inserted.map((sub, i) => {
            const date = new Date(today);
            date.setDate(date.getDate() + i);
            return {
              user_id: user.id,
              subject_id: sub.id,
              title: `Study: ${sub.name}`,
              status: "pending" as const,
              difficulty: sub.difficulty,
              due_date: date.toISOString().split("T")[0],
              weightage: sub.difficulty === "hard" ? "high" as const : sub.difficulty === "medium" ? "medium" as const : "low" as const,
            };
          });
          await supabase.from("tasks").insert(tasks);
        }
      }

      // Parse syllabus text into additional tasks (placeholder logic)
      if (syllabusPaste.trim()) {
        const lines = syllabusPaste.split("\n").filter(l => l.trim());
        const today = new Date();
        const syllTasks = lines.slice(0, 20).map((line, i) => {
          const date = new Date(today);
          date.setDate(date.getDate() + i + validSubjects.length);
          return {
            user_id: user.id,
            title: line.trim().slice(0, 100),
            status: "pending" as const,
            difficulty: "medium" as const,
            due_date: date.toISOString().split("T")[0],
            weightage: "medium" as const,
          };
        });
        if (syllTasks.length > 0) await supabase.from("tasks").insert(syllTasks);
      }

      toast.success("Study plan created!");
      navigate("/");
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    } finally {
      setLoading(false);
    }
  };

  const canNext = () => {
    if (step === 1) return examName.trim().length > 0;
    if (step === 2) return subjects.some(s => s.name.trim());
    return true;
  };

  const difficultyColors: Record<string, string> = {
    easy: "bg-success/20 text-success border-success/30",
    medium: "bg-warning/20 text-warning border-warning/30",
    hard: "bg-destructive/20 text-destructive border-destructive/30",
  };

  return (
    <div className="min-h-screen mesh-gradient flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-lg">
        <div className="glass rounded-2xl p-8">
          {/* Progress */}
          <div className="flex items-center gap-2 mb-8">
            {[1, 2, 3, 4].map(s => (
              <div key={s} className={`flex-1 h-1.5 rounded-full transition-colors ${s <= step ? "bg-primary" : "bg-muted"}`} />
            ))}
          </div>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
                <h2 className="text-xl font-bold text-foreground">What are you preparing for?</h2>
                <input value={examName} onChange={e => setExamName(e.target.value)} placeholder="e.g., SAT, MCAT, Final Exams"
                  className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">Target Date</label>
                    <input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">Target Score</label>
                    <input value={targetScore} onChange={e => setTargetScore(e.target.value)} placeholder="e.g., 1500"
                      className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
                <h2 className="text-xl font-bold text-foreground">Add your subjects</h2>
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {subjects.map((sub, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input value={sub.name} onChange={e => updateSubject(i, "name", e.target.value)} placeholder="Subject name"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                      <div className="flex gap-1">
                        {(["easy", "medium", "hard"] as const).map(d => (
                          <button key={d} onClick={() => updateSubject(i, "difficulty", d)}
                            className={`px-2 py-1 rounded-lg text-xs font-medium border transition-all ${sub.difficulty === d ? difficultyColors[d] : "bg-secondary/30 text-muted-foreground border-transparent"}`}>
                            {d}
                          </button>
                        ))}
                      </div>
                      {subjects.length > 1 && (
                        <button onClick={() => removeSubject(i)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                      )}
                    </div>
                  ))}
                </div>
                <button onClick={addSubject} className="flex items-center gap-2 text-sm text-primary hover:text-primary/80">
                  <Plus className="w-4 h-4" /> Add Subject
                </button>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
                <h2 className="text-xl font-bold text-foreground">Daily Study Window</h2>
                <p className="text-muted-foreground text-sm">When do you usually study?</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">Start</label>
                    <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">End</label>
                    <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="s4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold text-foreground">Smart Paste</h2>
                </div>
                <p className="text-muted-foreground text-sm">Paste your syllabus or topic list. Each line becomes a study task.</p>
                <textarea value={syllabusPaste} onChange={e => setSyllabusPaste(e.target.value)} rows={8} placeholder={"Chapter 1: Introduction to Biology\nChapter 2: Cell Structure\nChapter 3: Genetics\n..."}
                  className="w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none text-sm" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation */}
          <div className="flex items-center justify-between mt-8">
            {step > 1 ? (
              <button onClick={() => setStep(step - 1)} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : <div />}

            {step < 4 ? (
              <button onClick={() => setStep(step + 1)} disabled={!canNext()}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-all disabled:opacity-50">
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={handleComplete} disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-all glow-primary disabled:opacity-50">
                {loading ? "Creating Plan..." : "Launch StudyFlow"} <Sparkles className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Onboarding;
