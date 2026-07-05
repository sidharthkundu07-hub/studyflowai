import { useEffect, useState } from "react";

/**
 * All tutorial storage keys used across the app.
 * Update this list when adding tutorials to new pages.
 */
export const TUTORIAL_KEYS = [
  "studyflow-tutorial-dashboard",
  "studyflow-tutorial-schedule",
  "studyflow-tutorial-quiz",
  "studyflow-tutorial-question-paper",
  "studyflow-tutorial-analytics",
  "studyflow-tutorial-competitive",
  "studyflow-tutorial-settings",
] as const;

const REPLAY_QUEUE_KEY = "studyflow-tutorial-pending";

function readPendingTutorials(): string[] {
  try {
    const raw = sessionStorage.getItem(REPLAY_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    sessionStorage.removeItem(REPLAY_QUEUE_KEY);
    return [];
  }
}

function writePendingTutorials(keys: string[]) {
  if (keys.length === 0) {
    sessionStorage.removeItem(REPLAY_QUEUE_KEY);
    return;
  }
  sessionStorage.setItem(REPLAY_QUEUE_KEY, JSON.stringify(keys));
}

/** Reset every tutorial flag and trigger a replay across the app. */
export function resetAllTutorials() {
  TUTORIAL_KEYS.forEach(k => localStorage.removeItem(k));
  localStorage.removeItem("studyflow-tutorial-seen");
  writePendingTutorials([...TUTORIAL_KEYS]);
}

export function clearReplayFlag() {
  sessionStorage.removeItem(REPLAY_QUEUE_KEY);
}

/**
 * Returns whether the current page should force-show its tutorial because
 * the user just hit "Replay tutorial" or just signed up.
 */
export function useShouldForceShow(storageKey: string): boolean {
  const [force, setForce] = useState(false);

  useEffect(() => {
    const pending = readPendingTutorials();
    if (!pending.includes(storageKey)) return;

    setForce(true);
    writePendingTutorials(pending.filter(key => key !== storageKey));
  }, [storageKey]);

  return force;
}
