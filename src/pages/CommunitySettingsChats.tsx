import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Palette, Sun, Moon, Type, CornerDownLeft, Sparkles } from "lucide-react";
import { useCommunityPrefs, WallpaperVariant, FontSize } from "@/hooks/useCommunityPrefs";
import { useThemeMode } from "@/contexts/ThemeContext";

const wallpaperOptions: { value: WallpaperVariant; label: string; preview: string }[] = [
  { value: "neon", label: "Neon", preview: "bg-gradient-to-br from-primary/40 via-accent/30 to-fuchsia-500/40" },
  { value: "aurora", label: "Aurora", preview: "bg-gradient-to-br from-cyan-500/40 via-emerald-400/30 to-fuchsia-500/30" },
  { value: "minimal", label: "Minimal", preview: "bg-gradient-to-br from-secondary to-card" },
];

const fontOptions: { value: FontSize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

export default function CommunitySettingsChats() {
  const navigate = useNavigate();
  const { prefs, update } = useCommunityPrefs();
  const { theme, setTheme } = useThemeMode();

  return (
    <div className="max-w-2xl mx-auto pb-12 animate-fade-in">
      <div className="sticky top-0 z-10 flex items-center gap-3 py-3 mb-2 bg-background/80 backdrop-blur-xl">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Chats</h1>
      </div>

      <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold px-4 mb-2">Display</p>
      <motion.section
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="glass neon-card rounded-2xl p-4 sm:p-5 space-y-5"
      >
        <div>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-foreground text-sm">Theme</div>
              <div className="text-xs text-muted-foreground">System default appearance</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { v: "light" as const, label: "Light", Icon: Sun },
              { v: "dark" as const, label: "Dark", Icon: Moon },
            ].map(({ v, label, Icon }) => (
              <button key={v} onClick={() => setTheme(v)}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                  theme === v ? "border-primary bg-primary/15 text-primary shadow-[0_0_16px_-4px_hsl(var(--primary)/0.6)]" : "border-border bg-secondary/30 text-muted-foreground"
                }`}>
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-foreground text-sm">Default chat theme</div>
              <div className="text-xs text-muted-foreground">Animated wallpaper inside conversations</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {wallpaperOptions.map(o => (
              <button key={o.value} onClick={() => update("wallpaper", o.value)}
                className={`group flex flex-col items-center gap-2 rounded-xl p-2 border transition-all ${
                  prefs.wallpaper === o.value ? "border-primary shadow-[0_0_18px_-4px_hsl(var(--primary)/0.7)]" : "border-border hover:border-primary/40"
                }`}>
                <div className={`w-full h-14 rounded-lg ${o.preview}`} />
                <span className={`text-xs font-medium ${prefs.wallpaper === o.value ? "text-primary" : "text-muted-foreground"}`}>{o.label}</span>
              </button>
            ))}
          </div>
        </div>
      </motion.section>

      <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold px-4 mt-6 mb-2">Chat settings</p>
      <motion.section
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="glass neon-card rounded-2xl divide-y divide-border/40 overflow-hidden"
      >
        <div className="px-4 py-3.5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center flex-shrink-0">
            <CornerDownLeft className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="font-semibold text-foreground text-sm">Enter is send</div>
            <div className="text-xs text-muted-foreground">Enter key will send your message</div>
          </div>
          <button
            onClick={() => update("enterIsSend", !prefs.enterIsSend)}
            className={`relative w-11 h-6 rounded-full transition-colors ${prefs.enterIsSend ? "bg-primary" : "bg-secondary"}`}
            aria-pressed={prefs.enterIsSend}
          >
            <span className={`absolute top-0.5 ${prefs.enterIsSend ? "left-[22px]" : "left-0.5"} w-5 h-5 rounded-full bg-white shadow transition-all`} />
          </button>
        </div>

        <div className="px-4 py-3.5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center flex-shrink-0">
            <Type className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="font-semibold text-foreground text-sm">Font size</div>
            <div className="text-xs text-muted-foreground capitalize">{prefs.fontSize}</div>
          </div>
          <select
            value={prefs.fontSize}
            onChange={(e) => update("fontSize", e.target.value as FontSize)}
            className="bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {fontOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </motion.section>
    </div>
  );
}