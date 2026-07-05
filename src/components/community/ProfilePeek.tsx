import { motion, AnimatePresence } from "framer-motion";
import { Shield, X } from "lucide-react";

interface Card {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url?: string | null;
}

interface Props {
  card: Card | null;
  online?: boolean;
  onClose: () => void;
}

export default function ProfilePeek({ card, online, onClose }: Props) {
  return (
    <AnimatePresence>
      {card && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[9000] bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
        >
          <motion.div
            layoutId={`peek-${card.user_id}`}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-3xl border border-primary/30 bg-card shadow-[0_30px_80px_-10px_hsl(var(--primary)/0.5)]"
          >
            <button
              onClick={onClose}
              className="absolute top-2 right-2 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 z-20"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Gradient banner */}
            <div className="h-28 bg-gradient-to-br from-primary via-accent to-purple-500 relative overflow-hidden rounded-t-3xl">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,hsl(var(--primary-foreground)/0.25),transparent_60%)]" />
            </div>

            <div className="relative px-5 pb-5 -mt-14 flex flex-col items-center text-center">
              <div className="w-28 h-28 rounded-full bg-gradient-to-br from-primary via-accent to-purple-500 flex items-center justify-center text-4xl font-bold text-primary-foreground overflow-hidden ring-4 ring-card shadow-xl relative z-10">
                {card.avatar_url
                  ? <img src={card.avatar_url} alt="" className="w-full h-full object-cover" />
                  : (card.display_name?.[0] || card.username[0] || "?").toUpperCase()}
              </div>

              <h2 className="mt-3 text-lg font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                {card.display_name || `@${card.username}`}
              </h2>
              {card.display_name && (
                <p className="text-xs text-muted-foreground">@{card.username}</p>
              )}
              <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <span className={`w-1.5 h-1.5 rounded-full ${online ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" : "bg-muted-foreground"}`} />
                {online ? "Online now" : "Offline"}
              </div>

              <div className="mt-4 w-full pt-3 border-t border-border flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Shield className="w-3 h-3 text-primary" /> End-to-end secured chat
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}