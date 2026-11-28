import { useSyncExternalStore } from "react";

// "New · shared by <name>" (chunk 05, Q-S2 A): to-dos opened in this tab since their notice
// was read. mark_read changes only mail_notification, which sends no live update, so the board
// and the list hide the mark from here until the collection reloads without the notice.
const seen = new Set<string>();
let version = 0;
const listeners = new Set<() => void>();

export function markSeen(todoId: string) {
  if (seen.has(todoId)) return;
  seen.add(todoId);
  version += 1;
  listeners.forEach((l) => l());
}

export function useSeen(): ReadonlySet<string> {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
  return seen;
}

// The mark's words: "New · shared by Marc Demo".
export const sharedLabel = (name: string) => `New · shared by ${name}`;
