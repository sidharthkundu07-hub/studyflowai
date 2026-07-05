import { useState, useEffect } from "react";
import { useStudyData } from "@/hooks/useStudyData";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useNeon, NeonIntensity } from "@/contexts/NeonContext";
import { useThemeMode, ThemeMode } from "@/contexts/ThemeContext";
import { toast } from "sonner";
import { Save, Sparkles, Moon, Sun, Target, PlayCircle, AtSign, Copy, User, Edit3, Loader2 } from "lucide-react";
import FeatureTutorial, { TutorialStep } from "@/components/FeatureTutorial";
import { useShouldForceShow, resetAllTutorials } from "@/hooks/useTutorial";
import { useNavigate } from "react-router-dom";

const settingsSteps: TutorialStep[] = [
  { target: "settings-theme", title: "Theme & Appearance", description: "Switch between Light and Dark mode, plus choose how vivid the neon glow effects feel.", position: "bottom" },
  { target: "settings-exam", title: "Exam & Schedule", description: "Set your exam name, target date, target score and daily study window — these power your dashboard countdown and reminders.", position: "top" },
  { target: "settings-replay", title: "Replay Tutorial", description: "Forget what something does? Tap here anytime to replay the walkthroughs across every tab.", position: "top", highlight: "arrow" },
];

const neonOptions: { value: NeonIntensity; label: string; desc: string }[] = [
  { value: "subtle", label: "Subtle", desc: "Minimal glow effects" },
  { value: "standard", label: "Standard", desc: "Balanced neon glow" },
  { value: "vivid", label: "Vivid", desc: "Maximum glow" },
];

const themeOptions: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

const SettingsPage = () => {
  const { profile } = useStudyData();
  const { user } = useAuth();
  const { intensity, setIntensity } = useNeon();
  const { theme, setTheme } = useThemeMode();
  const forceTutorial = useShouldForceShow("studyflow-tutorial-settings");
  const navigate = useNavigate();

  const [examName, setExamName] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [targetScore, setTargetScore] = useState("");
  const [startTime, setStartTime] = useState("17:00");
  const [endTime, setEndTime] = useState("21:00");
  const [saving, setSaving] = useState(false);

  // Identity
  const [displayName, setDisplayName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [editingId, setEditingId] = useState(false);
  const [newId, setNewId] = useState("");
  const [changingId, setChangingId] = useState(false);

  useEffect(() => {
    if (profile) {
      setExamName(profile.exam_name || "");
      setTargetDate(profile.target_date || "");
      setTargetScore(profile.target_score || "");
      setStartTime(profile.study_start_time || "17:00");
      setEndTime(profile.study_end_time || "21:00");
      setDisplayName((profile as any).display_name || "");
      setNewId(profile.username || "");
    }
  }, [profile]);

  // Username cooldown: only once per 7 days
  const usernameChangedAt = (profile as any)?.username_changed_at as string | undefined;
  const cooldownMs = 7 * 24 * 60 * 60 * 1000;
  const nextAllowed = usernameChangedAt ? new Date(new Date(usernameChangedAt).getTime() + cooldownMs) : null;
  const onCooldown = nextAllowed ? nextAllowed > new Date() : false;

  const saveDisplayName = async () => {
    if (!user) return;
    setSavingName(true);
    const { error } = await supabase.rpc("update_display_name", { _new: displayName });
    setSavingName(false);
    if (error) toast.error(error.message);
    else toast.success("Display name updated.");
  };

  const submitNewId = async () => {
    if (!user || !newId.trim()) return;
    setChangingId(true);
    const { data, error } = await supabase.rpc("change_username", { _new: newId.trim() });
    setChangingId(false);
    if (error) toast.error(error.message);
    else {
      toast.success(`User ID is now @${data}`);
      setEditingId(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await supabase.from("profiles").upsert({
        user_id: user.id,
        exam_name: examName,
        target_date: targetDate || null,
        target_score: targetScore || null,
        study_start_time: startTime,
        study_end_time: endTime,
        onboarding_complete: true,
      }, { onConflict: "user_id" });
      toast.success("Settings saved!");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const inputClass = "w-full px-4 py-3 rounded-xl bg-secondary/50 border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <FeatureTutorial steps={settingsSteps} storageKey="studyflow-tutorial-settings" forceShow={forceTutorial} />
      <h1 className="text-2xl font-bold text-foreground">Settings</h1>

      <div data-tour="settings-theme" className="glass neon-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sun className="w-5 h-5 text-accent" />
          <h2 className="text-lg font-semibold text-foreground">Theme</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                onClick={() => setTheme(opt.value)}
                className={`rounded-xl p-3 border transition-all flex items-center justify-center gap-2 ${
                  theme === opt.value
                    ? "border-accent bg-accent/15 text-accent neon-glow-accent-sm"
                    : "border-border bg-secondary/30 text-muted-foreground hover:border-accent/40"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="font-medium">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="glass neon-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-accent" />
          <h2 className="text-lg font-semibold text-foreground">Neon Intensity</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {neonOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setIntensity(opt.value)}
              className={`rounded-xl p-3 text-center border transition-all ${
                intensity === opt.value
                  ? "border-accent bg-accent/15 text-accent neon-glow-accent-sm"
                  : "border-border bg-secondary/30 text-muted-foreground hover:border-accent/40"
              }`}
            >
              <div className="font-semibold text-sm">{opt.label}</div>
              <div className="text-xs mt-1 opacity-70">{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div data-tour="settings-exam" className="glass neon-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Target className="w-5 h-5 text-accent" />
          <h2 className="text-lg font-semibold text-foreground">Exam Details & Study Schedule</h2>
        </div>
        {/* Display name */}
        <div>
          <label className="text-sm font-medium text-foreground/80 mb-1 block flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" /> Display name
          </label>
          <div className="flex gap-2">
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={40}
              placeholder="Shown above your User ID"
              className={inputClass}
            />
            <button
              onClick={saveDisplayName}
              disabled={savingName}
              className="px-3 rounded-xl bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 disabled:opacity-50"
            >
              {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            </button>
          </div>
        </div>
        {/* User ID */}
        <div>
          <label className="text-sm font-medium text-foreground/80 mb-1 block flex items-center gap-1.5">
            <AtSign className="w-3.5 h-3.5" /> Your User ID
          </label>
          {!editingId ? (
            <div className="relative">
              <input
                value={profile?.username ? `@${profile.username}` : "Not set yet"}
                disabled
                className={`${inputClass} pr-20 font-semibold text-primary opacity-90`}
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                {profile?.username && (
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard.writeText(profile.username!); toast.success("User ID copied!"); }}
                    className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                    title="Copy"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingId(true)}
                  disabled={onCooldown}
                  className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 disabled:opacity-30"
                  title={onCooldown ? `Next change ${nextAllowed?.toLocaleString()}` : "Edit"}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={newId}
                autoFocus
                onChange={(e) => setNewId(e.target.value)}
                maxLength={20}
                placeholder="new_user_id"
                onKeyDown={(e) => e.key === "Enter" && submitNewId()}
                className={inputClass}
              />
              <button onClick={submitNewId} disabled={changingId}
                className="px-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50">
                {changingId ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
              </button>
              <button onClick={() => { setEditingId(false); setNewId(profile?.username || ""); }}
                className="px-3 rounded-xl border border-border text-muted-foreground">Cancel</button>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground mt-1">
            {onCooldown
              ? `You can change your User ID again on ${nextAllowed?.toLocaleString()}.`
              : "Share this with friends to connect in Community. You can change it once a week."}
          </p>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground/80 mb-1 block">Email</label>
          <input value={user?.email || ""} disabled className={`${inputClass} opacity-60`} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground/80 mb-1 block">Exam Name</label>
          <input value={examName} onChange={e => setExamName(e.target.value)} className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium text-foreground/80 mb-1 block">Target Date</label>
            <input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground/80 mb-1 block">Target Score</label>
            <input value={targetScore} onChange={e => setTargetScore(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium text-foreground/80 mb-1 block">Study Start</label>
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground/80 mb-1 block">Study End</label>
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className={inputClass} />
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-all neon-btn disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      {/* Compact Replay Tutorial — at the very bottom */}
      <button
        data-tour="settings-replay"
        onClick={() => {
          resetAllTutorials();
          toast.success("Tutorial will replay on each tab");
          navigate("/");
        }}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-border bg-secondary/30 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all"
      >
        <PlayCircle className="w-4 h-4" />
        Replay Tutorial
      </button>
    </div>
  );
};

export default SettingsPage;
