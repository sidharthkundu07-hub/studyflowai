import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, Image as ImageIcon, CheckCheck, Clock } from "lucide-react";
import { useCommunityPrefs, LastSeenVisibility, DisappearingTimer } from "@/hooks/useCommunityPrefs";

const visibilityOptions: { value: LastSeenVisibility; label: string }[] = [
  { value: "everyone", label: "Everyone" },
  { value: "contacts", label: "My contacts" },
  { value: "nobody", label: "Nobody" },
];

const timerOptions: { value: DisappearingTimer; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "90d", label: "90 days" },
];

export default function CommunitySettingsPrivacy() {
  const navigate = useNavigate();
  const { prefs, update } = useCommunityPrefs();

  const Select = <T extends string>({ value, options, onChange }: {
    value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
  }) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );

  const Row = ({ icon: Icon, title, subtitle, right }: any) => (
    <div className="flex items-center gap-4 px-4 py-3.5">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 border border-primary/30 text-primary flex-shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-foreground text-sm">{title}</div>
        <div className="text-xs text-muted-foreground truncate">{subtitle}</div>
      </div>
      {right}
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto pb-12 animate-fade-in">
      <div className="sticky top-0 z-10 flex items-center gap-3 py-3 mb-2 bg-background/80 backdrop-blur-xl">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Privacy</h1>
      </div>

      <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold px-4 mb-2">Who can see my personal info</p>

      <motion.section
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="glass neon-card rounded-2xl divide-y divide-border/40 overflow-hidden"
      >
        <Row icon={Eye} title="Last seen and online" subtitle={visibilityOptions.find(o => o.value === prefs.lastSeen)?.label}
          right={<Select value={prefs.lastSeen} options={visibilityOptions} onChange={(v) => update("lastSeen", v)} />} />
        <Row icon={ImageIcon} title="Profile picture" subtitle={visibilityOptions.find(o => o.value === prefs.profilePicture)?.label}
          right={<Select value={prefs.profilePicture} options={visibilityOptions} onChange={(v) => update("profilePicture", v)} />} />
        <div className="px-4 py-3.5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 border border-primary/30 text-primary flex-shrink-0">
            <CheckCheck className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-foreground text-sm">Read receipts</div>
            <div className="text-xs text-muted-foreground">
              If turned off, you won't send or receive read receipts.
            </div>
          </div>
          <button
            onClick={() => update("readReceipts", !prefs.readReceipts)}
            className={`relative w-11 h-6 rounded-full transition-colors ${prefs.readReceipts ? "bg-primary" : "bg-secondary"}`}
            aria-pressed={prefs.readReceipts}
          >
            <span className={`absolute top-0.5 ${prefs.readReceipts ? "left-[22px]" : "left-0.5"} w-5 h-5 rounded-full bg-white shadow transition-all`} />
          </button>
        </div>
      </motion.section>

      <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold px-4 mt-6 mb-2">Disappearing messages</p>
      <motion.section
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
        className="glass neon-card rounded-2xl overflow-hidden"
      >
        <Row icon={Clock} title="Default message timer" subtitle="Start new chats with disappearing messages set to your timer"
          right={<Select value={prefs.disappearing} options={timerOptions} onChange={(v) => update("disappearing", v)} />} />
      </motion.section>
    </div>
  );
}