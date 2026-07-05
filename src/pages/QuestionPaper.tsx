import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, ChevronRight, ChevronLeft, Loader2, Eye, EyeOff, History, Trash2, ArrowLeft, Plus, X, Check, ChevronDown } from "lucide-react";
import { useStudyData } from "@/hooks/useStudyData";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format } from "date-fns";
import { getChaptersForClassSubject } from "@/data/cbseChapters";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow } from "@/hooks/useTutorial";

const qpSteps: TutorialStep[] = [
  { target: "qp-header", title: "Question Paper Generator", description: "Generate full mock papers with sections, marks distribution and model answers — exam-style preparation in one click.", position: "bottom" },
  { target: "qp-history", title: "Saved Papers", description: "All papers you've generated are saved here for revision later.", position: "bottom", highlight: "arrow" },
];

interface SubPart {
  part: string;
  question: string;
  marks: number;
  modelAnswer: string;
}

interface Question {
  questionNumber: number;
  question: string;
  marks: number;
  modelAnswer: string;
  subParts?: SubPart[];
}

interface Section {
  sectionName: string;
  sectionType: string;
  questions: Question[];
}

interface QuestionPaperData {
  title: string;
  totalMarks: number;
  sections: Section[];
}

interface SavedPaper {
  id: string;
  class_name: string;
  subject: string;
  chapter: string;
  difficulty: string;
  total_marks: number;
  paper_data: QuestionPaperData;
  created_at: string;
}

const classes = ["Class 9", "Class 10", "Class 11", "Class 12"];
const difficulties = ["easy", "medium", "hard"] as const;

const QuestionPaper = () => {
  const { user } = useAuth();
  const { subjects } = useStudyData();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-question-paper");
  const [step, setStep] = useState(1);
  const [selectedClass, setSelectedClass] = useState("");
  const [customClass, setCustomClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [chapters, setChapters] = useState<string[]>([""]);
  const [chapterInput, setChapterInput] = useState("");
  const [chapterDropdownOpen, setChapterDropdownOpen] = useState(false);
  const [marks, setMarks] = useState(25);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [loading, setLoading] = useState(false);
  const [paper, setPaper] = useState<QuestionPaperData | null>(null);
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<SavedPaper[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [viewingPaper, setViewingPaper] = useState<SavedPaper | null>(null);

  const classValue = selectedClass === "custom" ? customClass : selectedClass;
  const subjectValue = selectedSubject === "custom" ? customSubject : selectedSubject;

  const availableChapters = useMemo(
    () => getChaptersForClassSubject(classValue, subjectValue),
    [classValue, subjectValue]
  );

  const fetchHistory = useCallback(async () => {
    if (!user) return;
    setHistoryLoading(true);
    const { data } = await supabase
      .from("question_papers")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setHistory(data as unknown as SavedPaper[]);
    setHistoryLoading(false);
  }, [user]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  // Reset chapters when class or subject changes
  useEffect(() => { setChapters([""]); }, [classValue, subjectValue]);

  const canNext = () => {
    if (step === 1) return !!classValue;
    if (step === 2) return !!subjectValue;
    if (step === 3) return chapters.some(c => c.trim() !== "") && marks >= 25;
    return true;
  };

  const generatePaper = async () => {
    setLoading(true);
    try {
      const chaptersStr = chapters.filter(c => c.trim()).join(", ");
      const { data, error } = await supabase.functions.invoke("generate-question-paper", {
        body: { class: classValue, subject: subjectValue, chapter: chaptersStr, marks, difficulty },
      });
      if (error) throw error;
      if (data?.sections) {
        setPaper(data);
        setStep(5);
        setShowAnswers({});
        // Auto-save
        if (user) {
          const savedChaptersStr = chapters.filter(c => c.trim()).join(", ");
          await supabase.from("question_papers").insert({
            user_id: user.id,
            class_name: classValue,
            subject: subjectValue,
            chapter: savedChaptersStr,
            difficulty,
            total_marks: data.totalMarks || marks,
            paper_data: data,
          } as any);
          fetchHistory();
          toast.success("Question paper saved!");
        }
      } else {
        toast.error("Failed to generate question paper");
      }
    } catch (e: any) {
      console.error(e);
      if (e?.message?.includes("429")) toast.error("Rate limited, please try again shortly.");
      else if (e?.message?.includes("402")) toast.error("Credits exhausted. Please add funds.");
      else toast.error("Failed to generate question paper. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const deletePaper = async (id: string) => {
    await supabase.from("question_papers").delete().eq("id", id);
    setHistory(prev => prev.filter(p => p.id !== id));
    toast.success("Question paper deleted");
  };

  const toggleAnswer = (key: string) => {
    setShowAnswers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllAnswers = (paperData: QuestionPaperData) => {
    const allKeys: string[] = [];
    paperData.sections.forEach((sec, si) => {
      sec.questions.forEach((q, qi) => {
        allKeys.push(`${si}-${qi}`);
        q.subParts?.forEach((_, pi) => allKeys.push(`${si}-${qi}-${pi}`));
      });
    });
    const allShown = allKeys.every(k => showAnswers[k]);
    const next: Record<string, boolean> = {};
    allKeys.forEach(k => (next[k] = !allShown));
    setShowAnswers(next);
  };

  const resetPaper = () => {
    setStep(1);
    setSelectedClass("");
    setCustomClass("");
    setSelectedSubject("");
    setCustomSubject("");
    setChapters([""]);
    setChapterInput("");
    setMarks(25);
    setDifficulty("medium");
    setPaper(null);
    setShowAnswers({});
    setViewingPaper(null);
  };

  const sectionTypeColor = (type: string) => {
    switch (type) {
      case "very_short": return "text-accent";
      case "short": return "text-primary";
      case "long": return "text-success";
      case "case_based": return "text-warning";
      default: return "text-foreground";
    }
  };

  const renderPaper = (paperData: QuestionPaperData, meta?: { classValue: string; subjectValue: string; chapter: string; difficulty: string }) => (
    <motion.div key="paper" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="glass neon-card rounded-2xl p-6 text-center space-y-2">
        <h2 className="text-xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
          {paperData.title}
        </h2>
        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground flex-wrap">
          {meta && <>
            <span>{meta.classValue}</span>
            <span>{meta.subjectValue}</span>
            <span>{meta.chapter}</span>
            <span className="capitalize">{meta.difficulty}</span>
          </>}
          <span className="font-semibold text-foreground">Total: {paperData.totalMarks} marks</span>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button onClick={() => toggleAllAnswers(paperData)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-primary/15 text-primary hover:bg-primary/25 transition-all">
            {Object.values(showAnswers).some(v => v) ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {Object.values(showAnswers).some(v => v) ? "Hide All Answers" : "Show All Answers"}
          </button>
          <button onClick={resetPaper}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-secondary/50 text-foreground hover:bg-secondary/70 transition-all">
            {viewingPaper ? "Back" : "New Paper"}
          </button>
        </div>
      </div>

      {paperData.sections.map((section, si) => (
        <div key={si} className="space-y-4">
          <h3 className={`text-lg font-bold ${sectionTypeColor(section.sectionType)}`} style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            {section.sectionName}
          </h3>
          {section.questions.map((q, qi) => {
            const key = `${si}-${qi}`;
            return (
              <motion.div key={qi} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: qi * 0.05 }}
                className="glass neon-border rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-foreground flex-1">
                    <span className="text-primary mr-2 font-bold">Q{q.questionNumber}.</span>
                    {q.question}
                  </p>
                  <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-primary/15 text-primary flex-shrink-0">
                    [{q.marks} {q.marks === 1 ? "mark" : "marks"}]
                  </span>
                </div>

                {q.subParts && q.subParts.length > 0 && (
                  <div className="ml-6 space-y-3 border-l-2 border-primary/20 pl-4">
                    {q.subParts.map((sp, pi) => {
                      const subKey = `${si}-${qi}-${pi}`;
                      return (
                        <div key={pi} className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm text-foreground">
                              <span className="text-primary font-semibold mr-1">({sp.part})</span>
                              {sp.question}
                            </p>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-secondary/50 text-muted-foreground flex-shrink-0">
                              [{sp.marks}]
                            </span>
                          </div>
                          <button onClick={() => toggleAnswer(subKey)}
                            className="flex items-center gap-1 text-xs text-accent hover:text-accent/80 transition-colors">
                            {showAnswers[subKey] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {showAnswers[subKey] ? "Hide" : "Show"} Answer
                          </button>
                          {showAnswers[subKey] && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                              className="text-sm text-success bg-success/5 p-3 rounded-xl border border-success/20">
                              {sp.modelAnswer}
                            </motion.div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {(!q.subParts || q.subParts.length === 0) && (
                  <>
                    <button onClick={() => toggleAnswer(key)}
                      className="flex items-center gap-1.5 text-sm text-accent hover:text-accent/80 transition-colors">
                      {showAnswers[key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      {showAnswers[key] ? "Hide Answer" : "Show Model Answer"}
                    </button>
                    {showAnswers[key] && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                        className="text-sm text-success bg-success/5 p-4 rounded-xl border border-success/20">
                        {q.modelAnswer}
                      </motion.div>
                    )}
                  </>
                )}
              </motion.div>
            );
          })}
        </div>
      ))}
    </motion.div>
  );

  // Viewing a saved paper
  if (viewingPaper) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <button onClick={() => { setViewingPaper(null); setShowAnswers({}); }} className="flex items-center gap-1 text-sm text-primary hover:text-primary/80 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to History
        </button>
        {renderPaper(viewingPaper.paper_data, {
          classValue: viewingPaper.class_name,
          subjectValue: viewingPaper.subject,
          chapter: viewingPaper.chapter,
          difficulty: viewingPaper.difficulty,
        })}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <FeatureTutorial steps={qpSteps} storageKey="studyflow-tutorial-question-paper" forceShow={forceTutorial} />
      <div data-tour="qp-header" className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="w-8 h-8 text-primary neon-text-primary" />
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Question Paper Generator
          </h1>
        </div>
        <button onClick={() => { setShowHistory(!showHistory); setShowAnswers({}); }}
          data-tour="qp-history"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all hover:bg-secondary/50 text-muted-foreground hover:text-foreground">
          <History className="w-4 h-4" />
          <span className="hidden sm:inline">History</span>
        </button>
      </div>

      <div className="neon-line" />

      {showHistory ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Paper History</h2>
            <button onClick={() => setShowHistory(false)} className="text-sm text-primary hover:text-primary/80">Back to Generator</button>
          </div>
          {historyLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-primary animate-spin" /></div>
          ) : history.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No saved papers yet. Generate one to get started!</div>
          ) : (
            history.map((p, i) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="glass neon-border rounded-2xl p-5 flex items-center justify-between group">
                <div className="space-y-1 min-w-0 flex-1 cursor-pointer" onClick={() => { setViewingPaper(p); setShowHistory(false); setShowAnswers({}); }}>
                  <span className="font-semibold text-foreground truncate block">{p.subject} — {p.chapter}</span>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                    <span>{p.class_name}</span>
                    <span className="capitalize">{p.difficulty}</span>
                    <span className="font-semibold text-foreground">{p.total_marks} marks</span>
                    <span>{format(new Date(p.created_at), "MMM d, yyyy")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                  <button onClick={() => { setViewingPaper(p); setShowHistory(false); setShowAnswers({}); }} className="text-primary hover:text-primary/80 transition-colors">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button onClick={() => deletePaper(p.id)} className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </motion.div>
      ) : (
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="glass neon-border rounded-2xl p-12 flex flex-col items-center gap-4">
              <Loader2 className="w-10 h-10 text-primary animate-spin" />
              <p className="text-muted-foreground">Generating your question paper with AI...</p>
              {marks > 40 && <p className="text-xs text-muted-foreground/70">Higher mark papers may take a bit longer to generate.</p>}
            </motion.div>
          ) : step === 5 && paper ? (
            renderPaper(paper, { classValue, subjectValue, chapter: chapters.filter(c => c.trim()).join(", "), difficulty })
          ) : (
            <>
              {step < 5 && !loading && (
                <div className="flex gap-2 mb-2">
                  {[1, 2, 3, 4].map(s => (
                    <div key={s} className={`h-1.5 flex-1 rounded-full transition-all ${s <= step ? "bg-primary neon-glow-accent-sm" : "bg-secondary/50"}`} />
                  ))}
                </div>
              )}

              {step === 1 && (
                <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="glass neon-border rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-foreground">Select Your Class</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {classes.map(c => (
                      <button key={c} onClick={() => { setSelectedClass(c); setCustomClass(""); }}
                        className={`p-4 rounded-xl border text-sm font-medium transition-all ${selectedClass === c ? "bg-primary/15 border-primary/40 text-primary neon-glow-accent-sm" : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"}`}>{c}</button>
                    ))}
                  </div>
                  <div>
                    <button onClick={() => setSelectedClass("custom")} className={`text-sm ${selectedClass === "custom" ? "text-primary" : "text-muted-foreground"} hover:text-primary transition-colors`}>Or enter custom...</button>
                    {selectedClass === "custom" && (
                      <input value={customClass} onChange={e => setCustomClass(e.target.value)} placeholder="e.g. College Year 1"
                        className="mt-2 w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                    )}
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="glass neon-border rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-foreground">Select Subject</h2>
                  {subjects.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                      {subjects.map(s => (
                        <button key={s.id} onClick={() => { setSelectedSubject(s.name); setCustomSubject(""); }}
                          className={`p-4 rounded-xl border text-sm font-medium transition-all ${selectedSubject === s.name ? "bg-primary/15 border-primary/40 text-primary neon-glow-accent-sm" : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"}`}>{s.name}</button>
                      ))}
                    </div>
                  )}
                  <div>
                    <button onClick={() => setSelectedSubject("custom")} className={`text-sm ${selectedSubject === "custom" ? "text-primary" : "text-muted-foreground"} hover:text-primary transition-colors`}>Or enter custom subject...</button>
                    {selectedSubject === "custom" && (
                      <input value={customSubject} onChange={e => setCustomSubject(e.target.value)} placeholder="e.g. Physics"
                        className="mt-2 w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                    )}
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="glass neon-border rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-foreground">Chapters & Marks</h2>

                  {availableChapters.length > 0 ? (
                    <div className="space-y-3">
                      {/* Selected chapters tags */}
                      {chapters.filter(c => c.trim()).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {chapters.filter(c => c.trim()).map((ch, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/15 border border-primary/30 text-primary text-sm">
                              {ch}
                              <button onClick={() => {
                                const next = chapters.filter(c => c !== ch);
                                setChapters(next.length ? next : [""]);
                              }} className="hover:text-destructive transition-colors">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Dropdown trigger */}
                      <div className="relative">
                        <button
                          onClick={() => setChapterDropdownOpen(!chapterDropdownOpen)}
                          className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-secondary/50 border border-border text-sm text-foreground hover:bg-secondary/70 transition-all"
                        >
                          <span className="text-muted-foreground">
                            {chapters.filter(c => c.trim()).length > 0
                              ? `${chapters.filter(c => c.trim()).length} chapter(s) selected`
                              : "Select chapters..."}
                          </span>
                          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${chapterDropdownOpen ? "rotate-180" : ""}`} />
                        </button>

                        {chapterDropdownOpen && (
                          <div className="absolute z-50 mt-1 w-full max-h-60 overflow-y-auto rounded-xl bg-popover border border-border shadow-lg p-1">
                            {availableChapters.map((ch) => {
                              const isSelected = chapters.includes(ch);
                              return (
                                <button
                                  key={ch}
                                  onClick={() => {
                                    if (isSelected) {
                                      const next = chapters.filter(c => c !== ch);
                                      setChapters(next.length ? next : [""]);
                                    } else {
                                      const next = chapters.filter(c => c.trim() !== "");
                                      setChapters([...next, ch]);
                                    }
                                  }}
                                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-all ${
                                    isSelected ? "bg-primary/15 text-primary" : "text-foreground hover:bg-secondary/50"
                                  }`}
                                >
                                  <div className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center border ${isSelected ? "bg-primary border-primary" : "border-muted-foreground/40"}`}>
                                    {isSelected && <Check className="w-3 h-3 text-primary-foreground" />}
                                  </div>
                                  <span className="truncate">{ch}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Custom chapter input */}
                      <div>
                        <button
                          onClick={() => setChapters([...chapters.filter(c => c.trim()), ""])}
                          className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors"
                        >
                          <Plus className="w-4 h-4" /> Add custom chapter
                        </button>
                        {chapters.map((ch, idx) =>
                          !availableChapters.includes(ch) ? (
                            <div key={idx} className="flex items-center gap-2 mt-2">
                              <input value={ch} onChange={e => { const next = [...chapters]; next[idx] = e.target.value; setChapters(next); }} placeholder="Custom chapter name" className="flex-1 px-3 py-2 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                              <button onClick={() => { const next = chapters.filter((_, i) => i !== idx); setChapters(next.length ? next : [""]); }} className="p-2 rounded-lg text-destructive hover:bg-destructive/10 transition-colors">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : null
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">Enter chapter names manually:</p>
                      {chapters.map((ch, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input value={ch} onChange={e => { const next = [...chapters]; next[idx] = e.target.value; setChapters(next); }} placeholder={`Chapter ${idx + 1} (e.g. Thermodynamics)`} className="flex-1 px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                          {chapters.length > 1 && (
                            <button onClick={() => setChapters(chapters.filter((_, i) => i !== idx))} className="p-2 rounded-lg text-destructive hover:bg-destructive/10 transition-colors">
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      <button onClick={() => setChapters([...chapters, ""])} className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors mt-1">
                        <Plus className="w-4 h-4" /> Add Chapter
                      </button>
                    </div>
                  )}

                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">Total Marks (minimum 25)</label>
                    <input type="number" min={1} max={100} value={marks}
                      onChange={e => setMarks(Number(e.target.value))}
                      className={`w-32 px-3 py-2.5 rounded-xl bg-secondary/50 border-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm transition-colors ${
                        marks >= 25 ? "border-success/60" : "border-destructive/60"
                      }`} />
                    {marks < 25 && <p className="text-xs text-destructive mt-1">Minimum 25 marks required</p>}
                  </div>
                </motion.div>
              )}

              {step === 4 && (
                <motion.div key="s4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="glass neon-border rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-foreground">Difficulty Level</h2>
                  <div className="flex gap-3">
                    {difficulties.map(d => (
                      <button key={d} onClick={() => setDifficulty(d)}
                        className={`flex-1 p-4 rounded-xl border text-sm font-medium capitalize transition-all ${
                          difficulty === d
                            ? d === "hard" ? "bg-destructive/15 border-destructive/40 text-destructive" : d === "medium" ? "bg-warning/15 border-warning/40 text-warning" : "bg-success/15 border-success/40 text-success neon-glow-green-sm"
                            : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"
                        }`}>{d}</button>
                    ))}
                  </div>
                  <div className="glass rounded-xl p-4 text-sm text-muted-foreground space-y-1 neon-border">
                    <p><strong className="text-foreground">Class:</strong> {classValue}</p>
                    <p><strong className="text-foreground">Subject:</strong> {subjectValue}</p>
                    <p><strong className="text-foreground">Chapters:</strong> {chapters.filter(c => c.trim()).join(", ")}</p>
                    <p><strong className="text-foreground">Total Marks:</strong> {marks}</p>
                    <p><strong className="text-foreground">Difficulty:</strong> <span className="capitalize">{difficulty}</span></p>
                  </div>
                </motion.div>
              )}

              {step < 5 && !loading && (
                <div className="flex justify-between">
                  <button onClick={() => setStep(s => s - 1)} disabled={step === 1}
                    className="flex items-center gap-1 px-4 py-2.5 rounded-xl text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all">
                    <ChevronLeft className="w-4 h-4" /> Back
                  </button>
                  {step < 4 ? (
                    <button onClick={() => setStep(s => s + 1)} disabled={!canNext()}
                      className="flex items-center gap-1 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all neon-btn">
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={generatePaper} disabled={!canNext()}
                      className="flex items-center gap-1 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all neon-btn">
                      Generate Paper <FileText className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </AnimatePresence>
      )}
    </div>
  );
};

export default QuestionPaper;
