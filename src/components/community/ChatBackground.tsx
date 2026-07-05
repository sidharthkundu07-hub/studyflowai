import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { WallpaperVariant } from "@/hooks/useCommunityPrefs";

interface Props {
  variant?: WallpaperVariant;
}

/**
 * Animated wallpaper for chat surfaces:
 *  - Blurred drifting gradient orbs
 *  - Twinkling stars
 *  - Slow-rising particles
 *  - Faint constellation lines
 *
 * Respects prefers-reduced-motion (static layer only).
 */
export default function ChatBackground({ variant = "neon" }: Props) {
  const reduce = useReducedMotion();

  const stars = useMemo(
    () => Array.from({ length: 42 }, (_, i) => ({
      id: i,
      top: Math.random() * 100,
      left: Math.random() * 100,
      size: Math.random() * 1.6 + 0.6,
      delay: Math.random() * 6,
      dur: 3 + Math.random() * 4,
    })),
    []
  );

  const particles = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      size: Math.random() * 3 + 1.5,
      delay: Math.random() * 10,
      dur: 14 + Math.random() * 18,
      drift: (Math.random() - 0.5) * 60,
    })),
    []
  );

  const lines = useMemo(
    () => Array.from({ length: 10 }, (_, i) => ({
      id: i,
      x1: Math.random() * 100,
      y1: Math.random() * 100,
      x2: Math.random() * 100,
      y2: Math.random() * 100,
      delay: Math.random() * 5,
    })),
    []
  );

  const palette = variant === "aurora"
    ? { a: "from-cyan-500/25", b: "from-emerald-400/20", c: "from-fuchsia-500/20" }
    : variant === "minimal"
      ? { a: "from-primary/10", b: "from-accent/10", c: "from-purple-500/10" }
      : { a: "from-primary/25", b: "from-accent/20", c: "from-fuchsia-500/20" };

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 0 }}
    >
      {/* Base subtle gradient — works in light + dark via tokens */}
      <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-secondary/30" />

      {/* Gradient orbs */}
      {!reduce && (
        <>
          <motion.div
            initial={{ x: -40, y: -20 }}
            animate={{ x: [-40, 30, -20, -40], y: [-20, 40, -10, -20] }}
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute -top-24 -left-24 w-[26rem] h-[26rem] rounded-full bg-gradient-radial ${palette.a} to-transparent blur-3xl opacity-80`}
          />
          <motion.div
            initial={{ x: 20, y: 30 }}
            animate={{ x: [20, -30, 40, 20], y: [30, -20, 50, 30] }}
            transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute top-1/3 -right-32 w-[28rem] h-[28rem] rounded-full bg-gradient-radial ${palette.b} to-transparent blur-3xl opacity-70`}
          />
          <motion.div
            initial={{ x: 0, y: 0 }}
            animate={{ x: [0, 40, -10, 0], y: [0, -30, 20, 0] }}
            transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute -bottom-32 left-1/3 w-[30rem] h-[30rem] rounded-full bg-gradient-radial ${palette.c} to-transparent blur-3xl opacity-70`}
          />
        </>
      )}

      {/* Constellation lines */}
      <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
        {lines.map(l => (
          <line
            key={l.id}
            x1={`${l.x1}%`} y1={`${l.y1}%`}
            x2={`${l.x2}%`} y2={`${l.y2}%`}
            stroke="hsl(var(--primary) / 0.18)"
            strokeWidth={0.6}
            className={reduce ? "" : "animate-chat-line-pulse"}
            style={{ animationDelay: `${l.delay}s` }}
          />
        ))}
      </svg>

      {/* Stars */}
      {stars.map(s => (
        <span
          key={`s${s.id}`}
          className={reduce ? "" : "animate-chat-twinkle"}
          style={{
            position: "absolute",
            top: `${s.top}%`,
            left: `${s.left}%`,
            width: s.size,
            height: s.size,
            borderRadius: "50%",
            background: "hsl(var(--primary-foreground))",
            boxShadow: "0 0 6px hsl(var(--primary) / 0.6)",
            opacity: 0.35,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.dur}s`,
          }}
        />
      ))}

      {/* Particles drifting up */}
      {!reduce && particles.map(p => (
        <motion.span
          key={`p${p.id}`}
          initial={{ y: "110%", x: 0, opacity: 0 }}
          animate={{ y: "-10%", x: p.drift, opacity: [0, 0.7, 0.7, 0] }}
          transition={{ duration: p.dur, repeat: Infinity, delay: p.delay, ease: "linear" }}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            borderRadius: "50%",
            background: "hsl(var(--accent) / 0.7)",
            boxShadow: "0 0 8px hsl(var(--accent) / 0.8)",
          }}
        />
      ))}
    </div>
  );
}