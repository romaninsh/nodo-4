import type { ReactNode } from "react";
import type { ChatFile, ChatMessage, ChatterPerms, Person, Reaction, SearchFilter } from "@/lib/chatter";
import type { EmailState, SendOutcome } from "@/lib/email";

export type Follower = { id: string; partner_id: string; name: string; subtypes: number[] };
export type Subtype = { id: number; label: string };

// What the chatter shows (the connected Chatter reads it from the API; the gallery passes
// sample data).
export type ChatterData = {
  todoId: string; // the record's id (a to-do's, a task's or, P05, a project's)
  // The record's own page, for message links (default: the to-do's, /todo/<id>).
  recordPath?: string;
  me: { partner_id: string; name: string };
  messages: ChatMessage[]; // newest first, deleted ones included (hidden on screen)
  loading: boolean;
  error?: string;
  more: boolean; // older messages remain
  files: ChatFile[];
  reactions: Record<string, Reaction[]>; // by message id
  bookmarks: string[]; // message ids I bookmarked
  unread: string[]; // message ids that notified me and I haven't read
  read?: string[]; // message ids that notified me and I have read (Mark as Unread)
  followers: Follower[];
  subtypes: Subtype[]; // the ones a follower may pick, in Odoo's order
  colleagues: Person[]; // who can be @mentioned or added (Q-C3)
  pinned: ChatMessage[];
  search?: { term: string; filter: SearchFilter; results: ChatMessage[]; loading: boolean };
  // A follower who isn't an assignee (chunk 05, Q-S1 A): posts, reacts, bookmarks, marks read
  // and unfollows; no edit, delete, pin, follower changes, file removal or activities.
  follower?: boolean;
  // Chunk 09: what is offered (lib/chatter.ts chatterPerms); without it, from `follower`.
  perms?: ChatterPerms;
  // "to-do", "task" or "project", for the followers menu's words.
  noun?: string;
  // P05: a line under the preferences dialog's list (Q-H3: what a project's preferences also
  // change; a task's: where to set them for new tasks). `mine`: my own preferences.
  subtypeHint?: (f: Follower, mine: boolean) => ReactNode;
  // Chunk 09: the email envelope per message id (sent / sending / failed, with reasons).
  emails?: Record<string, EmailState>;
};

// Every write; each resolves to the server's refusal, or undefined when it went through.
export type Act = Promise<string | undefined>;
export type ChatterActions = {
  post: (text: string, note: boolean, mentionIds: string[]) => Act;
  edit: (id: string, text: string, mentionIds: string[]) => Act;
  remove: (id: string) => Act;
  pin: (id: string, on: boolean) => Act;
  react: (id: string, emoji: string) => Act;
  bookmark: (id: string) => Act;
  markRead: (id: string) => Act;
  markUnread: (id: string) => Act;
  follow: () => Act;
  unfollow: () => Act;
  addFollowers: (userIds: string[], notify: boolean, message: string) => Act;
  removeFollower: (followerId: string) => Act;
  setSubtypes: (followerId: string, subtypeIds: number[]) => Act;
  deleteFile: (id: string) => Act;
  // Chunk 09 (Q-V6): resend a failed email; the toast's words, ok false when it failed again.
  sendAgain?: (id: string) => Promise<SendOutcome>;
  loadMore: () => void;
  retry: () => void;
  search: (s: { term: string; filter: SearchFilter } | undefined) => void;
};

// The composer's draft lives with the panel: an unsent message counts as unsaved (Q-C5's
// panel, the binding save rule).
export type Draft = { mode: "message" | "note" | null; text: string; picked: Person[] };
export const NO_DRAFT: Draft = { mode: null, text: "", picked: [] };
export const draftDirty = (d: Draft) => d.mode !== null && d.text.trim() !== "";
