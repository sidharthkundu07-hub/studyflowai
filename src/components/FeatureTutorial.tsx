import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronRight, ChevronLeft, Sparkles, SkipForward } from "lucide-react";

export interface TutorialStep {
  target?: string; // data-tour attribute value (omit for centered modal step)
  title: string;
  description: string;
  position?: "top" | "bottom" | "left" | "right" | "auto";
  /** "spotlight" cuts a hole around target; "arrow" draws a pointing arrow only (no dim). */
  highlight?: "spotlight" | "arrow";
}

interface FeatureTutorialProps {
  steps: TutorialStep[];
  storageKey: string;
  /** When true, force the tutorial to show regardless of localStorage. */
  forceShow?: boolean;
  onComplete?: () => void;
}

const PAD = 8;
const TOOLTIP_W = 320;
const TOOLTIP_W_MOBILE = 260;
const TT_HEIGHT = 220;
const SCROLL_DEBOUNCE = 180;

const FeatureTutorial = ({ steps, storageKey, forceShow, onComplete }: FeatureTutorialProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vw, setVw] = useState(typeof window !== "undefined" ? window.innerWidth : 1024);
  const [vh, setVh] = useState(typeof window !== "undefined" ? window.innerHeight : 768);
  const rafRef = useRef<number | null>(null);
  const scrollDebounce = useRef<number | null>(null);
  const lastScrollAt = useRef<number>(0);

  // Decide whether to open
  useEffect(() => {
    if (forceShow) {
      setCurrentStep(0);
      setVisible(true);
      return;
    }
    const seen = localStorage.getItem(storageKey);
    if (!seen) {
      const t = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(t);
    }
  }, [storageKey, forceShow]);

  // Lock body scroll while open
  useEffect(() => {
    if (!visible) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [visible]);

  const measure = useCallback(() => {
    if (!visible) return;
    const step = steps[currentStep];
    setVw(window.innerWidth);
    setVh(window.innerHeight);
    if (!step?.target) { setRect(null); return; }
    const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    const vpH = window.innerHeight;
    const vpW = window.innerWidth;
    const isMob = vpW < 640;
    // Reserve space for tooltip (top OR bottom). Mobile pins tooltip to one edge.
    const TT_RESERVE = isMob ? TT_HEIGHT + 32 : 200;
    const SAFE = 24;

    // Decide where tooltip will go: bottom unless not enough room there
    const spaceBelow = vpH - r.bottom;
    const spaceAbove = r.top;
    const tooltipBelow = spaceBelow >= spaceAbove;

    // Available area for the highlighted target
    const targetMinTop = tooltipBelow ? SAFE : TT_RESERVE + SAFE;
    const targetMaxBottom = tooltipBelow ? vpH - TT_RESERVE - SAFE : vpH - SAFE;
    const usable = targetMaxBottom - targetMinTop;

    const targetH = r.height;
    let needsScroll = false;
    let desiredTop = r.top;

    if (targetH > usable - 16) {
      // Target is taller than available area: align top of target to safe top
      desiredTop = targetMinTop;
      needsScroll = Math.abs(r.top - desiredTop) > 4;
    } else if (r.top < targetMinTop || r.bottom > targetMaxBottom) {
      // Center target in usable area
      desiredTop = targetMinTop + (usable - targetH) / 2;
      needsScroll = true;
    }

    // Debounced smooth scroll: never re-trigger within SCROLL_DEBOUNCE ms,
    // and only when the target is actually meaningfully out of position.
    const now = performance.now();
    if (needsScroll && now - lastScrollAt.current > SCROLL_DEBOUNCE) {
      lastScrollAt.current = now;
      if (scrollDebounce.current) cancelAnimationFrame(scrollDebounce.current);
      scrollDebounce.current = requestAnimationFrame(() => {
        const delta = r.top - desiredTop;
        if (Math.abs(delta) > 4) window.scrollBy({ top: delta, behavior: "smooth" });
      });
    }
    requestAnimationFrame(() => {
      setTimeout(() => {
        const r2 = el.getBoundingClientRect();
        setRect(r2);
      }, needsScroll ? 360 : 0);
    });
  }, [currentStep, steps, visible]);

  useEffect(() => {
    measure();
    const onResize = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(measure);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    const interval = setInterval(measure, 400); // catches late-rendered targets
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      clearInterval(interval);
    };
  }, [measure]);

  const close = useCallback(() => {
    setVisible(false);
    localStorage.setItem(storageKey, "true");
    onComplete?.();
  }, [storageKey, onComplete]);

  const next = () => {
    if (currentStep < steps.length - 1) setCurrentStep(currentStep + 1);
    else close();
  };
  const prev = () => { if (currentStep > 0) setCurrentStep(currentStep - 1); };

  if (!visible) return null;
  const step = steps[currentStep];
  const isMobile = vw < 640;
  // On very small phones, leave a comfortable side margin
  const ttW = isMobile ? Math.min(TOOLTIP_W_MOBILE, vw - 32) : TOOLTIP_W;

  // Pick best position automatically
  const resolvePosition = (): "top" | "bottom" | "left" | "right" | "center" => {
    if (!rect) return "center";
    if (isMobile) {
      // On mobile prefer bottom or top to avoid horizontal cramping
      const spaceBelow = vh - rect.bottom;
      const spaceAbove = rect.top;
      return spaceBelow > 200 || spaceBelow >= spaceAbove ? "bottom" : "top";
    }
    if (step.position && step.position !== "auto") return step.position;
    const spaceBelow = vh - rect.bottom;
    const spaceAbove = rect.top;
    const spaceRight = vw - rect.right;
    const spaceLeft = rect.left;
    const candidates = [
      { p: "bottom" as const, s: spaceBelow },
      { p: "top" as const, s: spaceAbove },
      { p: "right" as const, s: spaceRight },
      { p: "left" as const, s: spaceLeft },
    ].sort((a, b) => b.s - a.s);
    return candidates[0].p;
  };

  const pos = resolvePosition();

  // Tooltip style
  const getTooltipStyle = (): React.CSSProperties => {
    if (!rect || pos === "center") {
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: ttW,
      };
    }
    const gap = 14;
    const clampLeft = (x: number) => Math.max(12, Math.min(x, vw - ttW - 12));
    const clampTop = (y: number) => Math.max(12, Math.min(y, vh - 220));

    if (isMobile) {
      // Pin to top or bottom edge so tooltip never overlaps the highlighted target
      const base: React.CSSProperties = {
        left: "50%",
        transform: "translateX(-50%)",
        width: ttW,
        maxWidth: "calc(100vw - 24px)",
        maxHeight: "calc(100vh - 32px)",
        overflowY: "auto",
      };
      // Estimate tooltip height ~ 220 to decide which edge avoids the target
      const TT_H = TT_HEIGHT;
      const targetBottom = rect.bottom;
      const targetTop = rect.top;
      // If "bottom" placement would overlap target, force top
      if (pos === "bottom" && vh - targetBottom < TT_H + 24 && targetTop > TT_H + 24) {
        return { ...base, top: 12 };
      }
      if (pos === "top" && targetTop < TT_H + 24 && vh - targetBottom > TT_H + 24) {
        return { ...base, bottom: 12 };
      }
      if (pos === "top") return { ...base, top: 12 };
      return { ...base, bottom: 12 };
    }

    switch (pos) {
      case "bottom":
        return { top: clampTop(rect.bottom + PAD + gap), left: clampLeft(rect.left + rect.width / 2 - ttW / 2), width: ttW };
      case "top":
        return { top: clampTop(rect.top - PAD - gap - 200), left: clampLeft(rect.left + rect.width / 2 - ttW / 2), width: ttW };
      case "right":
        return { top: clampTop(rect.top + rect.height / 2 - 90), left: Math.min(rect.right + PAD + gap, vw - ttW - 12), width: ttW };
      case "left":
        return { top: clampTop(rect.top + rect.height / 2 - 90), left: Math.max(12, rect.left - PAD - gap - ttW), width: ttW };
    }
  };

  const tooltipStyle = getTooltipStyle();
  const useArrow = step.highlight === "arrow" && rect;

  // Arrow line geometry: from tooltip edge to target edge
  const buildArrow = () => {
    if (!rect || pos === "center") return null;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Tooltip approximate center
    const tStyle = tooltipStyle as any;
    let tx = cx, ty = cy;
    if (typeof tStyle.left === "number") tx = tStyle.left + ttW / 2;
    else if (tStyle.left === "50%") tx = vw / 2;
    if (typeof tStyle.top === "number") ty = tStyle.top + 90;
    else if (typeof tStyle.bottom === "number") ty = vh - tStyle.bottom - 90;

    return { x1: tx, y1: ty, x2: cx, y2: cy };
  };
  const arrow = useArrow ? buildArrow() : null;

  const overlay = (
    <AnimatePresence>
      <motion.div
        key="tutorial-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-0 z-[9999]"
      >
        {/* Dim layer with optional spotlight cutout */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ width: vw, height: vh }}>
          <defs>
            <mask id="tutorial-mask">
              <rect width="100%" height="100%" fill="white" />
              {rect && step.highlight !== "arrow" && (
                <rect
                  x={Math.max(0, rect.left - PAD)}
                  y={Math.max(0, rect.top - PAD)}
                  width={rect.width + PAD * 2}
                  height={rect.height + PAD * 2}
                  rx="14"
                  fill="black"
                />
              )}
            </mask>
            <linearGradient id="arrowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.2" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="1" />
            </linearGradient>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill={step.highlight === "arrow" ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.72)"}
            mask="url(#tutorial-mask)"
          />

          {/* Arrow */}
          {arrow && (
            <g>
              <line
                x1={arrow.x1} y1={arrow.y1} x2={arrow.x2} y2={arrow.y2}
                stroke="url(#arrowGrad)" strokeWidth="3" strokeLinecap="round"
                strokeDasharray="8 6"
              >
                <animate attributeName="stroke-dashoffset" from="0" to="-28" dur="0.9s" repeatCount="indefinite" />
              </line>
              {/* arrow head */}
              <polygon
                points={`${arrow.x2},${arrow.y2} ${arrow.x2 - 12},${arrow.y2 - 6} ${arrow.x2 - 12},${arrow.y2 + 6}`}
                fill="hsl(var(--primary))"
                transform={`rotate(${(Math.atan2(arrow.y2 - arrow.y1, arrow.x2 - arrow.x1) * 180) / Math.PI}, ${arrow.x2}, ${arrow.y2})`}
              />
            </g>
          )}
        </svg>

        {/* Animated highlight border around the target */}
        {rect && step.highlight !== "arrow" && (
          <motion.div
            key={`spot-${currentStep}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="absolute pointer-events-none rounded-2xl"
            style={{
              left: rect.left - PAD,
              top: rect.top - PAD,
              width: rect.width + PAD * 2,
              height: rect.height + PAD * 2,
              boxShadow:
                "0 0 0 2px hsl(var(--primary) / 0.9), 0 0 24px 4px hsl(var(--primary) / 0.55), inset 0 0 24px hsl(var(--primary) / 0.18)",
            }}
          >
            <motion.div
              className="absolute inset-0 rounded-2xl border-2 border-primary/60"
              animate={{ opacity: [0.4, 1, 0.4], scale: [1, 1.02, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />
          </motion.div>
        )}

        {/* Click capture (does not block interactions on target) */}
        <div className="absolute inset-0" style={{ pointerEvents: "none" }} />

        {/* Tooltip card */}
        <motion.div
          key={`tip-${currentStep}`}
          initial={{ opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ type: "spring", stiffness: 280, damping: 26 }}
          className="absolute z-[10000] rounded-2xl border border-primary/40 shadow-2xl backdrop-blur-xl"
          style={{
            ...tooltipStyle,
            background:
              "linear-gradient(135deg, hsl(var(--card) / 0.96), hsl(var(--card) / 0.86))",
          }}
        >
          {/* Top accent bar */}
          <div className="h-1 w-full rounded-t-2xl bg-gradient-to-r from-primary via-accent to-primary opacity-80" />

          <div className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  Step {currentStep + 1} of {steps.length}
                </span>
              </div>
              <button
                onClick={close}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-all"
                aria-label="Close tutorial"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-foreground mb-1.5 leading-snug">
              {step.title}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              {step.description}
            </p>

            {/* Progress bar */}
            <div className="h-1 w-full rounded-full bg-secondary/60 overflow-hidden mb-4">
              <motion.div
                className="h-full bg-gradient-to-r from-primary to-accent"
                initial={{ width: 0 }}
                animate={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
                transition={{ type: "spring", stiffness: 200, damping: 24 }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                onClick={prev}
                disabled={currentStep === 0}
                className="flex items-center gap-1 text-xs sm:text-sm text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:hover:text-muted-foreground transition-all px-2 py-1.5 rounded-lg"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>

              <button
                onClick={close}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-all"
                title="Skip tutorial"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Skip</span>
              </button>

              <button
                onClick={next}
                className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition-all px-3 py-1.5 rounded-lg shadow-sm"
              >
                {currentStep === steps.length - 1 ? "Got it!" : "Next"}
                {currentStep < steps.length - 1 && <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
};

export default FeatureTutorial;
