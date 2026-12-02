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
export type ConvertResult = { task_id: number | string; project: string; email: "sent" | "failed" | "none"; email_to?: string | null; email_error?: string | null };
export function convertToast(r: ConvertResult): { text: string; warn: boolean } {
  const head = `Converted to a task in ${r.project}.`;
  if (r.email === "sent") return { text: `${head} Email sent to ${r.email_to}.`, warn: false };
  if (r.email === "failed") return { text: `${head} The email to ${r.email_to} wasn't sent: ${r.email_error ?? "unknown error"}.`, warn: true };
  return { text: head, warn: false };
}

// The preview's answer (convert_to_task with preview: true): the dialog's consequence line.
export type ConvertPreview = { project: string; stage?: string | null; customer?: string | null; sale_line?: string | null; email_to?: string | null; text: string };

// A to-do's old link after it became a project task, and the panel's line about it.
export const convertedNote = (project: string | null | undefined) =>
  `This to-do was converted into a task${project ? ` in ${project}` : ""}.`;
