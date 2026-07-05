import { useEffect, useState, useCallback } from "react";

export type LastSeenVisibility = "everyone" | "contacts" | "nobody";
export type WallpaperVariant = "neon" | "aurora" | "minimal";
export type FontSize = "small" | "medium" | "large";
export type DisappearingTimer = "off" | "24h" | "7d" | "90d";

export interface CommunityPrefs {
  lastSeen: LastSeenVisibility;
  profilePicture: LastSeenVisibility;
  readReceipts: boolean;
  disappearing: DisappearingTimer;
  wallpaper: WallpaperVariant;
  enterIsSend: boolean;
  fontSize: FontSize;
}

const DEFAULTS: CommunityPrefs = {
  lastSeen: "everyone",
  profilePicture: "everyone",
  readReceipts: true,
  disappearing: "off",
  wallpaper: "neon",
  enterIsSend: true,
  fontSize: "medium",
};

const KEY = "studyflow.community.prefs";

function read(): CommunityPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export function useCommunityPrefs() {
  const [prefs, setPrefs] = useState<CommunityPrefs>(() => read());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setPrefs(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = useCallback(<K extends keyof CommunityPrefs>(key: K, value: CommunityPrefs[K]) => {
    setPrefs(prev => {
      const next = { ...prev, [key]: value };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { prefs, update };
}

export function getCommunityPrefs(): CommunityPrefs {
  return read();
}