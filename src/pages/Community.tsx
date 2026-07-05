import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, UserPlus, Search, Send, Check, X, MessageCircle, Loader2, AtSign, Inbox,
  ArrowLeft, MoreVertical, Paperclip, Image as ImageIcon, Video as VideoIcon, FileText,
  Trash2, Edit3, Copy as CopyIcon, Ban, CheckCheck, Shield, Settings as SettingsIcon,
  LogIn,
} from "lucide-react";
import { toast } from "sonner";
import { format, isToday, isYesterday, differenceInDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLongPress } from "@/hooks/useLongPress";
import { useCommunityPrefs } from "@/hooks/useCommunityPrefs";
import ChatBackground from "@/components/community/ChatBackground";
import ImageLightbox from "@/components/community/ImageLightbox";
import ProfilePeek from "@/components/community/ProfilePeek";
import { preloadImage, isImageCached } from "@/lib/imageCache";
import { ensureNotificationPermission, notify } from "@/lib/chatNotifications";

type FriendRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
};

type DM = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string | null;
  created_at: string;
  read_at: string | null;
  edited_at: string | null;
  deleted_for_sender: boolean;
  deleted_for_everyone: boolean;
  deleted_for_receiver?: boolean;
  attachment_url: string | null;
  attachment_type: string | null;
  attachment_name: string | null;
  pending?: boolean; // optimistic-send state
};

type UserCard = { user_id: string; username: string; display_name: string | null; avatar_url?: string | null; last_seen_at: string | null };

// ---------- Avatar ----------
const Avatar = ({ card, size = 44, online }: { card: UserCard; size?: number; online?: boolean }) => {
  const initial = (card.display_name?.[0] || card.username[0] || "?").toUpperCase();
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <div className="w-full h-full rounded-full bg-gradient-to-br from-primary via-accent to-purple-500 flex items-center justify-center text-primary-foreground font-bold overflow-hidden ring-1 ring-primary/30 shadow-lg shadow-primary/20"
        style={{ fontSize: size * 0.4 }}>
        {card.avatar_url ? (
          <img src={card.avatar_url} alt="" className="w-full h-full object-cover" />
        ) : initial}
      </div>
      {online && (
        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-card shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
      )}
    </div>
  );
};

// ---------- helpers ----------
const dateSeparatorLabel = (iso: string) => {
  const d = new Date(iso);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  if (differenceInDays(new Date(), d) < 7) return format(d, "EEEE");
  return format(d, "dd MMM yyyy");
};

const lastSeenLabel = (iso: string | null | undefined) => {
  if (!iso) return "last seen recently";
  const d = new Date(iso);
  const day = isToday(d) ? "today" : isYesterday(d) ? "yesterday" : format(d, "EEE");
  return `last seen ${day} ${format(d, "h:mm a")}`;
};

// ---------- Action sheet ----------
const ActionSheet = ({ open, onClose, title, actions }: {
  open: boolean; onClose: () => void; title?: string;
  actions: { label: string; icon: any; onClick: () => void; danger?: boolean }[];
}) => (
  <AnimatePresence>
    {open && (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
        onClick={onClose}>
        <motion.div initial={{ y: 30, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 30 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-2xl border border-border bg-card overflow-hidden shadow-2xl">
          {title && <div className="px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">{title}</div>}
          {actions.map((a, i) => {
            const Icon = a.icon;
            return (
              <button key={i} onClick={() => { a.onClick(); onClose(); }}
                className={`w-full flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-secondary/50 transition-colors ${
                  a.danger ? "text-red-400" : "text-foreground"}`}>
                <Icon className="w-4 h-4" />
                <span>{a.label}</span>
              </button>
            );
          })}
          <button onClick={onClose} className="w-full px-4 py-3.5 text-sm text-muted-foreground border-t border-border hover:bg-secondary/30">
            Cancel
          </button>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

// ---------- Friend row ----------
const FriendRow = ({ card, onOpen, onLongPress, unread }: {
  card: UserCard; onOpen: () => void; onLongPress: () => void; unread?: number;
}) => {
  const longPress = useLongPress(onLongPress, 500);
  return (
    <div {...longPress}
      className="group w-full flex items-center gap-3 p-3 rounded-xl bg-secondary/30 hover:bg-primary/10 border border-border/60 hover:border-primary/40 transition-all cursor-pointer select-none backdrop-blur-sm"
      onClick={onOpen}>
      <Avatar card={card} />
      <div className="flex-1 min-w-0">
        {card.display_name ? (
          <>
            <div className="font-semibold text-foreground truncate text-sm">{card.display_name}</div>
            <div className="text-xs text-muted-foreground truncate">@{card.username}</div>
          </>
        ) : (
          <div className="font-semibold text-foreground truncate text-sm">@{card.username}</div>
        )}
      </div>
      {unread && unread > 0 ? (
        <div className="min-w-[26px] h-[26px] px-1.5 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-500 text-[11px] font-bold text-emerald-950 flex items-center justify-center shadow-[0_0_14px_rgba(52,211,153,0.7)] ring-1 ring-emerald-300/60">
          {unread > 99 ? "99+" : unread}
        </div>
      ) : (
        <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center group-hover:bg-primary/25 group-hover:shadow-[0_0_12px_hsl(var(--primary)/0.5)] transition-all">
          <MessageCircle className="w-4 h-4 text-primary" />
        </div>
      )}
    </div>
  );
};

// ---------- Message bubble ----------
const MessageBubble = ({ msg, mine, onLongPress, peerCard, showAvatar, onImageClick }: {
  msg: DM; mine: boolean; onLongPress: () => void; peerCard?: UserCard | null; showAvatar?: boolean;
  onImageClick?: (url: string, name?: string) => void;
}) => {
  const longPress = useLongPress(onLongPress, 450);
  const deleted = msg.deleted_for_everyone;

  // Preload + cache image attachments so the lightbox opens instantly.
  useEffect(() => {
    if (msg.attachment_type === "image" && msg.attachment_url) {
      preloadImage(msg.attachment_url);
    }
  }, [msg.attachment_url, msg.attachment_type]);

  const tick = (() => {
    if (!mine || deleted) return null;
    // Sending (optimistic) → single muted tick
    if (msg.pending) {
      return <Check className="w-3.5 h-3.5 opacity-70" aria-label="sending" />;
    }
    // Read → double emerald tick
    if (msg.read_at) {
      return <CheckCheck className="w-3.5 h-3.5 text-emerald-300 drop-shadow-[0_0_4px_rgba(110,231,183,0.7)]" aria-label="read" />;
    }
    // Delivered (stored on server, peer hasn't opened yet) → double muted tick
    return <CheckCheck className="w-3.5 h-3.5 opacity-80" aria-label="delivered" />;
  })();

  return (
    <div className={`flex items-end gap-1.5 ${mine ? "justify-end" : "justify-start"}`}>
      {!mine && peerCard && (
        <div className={showAvatar ? "opacity-100" : "opacity-0"} style={{ width: 28, height: 28 }}>
          {showAvatar && <Avatar card={peerCard} size={28} />}
        </div>
      )}
      <div {...longPress}
        className={`max-w-[85%] sm:max-w-[70%] px-3 py-2 rounded-2xl text-sm select-none cursor-pointer ${
          mine ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-secondary/60 text-foreground rounded-bl-sm"
        } ${deleted ? "italic opacity-70" : ""}`}>
        {deleted ? (
          <div className="flex items-center gap-1.5"><Ban className="w-3 h-3" /> This message was deleted</div>
        ) : (
          <>
            {msg.attachment_url && msg.attachment_type === "image" && (
              <img src={msg.attachment_url} alt={msg.attachment_name || ""}
                loading="lazy" decoding="async"
                onLoad={() => msg.attachment_url && preloadImage(msg.attachment_url)}
                onClick={(e) => { e.stopPropagation(); onImageClick?.(msg.attachment_url!, msg.attachment_name || undefined); }}
                className="rounded-lg max-h-64 mb-1 object-cover cursor-zoom-in active:opacity-80" />
            )}
            {msg.attachment_url && msg.attachment_type === "video" && (
              <video src={msg.attachment_url} controls className="rounded-lg max-h-64 mb-1" />
            )}
            {msg.attachment_url && msg.attachment_type === "file" && (
              <a href={msg.attachment_url} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 mb-1 underline">
                <FileText className="w-4 h-4" />{msg.attachment_name || "file"}
              </a>
            )}
            {msg.content && <div className="whitespace-pre-wrap break-words">{msg.content}</div>}
          </>
        )}
        <div className={`text-[9px] mt-0.5 flex items-center gap-1 ${mine ? "text-primary-foreground/70 justify-end" : "text-muted-foreground"}`}>
          {msg.edited_at && !deleted && <span className="italic">edited</span>}
          <span>{format(new Date(msg.created_at), "HH:mm")}</span>
          {tick}
        </div>
      </div>
    </div>
  );
};

// ============= MAIN =============
const Community = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [hasUsername, setHasUsername] = useState<boolean | null>(null);

  type TabKey = "friends" | "requests" | "find";
  const [tab, setTab] = useState<TabKey>("friends");

  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [cards, setCards] = useState<Record<string, UserCard>>({});
  const [findInput, setFindInput] = useState("");
  const [friendSearch, setFriendSearch] = useState("");
  const [finding, setFinding] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeChat, setActiveChat] = useState<UserCard | null>(null);
  const [messages, setMessages] = useState<DM[]>([]);
  const [unreadByPeer, setUnreadByPeer] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [editingMsg, setEditingMsg] = useState<DM | null>(null);

  const [theyTyping, setTheyTyping] = useState(false);
  const [presence, setPresence] = useState<Record<string, boolean>>({});

  const [friendSheet, setFriendSheet] = useState<UserCard | null>(null);
  const [msgSheet, setMsgSheet] = useState<DM | null>(null);
  const [chatMenu, setChatMenu] = useState(false);
  const [attachMenu, setAttachMenu] = useState(false);
  const [peekOpen, setPeekOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const { prefs } = useCommunityPrefs();

  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<number | null>(null);
  const fileImgRef = useRef<HTMLInputElement>(null);
  const fileVidRef = useRef<HTMLInputElement>(null);
  const fileAnyRef = useRef<HTMLInputElement>(null);

  const markReadForPeer = useCallback(async (otherId: string) => {
    if (!user || !prefs.readReceipts) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.rpc("mark_messages_read", { _other: otherId });
    if (error) {
      console.warn("Could not mark chat messages as read", error.message);
      return;
    }
    setUnreadByPeer((prev) => prev[otherId] ? { ...prev, [otherId]: 0 } : prev);
    setMessages((prev) => prev.map((m) => (
      m.sender_id === otherId && m.receiver_id === user.id && !m.read_at
        ? { ...m, read_at: readAt }
        : m
    )));
  }, [user, prefs.readReceipts]);

  // ---------- gate guests ----------
  useEffect(() => {
    if (!user) { setHasUsername(false); return; }
    (async () => {
      const { data } = await supabase.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
      setHasUsername(!!data?.username);
    })();
  }, [user, navigate]);

  // ---------- last-seen + presence ----------
  useEffect(() => {
    if (!user || !hasUsername) return;
    const ch = supabase.channel("community-presence", { config: { presence: { key: user.id } } });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      const map: Record<string, boolean> = {};
      Object.keys(state).forEach(k => { map[k] = true; });
      setPresence(map);
    }).subscribe(async (s) => {
      if (s === "SUBSCRIBED") await ch.track({ online_at: new Date().toISOString() });
    });
    return () => { supabase.removeChannel(ch); };
  }, [user, hasUsername]);

  // ---------- ask for browser notification permission once ----------
  useEffect(() => {
    if (user && hasUsername) ensureNotificationPermission();
  }, [user, hasUsername]);

  // ---------- global DM notifications (any friend, even when chat is closed) ----------
  useEffect(() => {
    if (!user || !hasUsername) return;
    // Use ':' before the UUID: realtime RLS requires the uid to be bounded by a non UUID character.
    const ch = supabase.channel(`dm-inbox:${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `receiver_id=eq.${user.id}` },
        (p) => {
          const m = p.new as DM;
          // Bump unread badge for this sender unless the user is actively reading this chat.
          const reading = activeChat?.user_id === m.sender_id && !document.hidden;
          if (!reading) {
            setUnreadByPeer((prev) => ({ ...prev, [m.sender_id]: (prev[m.sender_id] || 0) + 1 }));
          } else if (prefs.readReceipts) {
            markReadForPeer(m.sender_id);
          }
          if (m.attachment_type === "image" && m.attachment_url) preloadImage(m.attachment_url);
          // Skip if the user is actively viewing this conversation in the foreground.
          if (reading) return;
          const senderCard = cards[m.sender_id];
          const title = senderCard?.display_name || (senderCard?.username ? `@${senderCard.username}` : "New message");
          const body = m.content
            ? m.content.slice(0, 140)
            : m.attachment_type === "image" ? "📷 Photo"
            : m.attachment_type === "video" ? "🎥 Video"
            : m.attachment_type === "file"  ? "📎 File"
            : "New message";
          notify({
            title,
            body,
            icon: senderCard?.avatar_url || undefined,
            tag: `dm-${m.sender_id}`,
            onClick: () => senderCard && setActiveChat(senderCard),
          });
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, hasUsername, activeChat, cards, prefs.readReceipts, markReadForPeer]);

  // ---------- load requests ----------
  const loadRequests = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase.from("friend_requests").select("*")
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order("created_at", { ascending: false });
    if (error) { toast.error(error.message); return; }
    const list = (data || []) as FriendRequest[];
    setRequests(list);
    const ids = Array.from(new Set(list.flatMap(r => [r.sender_id, r.receiver_id]))).filter(id => id !== user.id);
    if (ids.length) {
      const { data: rows } = await supabase.rpc("get_usernames", { _ids: ids });
      const map: Record<string, UserCard> = {};
      (rows || []).forEach((n: any) => { map[n.user_id] = n; });
      setCards(prev => ({ ...prev, ...map }));
    }
  }, [user]);

  useEffect(() => {
    if (!user || !hasUsername) return;
    setLoading(true);
    loadRequests().finally(() => setLoading(false));
    const ch = supabase.channel("community-fr")
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests" }, () => loadRequests())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (p) => {
        const r = p.new as any;
        setCards(prev => prev[r.user_id]
          ? { ...prev, [r.user_id]: { ...prev[r.user_id], display_name: r.display_name, username: r.username, avatar_url: r.avatar_url, last_seen_at: r.last_seen_at } }
          : prev);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, hasUsername, loadRequests]);

  // ---------- friends list ----------
  const friends = useMemo<UserCard[]>(() => {
    if (!user) return [];
    return requests
      .filter(r => r.status === "accepted")
      .map(r => {
        const other = r.sender_id === user.id ? r.receiver_id : r.sender_id;
        return cards[other] || { user_id: other, username: "…", display_name: null, last_seen_at: null };
      });
  }, [requests, cards, user]);

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(f =>
      f.username.toLowerCase().includes(q) || (f.display_name || "").toLowerCase().includes(q));
  }, [friends, friendSearch]);

  const incoming = useMemo(() => requests.filter(r => r.status === "pending" && r.receiver_id === user?.id), [requests, user]);
  const outgoing = useMemo(() => requests.filter(r => r.status === "pending" && r.sender_id === user?.id), [requests, user]);

  // ---------- unread badges + bulk thumbnail preload (runs whenever friend list changes) ----------
  useEffect(() => {
    if (!user || !hasUsername || friends.length === 0) return;
    let cancelled = false;
    (async () => {
      // 1) Unread counts grouped per sender (RLS already restricts to my inbox).
      const { data: unread } = await supabase
        .from("direct_messages")
        .select("sender_id")
        .eq("receiver_id", user.id)
        .is("read_at", null)
        .eq("deleted_for_everyone", false)
        .eq("deleted_for_receiver", false);
      if (cancelled) return;
      const counts: Record<string, number> = {};
      (unread || []).forEach((r: any) => { counts[r.sender_id] = (counts[r.sender_id] || 0) + 1; });
      setUnreadByPeer(counts);

      // 2) Bulk preload latest image attachments across all conversations so the lightbox opens instantly.
      const { data: imgs } = await supabase
        .from("direct_messages")
        .select("attachment_url")
        .eq("attachment_type", "image")
        .eq("deleted_for_everyone", false)
        .not("attachment_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(120);
      (imgs || []).forEach((r: any) => preloadImage(r.attachment_url));
    })();
    return () => { cancelled = true; };
  }, [user, hasUsername, friends.length]);

  // ---------- friend actions ----------
  const sendRequest = async () => {
    if (!user) return;
    const v = findInput.trim();
    if (!v) return;
    setFinding(true);
    try {
      const { data, error } = await supabase.rpc("find_user_by_username", { _username: v });
      if (error) throw error;
      const found = (data || [])[0];
      if (!found) { toast.error("No user with that ID."); return; }
      if (found.user_id === user.id) { toast.error("That's you 😅"); return; }
      const existing = requests.find(r =>
        (r.sender_id === user.id && r.receiver_id === found.user_id) ||
        (r.sender_id === found.user_id && r.receiver_id === user.id));
      if (existing) { toast.info(existing.status === "accepted" ? "Already friends." : "Request already exists."); return; }
      const { error: insErr } = await supabase.from("friend_requests")
        .insert({ sender_id: user.id, receiver_id: found.user_id, status: "pending" });
      if (insErr) throw insErr;
      toast.success(`Request sent to @${found.username}`);
      setFindInput("");
      setCards(p => ({ ...p, [found.user_id]: { ...found, last_seen_at: null } }));
      loadRequests();
    } catch (e: any) { toast.error(e.message); }
    finally { setFinding(false); }
  };

  const respond = async (id: string, status: "accepted" | "declined") => {
    const { error } = await supabase.from("friend_requests").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else toast.success(status === "accepted" ? "Friend added!" : "Request declined.");
  };
  const cancelReq = async (id: string) => {
    const { error } = await supabase.from("friend_requests").delete().eq("id", id);
    if (error) toast.error(error.message); else loadRequests();
  };
  const removeFriend = async (other: string) => {
    const { error } = await supabase.rpc("delete_friendship", { _other: other });
    if (error) toast.error(error.message);
    else { toast.success("Friend removed"); setActiveChat(null); loadRequests(); }
  };
  const blockFriend = async (other: string) => {
    const { error } = await supabase.rpc("block_user", { _other: other });
    if (error) toast.error(error.message);
    else { toast.success("User blocked"); setActiveChat(null); loadRequests(); }
  };

  // ---------- chat ----------
  const loadMessages = useCallback(async (otherId: string) => {
    if (!user) return;
    const { data, error } = await supabase.from("direct_messages").select("*")
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${user.id})`)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) { toast.error(error.message); return; }
    // Hide messages the user has personally deleted ("delete for me" persists across reloads).
    const me = user.id;
    const visible = ((data || []) as DM[]).filter((m) => {
      if (m.sender_id === me && m.deleted_for_sender) return false;
      if (m.receiver_id === me && m.deleted_for_receiver) return false;
      return true;
    });
    setMessages(visible);
    markReadForPeer(otherId);
    setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }), 50);
  }, [user, markReadForPeer]);

  // ---------- keep peer's last_seen / avatar fresh while chat is open ----------
  useEffect(() => {
    if (!activeChat || !user) return;
    let cancelled = false;
    const refresh = async () => {
      const { data } = await supabase.rpc("get_usernames", { _ids: [activeChat.user_id] });
      const row = (data || [])[0];
      if (!row || cancelled) return;
      setCards((prev) => ({ ...prev, [row.user_id]: row }));
      setActiveChat((prev) => (prev && prev.user_id === row.user_id ? { ...prev, ...row } : prev));
    };
    refresh();
    const id = window.setInterval(refresh, 20000);
    const onVis = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [activeChat?.user_id, user]);

  useEffect(() => {
    if (!activeChat || !user) return;
    loadMessages(activeChat.user_id);
    const peer = activeChat.user_id;
    // Topic MUST contain auth.uid() to satisfy realtime RLS; sort the pair so both sides share it.
    const pair = [user.id, peer].sort().join("__");
    const ch = supabase.channel(`dm:${pair}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, (p) => {
        const m = p.new as DM;
        const inThis = (m.sender_id === user.id && m.receiver_id === peer) ||
                       (m.sender_id === peer && m.receiver_id === user.id);
        if (!inThis) return;
        setMessages(prev => prev.some(x => x.id === m.id) ? prev : [...prev, m]);
        if (m.sender_id === peer) markReadForPeer(peer);
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 30);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "direct_messages" }, (p) => {
        const m = p.new as DM;
        setMessages(prev => prev.map(x => x.id === m.id ? { ...x, ...m } : x));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "typing_indicators" }, (p) => {
        const row: any = p.new || p.old;
        if (!row) return;
        if (row.user_id === peer && row.peer_id === user.id) {
          setTheyTyping(p.eventType !== "DELETE" && row.is_typing &&
            (Date.now() - new Date(row.updated_at).getTime() < 8000));
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [activeChat, user, loadMessages, markReadForPeer]);

  // typing broadcast (debounced)
  const broadcastTyping = () => {
    if (!user || !activeChat) return;
    supabase.from("typing_indicators").upsert(
      { user_id: user.id, peer_id: activeChat.user_id, is_typing: true, updated_at: new Date().toISOString() },
      { onConflict: "user_id,peer_id" }
    );
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      supabase.from("typing_indicators").update({ is_typing: false, updated_at: new Date().toISOString() })
        .eq("user_id", user.id).eq("peer_id", activeChat.user_id);
    }, 2500);
  };

  const sendMessage = async () => {
    if (!user || !activeChat) return;
    const c = draft.trim();
    if (!c && !editingMsg) return;
    setSending(true);
    try {
      if (editingMsg) {
        await supabase.from("direct_messages").update({ content: c, edited_at: new Date().toISOString() })
          .eq("id", editingMsg.id);
        setEditingMsg(null);
        setDraft("");
      } else {
        // Optimistic insert so the user sees a single (sending) tick immediately.
        const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const optimistic: DM = {
          id: tempId,
          sender_id: user.id,
          receiver_id: activeChat.user_id,
          content: c,
          created_at: new Date().toISOString(),
          read_at: null,
          edited_at: null,
          deleted_for_sender: false,
          deleted_for_everyone: false,
          deleted_for_receiver: false,
          attachment_url: null,
          attachment_type: null,
          attachment_name: null,
          pending: true,
        };
        setMessages((prev) => [...prev, optimistic]);
        setDraft("");
        setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 20);

        const { data, error } = await supabase.from("direct_messages").insert({
          sender_id: user.id, receiver_id: activeChat.user_id, content: c,
        }).select().single();
        if (error) {
          // rollback on failure
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          toast.error(error.message);
          return;
        }
        // swap optimistic row with the server row (2 ticks: delivered)
        setMessages((prev) => {
          if (prev.some((m) => m.id === data.id)) return prev.filter((m) => m.id !== tempId);
          return prev.map((m) => (m.id === tempId ? (data as DM) : m));
        });
      }
    } finally { setSending(false); }
  };

  const sendAttachment = async (file: File, kind: "image" | "video" | "file") => {
    if (!user || !activeChat) return;
    if (file.size > 25 * 1024 * 1024) { toast.error("File too large (25 MB max)"); return; }
    setSending(true);
    try {
      const ext = file.name.split(".").pop() || "bin";
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("chat-attachments").upload(path, file);
      if (upErr) throw upErr;
      const { data: signed } = await supabase.storage.from("chat-attachments").createSignedUrl(path, 60 * 60 * 24 * 7);
      await supabase.from("direct_messages").insert({
        sender_id: user.id, receiver_id: activeChat.user_id,
        content: null, attachment_url: signed?.signedUrl || null,
        attachment_type: kind, attachment_name: file.name,
      });
      toast.success("Sent");
    } catch (e: any) { toast.error(e.message); }
    finally { setSending(false); }
  };

  const deleteMsg = async (m: DM, scope: "me" | "everyone") => {
    if (scope === "everyone") {
      // Sender-only path (UI gates this option).
      const { error } = await supabase.from("direct_messages")
        .update({ deleted_for_everyone: true, content: null, attachment_url: null }).eq("id", m.id);
      if (error) toast.error(error.message);
    } else {
      // Persisted per-user delete so it stays gone after reload.
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      const { error } = await supabase.rpc("delete_dm_for_me", { _id: m.id });
      if (error) toast.error(error.message);
    }
  };

  if (hasUsername === null) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>;
  }

  // ---------- Guest view ----------
  if (!user || !hasUsername) {
    return (
      <div className="max-w-2xl mx-auto px-3 sm:px-0 pt-8 animate-fade-in">
        <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/10 p-8 sm:p-12 text-center">
          <div className="absolute -top-20 -right-20 w-72 h-72 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-72 h-72 bg-accent/20 rounded-full blur-3xl" />
          <div className="relative space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-2xl shadow-primary/40">
              <Users className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              Welcome to Community
            </h1>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {user
                ? "Pick a User ID and add a profile photo so friends can find you and start chatting."
                : "Sign in to connect with study buddies, send messages, share notes, and grow together."}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {user ? (
                <button onClick={() => navigate("/settings")}
                  className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 inline-flex items-center gap-2 shadow-lg shadow-primary/30">
                  <SettingsIcon className="w-4 h-4" /> Set up your profile
                </button>
              ) : (
                <button onClick={() => navigate("/auth")}
                  className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 inline-flex items-center gap-2 shadow-lg shadow-primary/30">
                  <LogIn className="w-4 h-4" /> Sign in to continue
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>;
  }

  const peerOnline = activeChat ? !!presence[activeChat.user_id] : false;

  // ---------- CHAT FULL SCREEN ----------
  if (activeChat) {
    // group messages with date separators
    const grouped: ({ type: "sep"; label: string; key: string } | { type: "msg"; msg: DM })[] = [];
    let lastDay = "";
    const visible = messages.filter((m) => {
      if (m.sender_id === user?.id && m.deleted_for_sender) return false;
      if (m.receiver_id === user?.id && m.deleted_for_receiver) return false;
      return true;
    });
    visible.forEach(m => {
      const day = format(new Date(m.created_at), "yyyy-MM-dd");
      if (day !== lastDay) {
        grouped.push({ type: "sep", label: dateSeparatorLabel(m.created_at), key: `sep-${day}` });
        lastDay = day;
      }
      grouped.push({ type: "msg", msg: m });
    });

    const fontPx = prefs.fontSize === "small" ? 13 : prefs.fontSize === "large" ? 16 : 14;

    return (
      <div className="fixed inset-0 z-[150] bg-background flex flex-col" style={{ fontSize: fontPx }}>
        {/* Header */}
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-card/80 backdrop-blur-xl">
          <button onClick={() => setActiveChat(null)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => setPeekOpen(true)}
            className="rounded-full focus:outline-none focus:ring-2 focus:ring-primary/50"
            aria-label="View profile"
          >
            <Avatar card={activeChat} size={40} online={peerOnline} />
          </button>
          <button
            onClick={() => setPeekOpen(true)}
            className="flex-1 min-w-0 text-left"
          >
            <div className="font-semibold text-foreground truncate text-sm">
              {activeChat.display_name || `@${activeChat.username}`}
            </div>
            <div className="text-[10px] text-muted-foreground truncate">
              {activeChat.display_name && <span>@{activeChat.username} · </span>}
              {theyTyping
                ? <span className="text-primary">typing…</span>
                : peerOnline
                  ? <span className="text-emerald-400">online</span>
                  : lastSeenLabel(activeChat.last_seen_at)}
            </div>
          </button>
          <button onClick={() => setChatMenu(true)} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>

        {/* E2E banner */}
        <div className="px-3 py-1.5 bg-primary/5 border-b border-primary/10 flex items-center justify-center gap-1.5 text-[10px] text-primary/80">
          <Shield className="w-3 h-3" /> Messages are end-to-end secured
        </div>

        {/* Messages — animated wallpaper sits beneath */}
        <div className="relative flex-1 overflow-hidden">
          <ChatBackground variant={prefs.wallpaper} />
          <div
            ref={scrollRef}
            className="chat-scroll relative h-full overflow-y-auto p-3 space-y-2"
          >
          {grouped.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-12">Say hi 👋 to start the conversation.</div>
          )}
          {grouped.map((g, idx) => g.type === "sep" ? (
            <div key={g.key} className="flex justify-center my-2">
              <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-card/70 backdrop-blur text-muted-foreground border border-border/60">
                {g.label}
              </span>
            </div>
          ) : (
            (() => {
              const next = grouped[idx + 1];
              const isLastOfGroup = !next || next.type === "sep" ||
                (next.type === "msg" && next.msg.sender_id !== g.msg.sender_id);
              return (
                <MessageBubble key={g.msg.id} msg={g.msg} mine={g.msg.sender_id === user?.id}
                  peerCard={activeChat} showAvatar={isLastOfGroup}
                  onLongPress={() => setMsgSheet(g.msg)}
                  onImageClick={(url) => setLightboxUrl(url)} />
              );
            })()
          ))}
          </div>
        </div>

        {/* Editing chip */}
        {editingMsg && (
          <div className="px-3 py-1.5 flex items-center gap-2 bg-primary/10 border-t border-primary/30 text-xs">
            <Edit3 className="w-3 h-3 text-primary" />
            <span className="flex-1 truncate text-primary">Editing message</span>
            <button onClick={() => { setEditingMsg(null); setDraft(""); }} className="text-muted-foreground hover:text-foreground">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Input */}
        <div className="p-2.5 border-t border-border flex gap-2 items-end bg-card/80">
          <button onClick={() => setAttachMenu(true)} className="p-2.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary/50">
            <Paperclip className="w-5 h-5" />
          </button>
          <textarea value={draft}
            onChange={(e) => { setDraft(e.target.value); broadcastTyping(); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && prefs.enterIsSend) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Message…" rows={1} maxLength={2000}
            className="flex-1 px-3 py-2.5 rounded-2xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none max-h-32" />
          <button onClick={sendMessage} disabled={sending || (!draft.trim() && !editingMsg)}
            className="p-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>

        {/* Hidden file inputs */}
        <input ref={fileImgRef} type="file" accept="image/*" hidden onChange={(e) => {
          const f = e.target.files?.[0]; if (f) sendAttachment(f, "image"); e.target.value = "";
        }} />
        <input ref={fileVidRef} type="file" accept="video/*" hidden onChange={(e) => {
          const f = e.target.files?.[0]; if (f) sendAttachment(f, "video"); e.target.value = "";
        }} />
        <input ref={fileAnyRef} type="file" hidden onChange={(e) => {
          const f = e.target.files?.[0]; if (f) sendAttachment(f, "file"); e.target.value = "";
        }} />

        {/* Sheets */}
        <ActionSheet open={chatMenu} onClose={() => setChatMenu(false)} title={`@${activeChat.username}`}
          actions={[
            { label: "Delete friendship", icon: Trash2, danger: true, onClick: () => removeFriend(activeChat.user_id) },
            { label: "Block user", icon: Ban, danger: true, onClick: () => blockFriend(activeChat.user_id) },
          ]} />
        <ActionSheet open={attachMenu} onClose={() => setAttachMenu(false)} title="Share"
          actions={[
            { label: "Photo", icon: ImageIcon, onClick: () => fileImgRef.current?.click() },
            { label: "Video", icon: VideoIcon, onClick: () => fileVidRef.current?.click() },
            { label: "Document", icon: FileText, onClick: () => fileAnyRef.current?.click() },
          ]} />
        <ActionSheet open={!!msgSheet} onClose={() => setMsgSheet(null)} title="Message"
          actions={msgSheet ? [
            ...(msgSheet.content ? [{ label: "Copy", icon: CopyIcon, onClick: () => {
              navigator.clipboard.writeText(msgSheet.content || ""); toast.success("Copied");
            } }] : []),
            ...(msgSheet.sender_id === user?.id && !msgSheet.deleted_for_everyone && msgSheet.content ? [{
              label: "Edit", icon: Edit3, onClick: () => { setEditingMsg(msgSheet); setDraft(msgSheet.content || ""); }
            }] : []),
            { label: "Delete for me", icon: Trash2, danger: true, onClick: () => deleteMsg(msgSheet, "me") },
            ...(msgSheet.sender_id === user?.id && !msgSheet.deleted_for_everyone ? [{
              label: "Delete for everyone", icon: Trash2, danger: true, onClick: () => deleteMsg(msgSheet, "everyone")
            }] : []),
          ] : []} />

        {/* Profile peek + Image lightbox */}
        <ProfilePeek
          card={peekOpen ? activeChat : null}
          online={peerOnline}
          onClose={() => setPeekOpen(false)}
        />
        <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      </div>
    );
  }

  // ---------- LIST VIEW ----------
  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6 animate-fade-in pb-12">
      <div className="glass neon-card rounded-2xl p-4 sm:p-6 border border-primary/30 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-primary/10 rounded-full blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/30">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Community</h1>
            <p className="text-[11px] sm:text-sm text-muted-foreground flex items-center gap-1.5">
              <Shield className="w-3 h-3" /> End-to-end secured chats with study buddies
            </p>
          </div>
        </div>
      </div>

      {/* === Premium Sliding Glass Tab Selector === */}
      {(() => {
        const tabs: { k: TabKey; label: string; count?: number; icon: any }[] = [
          { k: "friends", label: "Friends", count: friends.length, icon: Users },
          { k: "requests", label: "Requests", count: incoming.length, icon: Inbox },
          { k: "find", label: "Find", icon: Search },
        ];
        const ambientByTab: Record<TabKey, string> = {
          friends: "from-purple-500/25 via-fuchsia-500/15 to-transparent",
          requests: "from-blue-500/25 via-sky-500/15 to-transparent",
          find: "from-cyan-500/25 via-teal-500/15 to-transparent",
        };
        return (
          <div className="relative">
            {/* Ambient glow */}
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.5 }}
                className={`pointer-events-none absolute -inset-x-6 -top-8 h-48 bg-gradient-to-b ${ambientByTab[tab]} blur-3xl rounded-full`}
              />
            </AnimatePresence>

            {/* Glass selector */}
            <div className="relative p-1.5 rounded-2xl border border-primary/20 bg-card/40 backdrop-blur-xl shadow-[0_8px_32px_-12px_hsl(var(--primary)/0.4)]">
              <div className="relative grid grid-cols-3 gap-1">
                {tabs.map(({ k, label, count, icon: Icon }) => {
                  const active = tab === k;
                  return (
                    <motion.button
                      key={k}
                      onClick={() => setTab(k)}
                      whileTap={{ scale: 0.93 }}
                      animate={{ y: active ? -2 : 0 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      className="relative z-10 flex items-center justify-center gap-1.5 py-2.5 sm:py-3 px-1 rounded-xl text-xs sm:text-sm font-semibold"
                    >
                      {active && (
                        <motion.div
                          layoutId="tab-selector-glass"
                          transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-br from-primary/30 via-primary/20 to-accent/25 border border-primary/50 shadow-[0_0_24px_-4px_hsl(var(--primary)/0.7),inset_0_1px_0_hsl(var(--primary-foreground)/0.15)] backdrop-blur-md"
                        />
                      )}
                      <span className={`relative z-10 flex items-center gap-1.5 transition-colors ${
                        active ? "text-primary-foreground drop-shadow-[0_0_6px_hsl(var(--primary)/0.8)]" : "text-muted-foreground"
                      }`}>
                        <Icon className="w-4 h-4" />
                        <span className="hidden sm:inline">{label}</span>
                        {typeof count === "number" && count > 0 && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                            active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-primary/25 text-primary"
                          }`}>{count}</span>
                        )}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      <AnimatePresence mode="wait">
      {tab === "friends" && (
        <motion.section key="friends"
          initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}
          transition={{ type: "spring", stiffness: 280, damping: 28 }}
          className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
          {friends.length > 0 && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input value={friendSearch} onChange={(e) => setFriendSearch(e.target.value)}
                placeholder="Search friends" className="w-full pl-9 pr-3 py-2 rounded-xl bg-secondary/40 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" />
            </div>
          )}
          {filteredFriends.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <Users className="w-10 h-10 mx-auto text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">{friends.length === 0 ? "No friends yet" : "No matches"}</p>
              {friends.length === 0 && (
                <button onClick={() => setTab("find")}
                  className="text-xs text-primary hover:underline">Find someone by User ID →</button>
              )}
            </div>
          ) : filteredFriends.map(f => (
            <FriendRow key={f.user_id} card={f}
              unread={unreadByPeer[f.user_id]}
              onOpen={() => {
                setUnreadByPeer((prev) => prev[f.user_id] ? { ...prev, [f.user_id]: 0 } : prev);
                setActiveChat(f);
              }}
              onLongPress={() => setFriendSheet(f)} />
          ))}
        </motion.section>
      )}

      {tab === "requests" && (
        <motion.section key="requests"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.28 }}
          className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-2">Incoming ({incoming.length})</h3>
            {incoming.length === 0 ? <p className="text-xs text-muted-foreground">No incoming requests.</p>
              : incoming.map(r => {
                const c = cards[r.sender_id];
                return (
                  <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl bg-secondary/40 border border-border mb-2">
                    {c ? <Avatar card={c} size={36} /> : <div className="w-9 h-9 rounded-full bg-secondary" />}
                    <div className="flex-1 min-w-0">
                      {c?.display_name && <div className="text-sm font-semibold text-foreground truncate">{c.display_name}</div>}
                      <div className="text-xs text-muted-foreground truncate">@{c?.username || "…"}</div>
                    </div>
                    <button onClick={() => respond(r.id, "accepted")}
                      className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25"><Check className="w-4 h-4" /></button>
                    <button onClick={() => respond(r.id, "declined")}
                      className="p-2 rounded-lg bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25"><X className="w-4 h-4" /></button>
                  </div>
                );
              })}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-2">Sent ({outgoing.length})</h3>
            {outgoing.length === 0 ? <p className="text-xs text-muted-foreground">No pending sent requests.</p>
              : outgoing.map(r => {
                const c = cards[r.receiver_id];
                return (
                  <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl bg-secondary/40 border border-border mb-2">
                    {c ? <Avatar card={c} size={32} /> : <AtSign className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      {c?.display_name && <div className="text-sm font-semibold text-foreground truncate">{c.display_name}</div>}
                      <div className="text-xs text-foreground truncate">@{c?.username || "…"} <span className="text-[10px] text-muted-foreground">· waiting</span></div>
                    </div>
                    <button onClick={() => cancelReq(r.id)} className="text-xs text-muted-foreground hover:text-red-400">Cancel</button>
                  </div>
                );
              })}
          </div>
        </motion.section>
      )}

      {tab === "find" && (
        <motion.section key="find"
          initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          className="glass neon-card rounded-2xl p-3 sm:p-6 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Find someone by User ID</h3>
          <p className="text-xs text-muted-foreground">Ask your friend for their User ID (they can copy it from Settings).</p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input value={findInput} onChange={e => setFindInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && sendRequest()} placeholder="username"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" />
            </div>
            <button onClick={sendRequest} disabled={finding || !findInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5">
              {finding ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span className="hidden sm:inline">Send Request</span>
            </button>
          </div>
        </motion.section>
      )}

      </AnimatePresence>

      {/* Friend long-press sheet */}
      <ActionSheet open={!!friendSheet} onClose={() => setFriendSheet(null)}
        title={friendSheet ? `@${friendSheet.username}` : ""}
        actions={friendSheet ? [
          { label: "Open chat", icon: MessageCircle, onClick: () => setActiveChat(friendSheet) },
          { label: "Delete friend", icon: Trash2, danger: true, onClick: () => removeFriend(friendSheet.user_id) },
          { label: "Block user", icon: Ban, danger: true, onClick: () => blockFriend(friendSheet.user_id) },
        ] : []} />
    </div>
  );
};

export default Community;
