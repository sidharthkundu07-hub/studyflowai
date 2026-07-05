import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Loader2, AtSign, User, Camera, X } from "lucide-react";
import { toast } from "sonner";

const VALID = /^[a-zA-Z0-9_]{3,20}$/;
const SKIP_KEY = "studyflow-username-skipped";

export default function UsernameGate() {
  const { user } = useAuth();
  const [needs, setNeeds] = useState(false);
  const [value, setValue] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username, display_name, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      const skipped = sessionStorage.getItem(SKIP_KEY) === user.id;
      // Trigger gate if username missing, OR if display name not yet set and not skipped this session.
      if (!skipped && (!data?.username || !(data as any)?.display_name)) {
        setValue(data?.username || "");
        setDisplayName((data as any)?.display_name || "");
        setAvatarUrl((data as any)?.avatar_url || null);
        setNeeds(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  const uploadAvatar = async (file: File) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Max 5 MB"); return; }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: signed } = await supabase.storage.from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      if (signed?.signedUrl) setAvatarUrl(signed.signedUrl);
    } catch (e: any) { toast.error(e.message); }
    finally { setUploading(false); }
  };

  const submit = async () => {
    if (!user) return;
    const v = value.trim();
    if (!VALID.test(v)) {
      toast.error("3–20 chars: letters, numbers, underscore.");
      return;
    }
    setBusy(true);
    try {
      // Only check uniqueness if changing/new
      const { data: profileNow } = await supabase.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
      if (profileNow?.username?.toLowerCase() !== v.toLowerCase()) {
        const { data: existing } = await supabase.rpc("find_user_by_username", { _username: v });
        if (existing && existing.length > 0 && existing[0].user_id !== user.id) {
          toast.error("That ID is taken. Pick another.");
          return;
        }
      }
      const { error } = await supabase
        .from("profiles")
        .upsert({
          user_id: user.id,
          username: v,
          display_name: displayName.trim() || null,
          avatar_url: avatarUrl,
        }, { onConflict: "user_id" });
      if (error) { toast.error(error.message); return; }
      toast.success(`Welcome, @${v}!`);
      setNeeds(false);
    } finally { setBusy(false); }
  };

  const skip = () => {
    if (!user) return;
    sessionStorage.setItem(SKIP_KEY, user.id);
    setNeeds(false);
    toast.info("You can set a User ID anytime in Settings to use Community.");
  };

  if (!needs) return null;

  const initial = (displayName[0] || value[0] || "?").toUpperCase();

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      >
        <motion.div
          initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }}
          className="w-full max-w-md rounded-2xl border border-primary/40 bg-card p-5 sm:p-6 shadow-2xl"
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <h2 className="text-lg font-bold text-foreground">Set up your profile</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Add a photo, your name and a User ID so friends can find you in Community.
            You can skip and set this up anytime in Settings.
          </p>

          {/* Avatar */}
          <div className="flex justify-center mb-4">
            <label className="relative cursor-pointer group">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-2xl font-bold text-primary-foreground border-4 border-primary/40 shadow-lg shadow-primary/30 overflow-hidden">
                {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : initial}
              </div>
              <div className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary border-2 border-card flex items-center justify-center group-hover:scale-110 transition-transform">
                {uploading ? <Loader2 className="w-4 h-4 text-primary-foreground animate-spin" /> : <Camera className="w-4 h-4 text-primary-foreground" />}
              </div>
              <input type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) uploadAvatar(f); e.target.value = "";
              }} />
            </label>
          </div>

          <label className="text-xs font-medium text-foreground/80 mb-1 block">Display name</label>
          <div className="relative mb-3">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Sidharth"
              maxLength={40}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          <label className="text-xs font-medium text-foreground/80 mb-1 block">User ID</label>
          <div className="relative mb-2">
            <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. neet_aspirant_07"
              maxLength={20}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <p className="text-[11px] text-muted-foreground mb-4">
            3–20 characters · letters, numbers, underscore. Can be changed once a week.
          </p>

          <div className="flex gap-2">
            <button
              onClick={skip}
              className="flex-1 py-2.5 rounded-xl border border-border bg-secondary/30 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50"
            >
              Skip for now
            </button>
            <button
              onClick={submit}
              disabled={busy || !value.trim()}
              className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {busy ? "Saving…" : "Continue"}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
