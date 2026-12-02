// The to-do form's values, what one save sends, and how a refusal maps to a field.
// Spec: agents/chunks/02-form/notes/open-and-save.md (save_todo params, autosave Q-F1),
// assignees-and-tags.md, description.md, stage-bar.md.

import type { NewTag } from "./tags";

export type FormValues = {
  name: string;
  priority: string; // "0".."3"
  done: boolean;
  date_deadline: string | null; // ISO (UTC) or null
  user_ids: string[]; // the full set, in the order picked
  tag_ids: string[]; // existing tags
  new_tags: NewTag[]; // Create "…": created by the save (Q-F3), with the colour picked on its chip
  stage_id: string | null; // my column
  description: string; // HTML
};
export type Field = keyof FormValues;
export type Edits = Partial<FormValues>;

export const EMPTY: FormValues = {
  name: "",
  priority: "0",
  done: false,
  date_deadline: null,
  user_ids: [],
  tag_ids: [],
  new_tags: [],
  stage_id: null,
  description: "",
};

export type SaveState =
  | { kind: "saved" }
  | { kind: "pending" } // changed, waiting for the 1 s pause
  | { kind: "saving" }
  | { kind: "error"; message: string; field?: Field; badId?: string };

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function same(field: Field, a: unknown, b: unknown): boolean {
  if (field === "user_ids" || field === "tag_ids") return sameSet((a as string[]) ?? [], (b as string[]) ?? []);
  if (field === "new_tags") {
    const key = (v: unknown) => ((v as NewTag[] | undefined) ?? []).map((n) => `${n.name}\u0000${n.color ?? ""}`);
    return sameSet(key(a), key(b));
  }
  if (field === "date_deadline") return (a ? new Date(a as string).getTime() : null) === (b ? new Date(b as string).getTime() : null);
  return (a ?? "") === (b ?? "");
}

// Only the fields that differ from the stored values.
export function changed(server: FormValues, edits: Edits): Edits {
  const out: Edits = {};
  for (const k of Object.keys(edits) as Field[]) {
    if (!same(k, edits[k], server[k])) (out as Record<string, unknown>)[k] = edits[k];
  }
  return out;
}

// Are there changes Save would send? (Q-F1: the form saves only with Save.)
export function unsaved(saved: FormValues, edits: Edits): boolean {
  return Object.keys(changed(saved, edits)).length > 0;
}

// save_todo / create_todo args. Arrays go as JSON arrays (the generated binding types
// array params as string: FEEDBACK.md), ids as numbers.
export function toArgs(e: Edits): Record<string, unknown> {
  const a: Record<string, unknown> = {};
  if (e.name !== undefined) a.name = e.name;
  if (e.priority !== undefined) a.priority = e.priority;
  if (e.done !== undefined) a.done = e.done;
  if (e.date_deadline !== undefined) a.date_deadline = e.date_deadline ?? "";
  if (e.user_ids !== undefined) a.user_ids = e.user_ids.map(Number);
  if (e.tag_ids !== undefined) a.tag_ids = e.tag_ids.map(Number);
  // A plain name gets a random colour on the server; a picked one goes as { name, color }.
  if (e.new_tags !== undefined && e.new_tags.length) a.new_tags = e.new_tags.map((n) => (n.color ? { name: n.name, color: n.color } : n.name));
  if (e.stage_id !== undefined && e.stage_id !== null) a.stage_id = Number(e.stage_id);
  if (e.description !== undefined) a.description = e.description;
  return a;
}

// Which field a refusal is about, so the form can mark it (the message is the server's).
export function fieldOf(message: string, people: { id: string; name: string | null }[]): { field?: Field; badId?: string } {
  const m = message.toLowerCase();
  if (m.includes("title")) return { field: "name" };
  if (m.includes("can't be assigned") || m.includes("assignee")) {
    const who = people.find((p) => p.name && message.startsWith(p.name));
    return { field: "user_ids", badId: who?.id };
  }
  if (m.includes("column")) return { field: "stage_id" };
  if (m.includes("tag")) return { field: "tag_ids" };
  if (m.includes("priority")) return { field: "priority" };
  return {};
}

export type Revision = { revision_id: number; create_date: string; create_uid: number; create_user_name: string };

export function revisionsOf(v: unknown): Revision[] {
  if (v == null) return [];
  const arr = typeof v === "string" ? (JSON.parse(v) as unknown) : v;
  return Array.isArray(arr) ? (arr as Revision[]) : [];
}

// Odoo stores create_date as naive UTC ("2026-11-28T10:26:16.738113").
export const utc = (naive: string) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(naive) ? naive : `${naive}Z`);
