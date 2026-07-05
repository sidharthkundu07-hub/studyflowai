import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, KeyRound, Lock, MessageSquare, Camera, Loader2, Save, AtSign, ChevronRight, Shield } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface Me {
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  username_changed_at: string | null;
}

const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export default function CommunitySettings() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) { navigate("/community"); return; }
    supabase.from("profiles")
      .select("username, display_name, avatar_url, username_changed_at")
      .eq("user_id", user.id).maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const d = data as any;
        setMe(d);
        setName(d.display_name || "");
        setUsername(d.username || "");
        setAvatar(d.avatar_url || null);
      });
  }, [user, navigate]);

  const nextAllowed = me?.username_changed_at
    ? new Date(new Date(me.username_changed_at).getTime() + COOLDOWN_MS) : null;
  const onCooldown = nextAllowed ? nextAllowed > new Date() : false;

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
      if (signed?.signedUrl) {
        setAvatar(signed.signedUrl);
        await supabase.rpc("update_avatar_url", { _url: signed.signedUrl });
        toast.success("Profile photo updated");
      }
    } catch (e: any) { toast.error(e.message); }
    finally { setUploading(false); }
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await supabase.rpc("update_display_name", { _new: name });
      if (username && username !== me?.username) {
        const { error } = await supabase.rpc("change_username", { _new: username });
        if (error) throw error;
      }
      toast.success("Profile saved");
      setMe(prev => prev ? { ...prev, display_name: name || null, username, username_changed_at: username !== me?.username ? new Date().toISOString() : prev.username_changed_at } : prev);
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  const sectionRow = (icon: any, title: string, subtitle: string, to: string, danger?: boolean) => {
    const Icon = icon;
    return (
      <button
        onClick={() => navigate(to)}
        className="w-full flex items-center gap-4 px-4 py-3.5 rounded-xl hover:bg-secondary/40 active:bg-secondary/60 transition-colors text-left group"
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${danger ? "bg-red-500/10 border-red-500/30 text-red-400" : "bg-primary/10 border-primary/30 text-primary group-hover:shadow-[0_0_14px_-2px_hsl(var(--primary)/0.6)]"}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-foreground text-sm">{title}</div>
          <div className="text-xs text-muted-foreground truncate">{subtitle}</div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </button>
    );
  };

  return (
    <div className="max-w-2xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 py-3 mb-2 bg-background/80 backdrop-blur-xl">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
          Community Settings
        </h1>
      </div>

      {/* Profile card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32 }}
        className="glass neon-card rounded-2xl p-5 sm:p-6 border border-primary/30 relative overflow-hidden"
      >
        <div className="absolute -top-20 -right-20 w-56 h-56 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-accent/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative space-y-5">
          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer group flex-shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-primary via-accent to-purple-500 flex items-center justify-center text-2xl sm:text-3xl font-bold text-primary-foreground overflow-hidden ring-2 ring-primary/40 shadow-[0_0_28px_-4px_hsl(var(--primary)/0.7)]">
                {avatar ? <img src={avatar} alt="" className="w-full h-full object-cover" /> : (name[0] || username[0] || "?").toUpperCase()}
              </div>
              <div className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary border-2 border-card flex items-center justify-center group-hover:scale-110 transition-transform">
                {uploading ? <Loader2 className="w-4 h-4 text-primary-foreground animate-spin" /> : <Camera className="w-4 h-4 text-primary-foreground" />}
              </div>
              <input type="file" accept="image/*" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (f) uploadAvatar(f); e.target.value = "";
              }} />
            </label>
            <div className="min-w-0">
              <div className="text-lg font-bold text-foreground truncate">{name || `@${username}`}</div>
              {name && <div className="text-xs text-muted-foreground truncate">@{username}</div>}
              <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                <Shield className="w-2.5 h-2.5" /> End-to-end secured
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block">Display name</label>
            <input
              value={name} onChange={(e) => setName(e.target.value)} maxLength={40}
              placeholder="Your name as friends see it"
              className="w-full px-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block">User ID</label>
            <div className="relative">
              <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20}
                disabled={onCooldown}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-60"
              />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {onCooldown
                ? `You can change your User ID again on ${nextAllowed?.toLocaleDateString()}.`
                : "3–20 chars · letters, numbers, underscore · once per 7 days"}
            </p>
          </div>

          <button
            onClick={save} disabled={saving}
            className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-primary/30"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save profile
          </button>
        </div>
      </motion.section>

      {/* Sections */}
      <motion.section
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.05 }}
        className="mt-5 glass neon-card rounded-2xl p-2 sm:p-3 divide-y divide-border/40"
      >
        {sectionRow(KeyRound, "Account", user?.email || "Security notifications, change email", "/settings")}
        {sectionRow(Lock, "Privacy", "Last seen, profile picture, read receipts, disappearing messages", "/community-settings/privacy")}
        {sectionRow(MessageSquare, "Chats", "Theme, wallpaper, font size, enter to send", "/community-settings/chats")}
      </motion.section>
    </div>
  );
}