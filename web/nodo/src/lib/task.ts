// The first task screen and the conversion (chunk 09): pure helpers.
// Spec: agents/chunks/09-convert/notes/task-screen.md, after-conversion.md, email.md.
import { utc } from "./todoForm";

// Odoo's words for a task's state.
export const STATE_LABEL: Record<string, string> = {
  "01_in_progress": "In Progress",
  "02_changes_requested": "Changes Requested",
  "03_approved": "Approved",
  "04_waiting_normal": "Waiting",
  "1_done": "Done",
  "1_canceled": "Cancelled",
};
// Done and Cancelled: a closed to-do or task (faded on the board, hidden by the "open" filter).
export const CLOSED_STATES: readonly string[] = ["1_done", "1_canceled"];
export const isClosed = (s: string | null | undefined) => CLOSED_STATES.includes(s ?? "");

export const stateLabel = (s: string | null | undefined) => (s ? STATE_LABEL[s] ?? s : "In Progress");

export type Stage = { id: number; name: string; fold: boolean };
export function stagesOf(v: unknown): Stage[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((s): s is { id: unknown; name?: unknown; fold?: unknown } => !!s && typeof s === "object" && "id" in s)
    .map((s) => ({ id: Number(s.id), name: String(s.name ?? ""), fold: s.fold === true }));
}

// How long the task has been in its stage, from Odoo's duration_tracking ({ s, d, "<stage>":
// minutes before }): "1 min", "3 h", "2 days".
export function timeInStage(tracking: unknown, now = new Date()): string | undefined {
  if (!tracking || typeof tracking !== "object") return undefined;
  const t = tracking as Record<string, unknown>;
  if (typeof t.d !== "string" || t.s == null) return undefined;
  const before = Number(t[String(t.s)] ?? 0) || 0;
  const since = utc(t.d.replace(" ", "T"));
  const minutes = Math.max(0, before + Math.floor((now.getTime() - since.getTime()) / 60000));
  if (minutes < 60) return `${Math.max(1, minutes)} min`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / (60 * 24));
  return days === 1 ? "1 day" : `${days} days`;
}

// What convert_to_task answers, and the toast that says it (mockups/convert.html §3).
// P01 (the user's Q-B2): the email is queued as an event, never sent inside the conversion.
export type ConvertResult = { task_id: number | string; project: string; email: "sent" | "failed" | "queued" | "none"; email_to?: string | null; email_error?: string | null };
export function convertToast(r: ConvertResult): { text: string; warn: boolean } {
  const head = `Converted to a task in ${r.project}.`;
  if (r.email === "queued") return { text: `${head} ${r.email_to} will be emailed.`, warn: false };
  if (r.email === "sent") return { text: `${head} Email sent to ${r.email_to}.`, warn: false };
  if (r.email === "failed") return { text: `${head} The email to ${r.email_to} wasn't sent: ${r.email_error ?? "unknown error"}.`, warn: true };
  return { text: head, warn: false };
}

// The preview's answer (convert_to_task with preview: true): the dialog's consequence line.
export type ConvertPreview = { project: string; stage?: string | null; customer?: string | null; sale_line?: string | null; email_to?: string | null; text: string };

// A to-do's old link after it became a project task, and the panel's line about it.
export const convertedNote = (project: string | null | undefined) =>
  `This to-do was converted into a task${project ? ` in ${project}` : ""}.`;

// A task's states on a card's state button and in its menu (P01, card-actions.md), with
// Odoo's colours: grey ring In Progress, orange ! Changes Requested, green ✓ Approved, red ✕
// Cancelled, green ✔ Done, blue Waiting.
export type TaskState = "01_in_progress" | "02_changes_requested" | "03_approved" | "04_waiting_normal" | "1_done" | "1_canceled";
export const MENU_STATES: TaskState[] = ["01_in_progress", "02_changes_requested", "03_approved", "1_canceled", "1_done"];
export const STATE_STYLE: Record<string, { ring: string; mark: string; bar: string }> = {
  "01_in_progress": { ring: "border-muted-foreground/40 text-transparent", mark: "", bar: "bg-muted-foreground/30" },
  "02_changes_requested": { ring: "border-amber-500 text-amber-600", mark: "!", bar: "bg-amber-500" },
  "03_approved": { ring: "border-green-600 text-green-700", mark: "✓", bar: "bg-green-400" },
  "04_waiting_normal": { ring: "border-sky-600 text-sky-700", mark: "❚❚", bar: "bg-sky-500" },
  "1_done": { ring: "border-green-600 bg-green-600 text-white", mark: "✔", bar: "bg-green-600" },
  "1_canceled": { ring: "border-red-600 text-red-600", mark: "✕", bar: "bg-red-500" },
};
// The column's progress bar order (Odoo's project progressbar).
export const BAR_STATES: TaskState[] = ["1_done", "03_approved", "02_changes_requested", "04_waiting_normal", "1_canceled", "01_in_progress"];

// A project column's progress bar by state (P01's bar; P04 review #3: one place for the
// project board, My Tasks, All Tasks and the galleries).
export function stateSegments<C extends { state: string | null }>(cards: readonly C[]) {
  const n = new Map<string, number>();
  cards.forEach((t) => n.set(t.state ?? "01_in_progress", (n.get(t.state ?? "01_in_progress") ?? 0) + 1));
  return {
    all: BAR_STATES.map((s) => ({ key: s, label: stateLabel(s), colour: STATE_STYLE[s]!.bar, count: n.get(s) ?? 0 })),
    of: (t: C) => t.state ?? "01_in_progress",
  };
}

// The priority groups of a board grouped by priority (To-do and project boards).
export const PRIORITY_GROUPS: readonly { value: string; label: string }[] = [
  { value: "3", label: "Urgent" },
  { value: "2", label: "High" },
  { value: "1", label: "Medium" },
  { value: "0", label: "Low" },
];
