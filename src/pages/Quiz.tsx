import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BrainCircuit, ChevronRight, ChevronLeft, Loader2, CheckCircle2, XCircle, History, Trash2, Trophy, Eye, ArrowLeft, Plus, X, Check, ChevronDown } from "lucide-react";
import { useStudyData } from "@/hooks/useStudyData";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format } from "date-fns";
import { getChaptersForClassSubject } from "@/data/cbseChapters";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow } from "@/hooks/useTutorial";

const quizSteps: TutorialStep[] = [
  { target: "quiz-header", title: "AI Quiz Generator", description: "Generate fully verified MCQ quizzes for Classes 9–12 across any subject and chapters — powered by Gemini Pro for maximum accuracy.", position: "bottom" },
  { target: "quiz-history", title: "Quiz History", description: "Review every quiz you've taken with full question breakdowns and your past scores.", position: "bottom", highlight: "arrow" },
];

interface MCQ {
  question: string;
  options: string[];
  correctIndex: number;
}

interface QuizResult {
  id: string;
  class_name: string;
  subject: string;
  chapter: string;
  difficulty: string;
  total_questions: number;
  correct_answers: number;
  score_percent: number;
  created_at: string;
  questions_data: { questions: MCQ[]; userAnswers: Record<number, number> } | null;
}

const classes = ["Class 9", "Class 10", "Class 11", "Class 12"];
const difficulties = ["easy", "medium", "hard"] as const;

const calculateCorrectAnswers = (quizQuestions: MCQ[], userAnswers: Record<number, number>) =>
  quizQuestions.reduce((sum, q, i) => sum + (userAnswers[i] === q.correctIndex ? 1 : 0), 0);

const getResultMetrics = (result: QuizResult) => {
  const questions = result.questions_data?.questions ?? [];
  const userAnswers = result.questions_data?.userAnswers ?? {};

  if (questions.length > 0) {
    const correctAnswers = calculateCorrectAnswers(questions, userAnswers as Record<number, number>);
    const totalQuestions = questions.length;
    const scorePercent = Math.round((correctAnswers / totalQuestions) * 100);
    return { correctAnswers, totalQuestions, scorePercent };
  }

  return {
    correctAnswers: result.correct_answers,
    totalQuestions: result.total_questions,
    scorePercent: result.score_percent,
  };
};

const Quiz = () => {
  const { user } = useAuth();
  const { subjects } = useStudyData();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-quiz");
  const [step, setStep] = useState(1);
  const [selectedClass, setSelectedClass] = useState("");
  const [customClass, setCustomClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [chapters, setChapters] = useState<string[]>([""]);
  const [chapterInput, setChapterInput] = useState("");
  const [chapterDropdownOpen, setChapterDropdownOpen] = useState(false);
  const [marks, setMarks] = useState(10);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<MCQ[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<QuizResult[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [reviewQuiz, setReviewQuiz] = useState<QuizResult | null>(null);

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
      .from("quiz_results")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setHistory(data as unknown as QuizResult[]);
    setHistoryLoading(false);
  }, [user]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  // Reset chapters when class or subject changes
  useEffect(() => { setChapters([""]); }, [classValue, subjectValue]);

  const canNext = () => {
    if (step === 1) return !!classValue;
    if (step === 2) return !!subjectValue;
    if (step === 3) return chapters.some(c => c.trim() !== "") && marks >= 5;
    return true;
  };

  const generateQuiz = async () => {
    setLoading(true);
    try {
      const chaptersStr = chapters.filter(c => c.trim()).join(", ");
      const { data, error } = await supabase.functions.invoke("generate-quiz", {
        body: { class: classValue, subject: subjectValue, chapter: chaptersStr, marks, difficulty },
      });
      if (error) throw error;
      if (data?.questions) {
        setQuestions(data.questions);
        setAnswers({});
        setSubmitted(false);
        setStep(5);
      } else {
        toast.error("Failed to generate quiz");
      }
    } catch (e: any) {
      console.error(e);
      if (e?.message?.includes("429")) toast.error("Rate limited, please try again shortly.");
      else if (e?.message?.includes("402")) toast.error("Credits exhausted. Please add funds.");
      else toast.error("Failed to generate quiz. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const score = submitted ? calculateCorrectAnswers(questions, answers) : 0;

  const saveResult = async (correctAnswers: number) => {
    if (!user) return;
    const totalQuestions = questions.length;
    const scorePercent = Math.round((correctAnswers / totalQuestions) * 100);

    const chaptersStr = chapters.filter(c => c.trim()).join(", ");
    const { error } = await supabase.from("quiz_results").insert({
      user_id: user.id,
      class_name: classValue,
      subject: subjectValue,
      chapter: chaptersStr,
      difficulty,
      total_questions: totalQuestions,
      correct_answers: correctAnswers,
      score_percent: scorePercent,
      questions_data: { questions, userAnswers: answers },
    } as any);
    if (error) {
      toast.error("Could not save quiz result");
      return;
    }
    fetchHistory();
  };

  const handleSubmit = async () => {
    if (Object.keys(answers).length < questions.length) {
      toast.error("Please answer all questions");
      return;
    }
    const finalScore = calculateCorrectAnswers(questions, answers);
    setSubmitted(true);
    await saveResult(finalScore);
  };

  const deleteResult = async (id: string) => {
    await supabase.from("quiz_results").delete().eq("id", id);
    setHistory(prev => prev.filter(r => r.id !== id));
    toast.success("Quiz result deleted");
  };

  const resetQuiz = () => {
    setStep(1);
    setSelectedClass("");
    setCustomClass("");
    setSelectedSubject("");
    setCustomSubject("");
    setChapters([""]);
    setChapterInput("");
    setMarks(10);
    setDifficulty("medium");
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
  };

  // Review a past quiz
  if (reviewQuiz) {
    const qData = reviewQuiz.questions_data;
    const qs = qData?.questions || [];
    const ua = qData?.userAnswers || {};
    const reviewMetrics = getResultMetrics(reviewQuiz);
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setReviewQuiz(null)} className="flex items-center gap-1 text-sm text-primary hover:text-primary/80 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to History
          </button>
        </div>
        <div className="glass neon-border-accent rounded-2xl p-6 text-center">
          <h2 className="text-lg font-semibold text-foreground mb-1">{reviewQuiz.subject} — {reviewQuiz.chapter}</h2>
          <p className="text-muted-foreground text-sm">{reviewQuiz.class_name} · <span className="capitalize">{reviewQuiz.difficulty}</span> · {format(new Date(reviewQuiz.created_at), "MMM d, yyyy")}</p>
          <p className="text-4xl font-bold mt-3 neon-text-accent" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            {reviewMetrics.correctAnswers}/{reviewMetrics.totalQuestions}
          </p>
          <p className="text-muted-foreground text-sm mt-1">{reviewMetrics.scorePercent}% correct</p>
        </div>
        {qs.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-muted-foreground">Detailed question data is not available for this quiz.</div>
        ) : (
          qs.map((q, qi) => {
            const userAnswer = ua[qi];
            const isCorrect = userAnswer === q.correctIndex;
            return (
              <div key={qi} className={`glass rounded-2xl p-5 space-y-2 border ${isCorrect ? "border-success/30 neon-border-green" : "border-destructive/30"}`}>
                <div className="flex items-start gap-2">
                  {isCorrect ? <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0 mt-0.5" /> : <XCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />}
                  <p className="font-medium text-foreground">{q.question}</p>
                </div>
                <div className="ml-7 space-y-1">
                  {q.options.map((opt, oi) => (
                    <p key={oi} className={`text-sm px-2 py-1 rounded ${
                      oi === q.correctIndex ? "text-success bg-success/10" :
                      oi === userAnswer && oi !== q.correctIndex ? "text-destructive bg-destructive/10" :
                      "text-muted-foreground"
                    }`}>
                      {String.fromCharCode(65 + oi)}. {opt}
                      {oi === q.correctIndex && " ✓"}
                      {oi === userAnswer && oi !== q.correctIndex && " ✗"}
                    </p>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <FeatureTutorial steps={quizSteps} storageKey="studyflow-tutorial-quiz" forceShow={forceTutorial} />
      <div data-tour="quiz-header" className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrainCircuit className="w-8 h-8 text-accent neon-text-accent" />
          <h1 className="text-2xl md:text-3xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>AI Quiz Generator</h1>
        </div>
        <button
          onClick={() => setShowHistory(!showHistory)}
          data-tour="quiz-history"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all hover:bg-secondary/50 text-muted-foreground hover:text-foreground"
        >
          <History className="w-4 h-4" />
          <span className="hidden sm:inline">History</span>
        </button>
      </div>

      <div className="neon-line-accent" />

      {showHistory ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Quiz History</h2>
            <button onClick={() => setShowHistory(false)} className="text-sm text-accent hover:text-accent/80">Back to Quiz</button>
          </div>
          {historyLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 text-accent animate-spin" /></div>
          ) : history.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center text-muted-foreground">No quiz history yet. Take a quiz to get started!</div>
          ) : (
            history.map((r, i) => {
              const metrics = getResultMetrics(r);
              return (
              <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="glass neon-border-accent rounded-2xl p-5 flex items-center justify-between group animate-neon-breathe">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Trophy className={`w-4 h-4 flex-shrink-0 ${metrics.scorePercent >= 70 ? "text-success" : metrics.scorePercent >= 40 ? "text-warning" : "text-destructive"}`} />
                    <span className="font-semibold text-foreground truncate">{r.subject} — {r.chapter}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                    <span>{r.class_name}</span>
                    <span className="capitalize">{r.difficulty}</span>
                    <span className="font-semibold text-foreground">{metrics.correctAnswers}/{metrics.totalQuestions} ({metrics.scorePercent}%)</span>
                    <span>{format(new Date(r.created_at), "MMM d, yyyy")}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                  {r.questions_data && (
                    <button onClick={() => { setReviewQuiz(r); setShowHistory(true); }} className="text-accent hover:text-accent/80 transition-colors">
                      <Eye className="w-4 h-4" />
                    </button>
                  )}
                  <button onClick={() => deleteResult(r.id)} className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
              );
            })
          )}
        </motion.div>
      ) : (
        <>
          {step < 5 && !loading && (
            <div className="flex gap-2 mb-2">
              {[1, 2, 3, 4].map(s => (
                <div key={s} className={`h-1.5 flex-1 rounded-full transition-all ${s <= step ? "bg-accent neon-glow-accent-sm" : "bg-secondary/50"}`} />
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="glass neon-border-accent rounded-2xl p-12 flex flex-col items-center gap-4">
                <Loader2 className="w-10 h-10 text-accent animate-spin" />
                <p className="text-muted-foreground">Generating your quiz with AI...</p>
                {marks > 20 && <p className="text-xs text-muted-foreground/70">This may take a bit longer for higher mark quizzes.</p>}
              </motion.div>
            ) : step === 1 ? (
              <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="glass neon-border-accent rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Select Your Class</h2>
                <div className="grid grid-cols-2 gap-3">
                  {classes.map(c => (
                    <button key={c} onClick={() => { setSelectedClass(c); setCustomClass(""); }} className={`p-4 rounded-xl border text-sm font-medium transition-all ${selectedClass === c ? "bg-accent/15 border-accent/40 text-accent neon-glow-accent-sm" : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"}`}>{c}</button>
                  ))}
                </div>
                <div>
                  <button onClick={() => setSelectedClass("custom")} className={`text-sm ${selectedClass === "custom" ? "text-accent" : "text-muted-foreground"} hover:text-accent transition-colors`}>Or enter custom...</button>
                  {selectedClass === "custom" && (
                    <input value={customClass} onChange={e => setCustomClass(e.target.value)} placeholder="e.g. College Year 1" className="mt-2 w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 text-sm" />
                  )}
                </div>
              </motion.div>
            ) : step === 2 ? (
              <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="glass neon-border-accent rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Select Subject</h2>
                {subjects.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {subjects.map(s => (
                      <button key={s.id} onClick={() => { setSelectedSubject(s.name); setCustomSubject(""); }} className={`p-4 rounded-xl border text-sm font-medium transition-all ${selectedSubject === s.name ? "bg-accent/15 border-accent/40 text-accent neon-glow-accent-sm" : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"}`}>{s.name}</button>
                    ))}
                  </div>
                )}
                <div>
                  <button onClick={() => setSelectedSubject("custom")} className={`text-sm ${selectedSubject === "custom" ? "text-accent" : "text-muted-foreground"} hover:text-accent transition-colors`}>Or enter custom subject...</button>
                  {selectedSubject === "custom" && (
                    <input value={customSubject} onChange={e => setCustomSubject(e.target.value)} placeholder="e.g. Physics" className="mt-2 w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 text-sm" />
                  )}
                </div>
            </motion.div>
            ) : step === 3 ? (
              <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="glass neon-border-accent rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Chapters & Marks</h2>

                {availableChapters.length > 0 ? (
                  <div className="space-y-3">
                    {/* Selected chapters tags */}
                    {chapters.filter(c => c.trim()).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {chapters.filter(c => c.trim()).map((ch, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/15 border border-accent/30 text-accent text-sm">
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
                                  isSelected ? "bg-accent/15 text-accent" : "text-foreground hover:bg-secondary/50"
                                }`}
                              >
                                <div className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center border ${isSelected ? "bg-accent border-accent" : "border-muted-foreground/40"}`}>
                                  {isSelected && <Check className="w-3 h-3 text-accent-foreground" />}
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
                        className="flex items-center gap-1.5 text-sm text-accent hover:text-accent/80 transition-colors"
                      >
                        <Plus className="w-4 h-4" /> Add custom chapter
                      </button>
                      {chapters.map((ch, idx) =>
                        !availableChapters.includes(ch) ? (
                          <div key={idx} className="flex items-center gap-2 mt-2">
                            <input value={ch} onChange={e => { const next = [...chapters]; next[idx] = e.target.value; setChapters(next); }} placeholder="Custom chapter name" className="flex-1 px-3 py-2 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 text-sm" />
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
                        <input value={ch} onChange={e => { const next = [...chapters]; next[idx] = e.target.value; setChapters(next); }} placeholder={`Chapter ${idx + 1} (e.g. Thermodynamics)`} className="flex-1 px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 text-sm" />
                        {chapters.length > 1 && (
                          <button onClick={() => setChapters(chapters.filter((_, i) => i !== idx))} className="p-2 rounded-lg text-destructive hover:bg-destructive/10 transition-colors">
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button onClick={() => setChapters([...chapters, ""])} className="flex items-center gap-1.5 text-sm text-accent hover:text-accent/80 transition-colors mt-1">
                      <Plus className="w-4 h-4" /> Add Chapter
                    </button>
                  </div>
                )}

                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">Total Marks (minimum 5, 1 mark per MCQ)</label>
                  <input type="number" min={1} max={50} value={marks} onChange={e => setMarks(Number(e.target.value))}
                    className={`w-32 px-3 py-2.5 rounded-xl bg-secondary/50 border-2 text-foreground focus:outline-none focus:ring-2 focus:ring-accent/50 text-sm transition-colors ${
                      marks >= 5 ? "border-success/60" : "border-destructive/60"
                    }`} />
                  {marks < 5 && <p className="text-xs text-destructive mt-1">Minimum 5 marks required</p>}
                </div>
              </motion.div>
            ) : step === 4 ? (
              <motion.div key="s4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="glass neon-border-accent rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Difficulty Level</h2>
                <div className="flex gap-3">
                  {difficulties.map(d => (
                    <button key={d} onClick={() => setDifficulty(d)} className={`flex-1 p-4 rounded-xl border text-sm font-medium capitalize transition-all ${
                      difficulty === d
                        ? d === "hard" ? "bg-destructive/15 border-destructive/40 text-destructive" : d === "medium" ? "bg-warning/15 border-warning/40 text-warning" : "bg-success/15 border-success/40 text-success neon-glow-green-sm"
                        : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"
                    }`}>{d}</button>
                  ))}
                </div>
                <div className="glass rounded-xl p-4 text-sm text-muted-foreground space-y-1 neon-border-green">
                  <p><strong className="text-foreground">Class:</strong> {classValue}</p>
                  <p><strong className="text-foreground">Subject:</strong> {subjectValue}</p>
                  <p><strong className="text-foreground">Chapters:</strong> {chapters.filter(c => c.trim()).join(", ")}</p>
                  <p><strong className="text-foreground">Questions:</strong> {marks} MCQs</p>
                  <p><strong className="text-foreground">Difficulty:</strong> <span className="capitalize">{difficulty}</span></p>
                </div>
              </motion.div>
            ) : step === 5 && !submitted ? (
              <motion.div key="quiz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <p className="text-sm text-muted-foreground">{questions.length} questions · {subjectValue} · {chapters.filter(c => c.trim()).join(", ")}</p>
                {questions.map((q, qi) => (
                  <div key={qi} className="glass neon-border-accent rounded-2xl p-5 space-y-3">
                    <p className="font-medium text-foreground"><span className="text-accent mr-2">Q{qi + 1}.</span>{q.question}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oi) => (
                        <button key={oi} onClick={() => setAnswers(prev => ({ ...prev, [qi]: oi }))} className={`text-left p-3 rounded-xl border text-sm transition-all ${answers[qi] === oi ? "bg-accent/15 border-accent/40 text-accent neon-glow-accent-sm" : "bg-secondary/30 border-border/50 text-foreground hover:bg-secondary/50"}`}>{String.fromCharCode(65 + oi)}. {opt}</button>
                      ))}
                    </div>
                  </div>
                ))}
                <button onClick={handleSubmit} className="w-full py-3 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 transition-all neon-btn-accent">Submit Quiz</button>
              </motion.div>
            ) : step === 5 && submitted ? (
              <motion.div key="results" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
                <div className="glass neon-border-green rounded-2xl p-8 text-center">
                  <p className="text-5xl font-bold text-foreground neon-text-accent" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>{score}/{questions.length}</p>
                  <p className="text-muted-foreground mt-2">{score === questions.length ? "Perfect score! 🎉" : score >= questions.length * 0.7 ? "Great job! 🌟" : "Keep practicing! 💪"}</p>
                </div>
                {questions.map((q, qi) => (
                  <div key={qi} className={`glass rounded-2xl p-5 space-y-2 border ${answers[qi] === q.correctIndex ? "border-success/30 neon-border-green" : "border-destructive/30"}`}>
                    <div className="flex items-start gap-2">
                      {answers[qi] === q.correctIndex ? <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0 mt-0.5" /> : <XCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />}
                      <p className="font-medium text-foreground">{q.question}</p>
                    </div>
                    <p className="text-sm text-muted-foreground ml-7">Your answer: <span className={answers[qi] === q.correctIndex ? "text-success" : "text-destructive"}>{q.options[answers[qi]]}</span></p>
                    {answers[qi] !== q.correctIndex && <p className="text-sm ml-7 text-success">Correct: {q.options[q.correctIndex]}</p>}
                  </div>
                ))}
                <button onClick={resetQuiz} className="w-full py-3 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 transition-all neon-btn-accent">Take Another Quiz</button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {step < 5 && !loading && (
            <div className="flex justify-between">
              <button onClick={() => setStep(s => s - 1)} disabled={step === 1} className="flex items-center gap-1 px-4 py-2.5 rounded-xl text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              {step < 4 ? (
                <button onClick={() => setStep(s => s + 1)} disabled={!canNext()} className="flex items-center gap-1 px-6 py-2.5 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 disabled:opacity-50 transition-all neon-btn-accent">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button onClick={generateQuiz} disabled={!canNext()} className="flex items-center gap-1 px-6 py-2.5 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 disabled:opacity-50 transition-all neon-btn-accent">
                  Generate Quiz <BrainCircuit className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Quiz;
