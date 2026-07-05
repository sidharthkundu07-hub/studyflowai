import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useMotionValue, animate } from "framer-motion";
import { X, Download } from "lucide-react";
import { isImageCached, preloadImage } from "@/lib/imageCache";

interface Props {
  url: string | null;
  alt?: string;
  onClose: () => void;
}

export default function ImageLightbox({ url, alt, onClose }: Props) {
  const scale = useMotionValue(1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [loaded, setLoaded] = useState(false);
  const lastTap = useRef(0);
  const pinchStart = useRef<{ dist: number; scale: number } | null>(null);

  // Reset whenever a new image opens
  useEffect(() => {
    if (url) {
      scale.set(1);
      x.set(0);
      y.set(0);
      // Cached images decode synchronously from memory; skip the spinner flash.
      if (isImageCached(url)) {
        setLoaded(true);
      } else {
        setLoaded(false);
        preloadImage(url).then(() => setLoaded(true));
      }
    }
  }, [url, scale, x, y]);

  // Esc to close
  useEffect(() => {
    if (!url) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [url, onClose]);

  const handleTap = (e: React.MouseEvent | React.TouchEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      const current = scale.get();
      animate(scale, current > 1.2 ? 1 : 2.5, { type: "spring", stiffness: 260, damping: 28 });
      if (current > 1.2) { animate(x, 0); animate(y, 0); }
    }
    lastTap.current = now;
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStart.current = { dist: Math.hypot(dx, dy), scale: scale.get() };
    }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStart.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const d = Math.hypot(dx, dy);
      const next = Math.min(5, Math.max(1, pinchStart.current.scale * (d / pinchStart.current.dist)));
      scale.set(next);
    }
  };
  const onTouchEnd = () => { pinchStart.current = null; };

  return (
    <AnimatePresence>
      {url && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[10000] bg-black/95 flex items-center justify-center"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {/* Top bar */}
          <div className="absolute top-0 inset-x-0 flex items-center justify-between p-3 z-10 bg-gradient-to-b from-black/60 to-transparent">
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 backdrop-blur-md text-white hover:bg-white/20"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              download
              className="p-2 rounded-full bg-white/10 backdrop-blur-md text-white hover:bg-white/20"
              aria-label="Download"
            >
              <Download className="w-5 h-5" />
            </a>
          </div>

          <motion.img
            src={url}
            alt={alt || ""}
            onLoad={() => setLoaded(true)}
            onClick={handleTap}
            drag
            dragConstraints={{ left: -800, right: 800, top: -800, bottom: 800 }}
            dragElastic={0.3}
            onDragEnd={(_, info) => {
              // Swipe-down to close
              if (scale.get() <= 1.05 && info.offset.y > 120) onClose();
              if (scale.get() <= 1.05) { animate(x, 0); animate(y, 0); }
            }}
            style={{ scale, x, y, touchAction: "none" }}
            className={`max-w-[95vw] max-h-[90vh] object-contain rounded-lg select-none transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
            draggable={false}
          />

          {!loaded && (
            <div className="absolute w-10 h-10 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          )}

          <div className="absolute bottom-3 inset-x-0 text-center text-[11px] text-white/60 pointer-events-none">
            Double-tap to zoom · pinch · swipe down to close
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}