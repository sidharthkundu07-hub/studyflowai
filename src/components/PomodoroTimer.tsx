import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, RotateCcw, Timer, X } from "lucide-react";

interface PomodoroTimerProps {
  onSessionComplete: (minutes: number) => void;
}

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;
const STORAGE_KEY = "pomodoro-state-v2";

const PomodoroTimer = ({ onSessionComplete }: PomodoroTimerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [seconds, setSeconds] = useState(FOCUS_SECONDS);

  const totalRef = useRef(FOCUS_SECONDS);
  const endAtRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const completionLockRef = useRef(false);
  const isBreakRef = useRef(isBreak);
  const onCompleteRef = useRef(onSessionComplete);

  isBreakRef.current = isBreak;
  onCompleteRef.current = onSessionComplete;

  const persistState = useCallback((next: {
    isRunning: boolean;
    isBreak: boolean;
    seconds: number;
    endAt: number | null;
  }) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const completeCycle = useCallback(() => {
    if (completionLockRef.current) return;
    completionLockRef.current = true;

    setIsRunning(false);
    endAtRef.current = null;

    if (!isBreakRef.current) {
      onCompleteRef.current(25);
      setIsBreak(true);
      setSeconds(BREAK_SECONDS);
      totalRef.current = BREAK_SECONDS;
      persistState({ isRunning: false, isBreak: true, seconds: BREAK_SECONDS, endAt: null });
    } else {
      setIsBreak(false);
      setSeconds(FOCUS_SECONDS);
      totalRef.current = FOCUS_SECONDS;
      persistState({ isRunning: false, isBreak: false, seconds: FOCUS_SECONDS, endAt: null });
    }

    setTimeout(() => {
      completionLockRef.current = false;
    }, 0);
  }, [persistState]);

  const tick = useCallback(() => {
    if (!endAtRef.current) return;

    const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
    setSeconds(remaining);

    if (remaining <= 0) {
      completeCycle();
    }
  }, [completeCycle]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    try {
      const saved = JSON.parse(raw) as {
        isRunning?: boolean;
        isBreak?: boolean;
        seconds?: number;
        endAt?: number | null;
      };

      const savedIsBreak = !!saved.isBreak;
      const baseSeconds = savedIsBreak ? BREAK_SECONDS : FOCUS_SECONDS;

      setIsBreak(savedIsBreak);
      totalRef.current = baseSeconds;

      if (saved.isRunning && saved.endAt) {
        const remaining = Math.max(0, Math.ceil((saved.endAt - Date.now()) / 1000));
        if (remaining > 0) {
          endAtRef.current = saved.endAt;
          setSeconds(remaining);
          setIsRunning(true);
        } else {
          setSeconds(0);
          completeCycle();
        }
      } else {
        setSeconds(typeof saved.seconds === "number" ? saved.seconds : baseSeconds);
        setIsRunning(false);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [completeCycle]);

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    tick();
    intervalRef.current = setInterval(tick, 500);

    const handleResume = () => tick();
    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", handleResume);
    window.addEventListener("pageshow", handleResume);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
      window.removeEventListener("pageshow", handleResume);
    };
  }, [isRunning, tick]);

  useEffect(() => {
    persistState({
      isRunning,
      isBreak,
      seconds,
      endAt: endAtRef.current,
    });
  }, [isRunning, isBreak, seconds, persistState]);

  const toggleTimer = () => {
    if (isRunning) {
      const remaining = endAtRef.current
        ? Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000))
        : seconds;
      setSeconds(remaining);
      setIsRunning(false);
      endAtRef.current = null;
      persistState({ isRunning: false, isBreak, seconds: remaining, endAt: null });
      return;
    }

    const endAt = Date.now() + seconds * 1000;
    endAtRef.current = endAt;
    completionLockRef.current = false;
    setIsRunning(true);
    persistState({ isRunning: true, isBreak, seconds, endAt });
  };

  const reset = () => {
    setIsRunning(false);
    setIsBreak(false);
    setSeconds(FOCUS_SECONDS);
    totalRef.current = FOCUS_SECONDS;
    endAtRef.current = null;
    completionLockRef.current = false;
    persistState({ isRunning: false, isBreak: false, seconds: FOCUS_SECONDS, endAt: null });
  };

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return (
    <>
      <motion.button
        onClick={() => setIsOpen(true)}
        data-tour="pomodoro-timer"
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-2xl bg-primary flex items-center justify-center glow-primary hover:scale-105 transition-transform"
        whileTap={{ scale: 0.95 }}
      >
        <Timer className="w-6 h-6 text-primary-foreground" />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-24 right-6 z-50 glass rounded-2xl p-6 w-72"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-foreground">{isBreak ? "Break Time" : "Focus Mode"}</h3>
              <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-center mb-6">
              <div className="text-5xl font-mono font-bold text-foreground tabular-nums">
                {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
              </div>
              <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
                <motion.div
                  className="h-full bg-primary rounded-full"
                  style={{ width: `${((totalRef.current - seconds) / totalRef.current) * 100}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button onClick={toggleTimer} className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-primary-foreground hover:bg-primary/90 transition-colors">
                {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>
              <button onClick={reset} className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center text-secondary-foreground hover:bg-secondary/80 transition-colors">
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default PomodoroTimer;
