// The project task form's values (P02): the to-do form's fields (lib/todoForm.ts) plus the
// project and the customer, what one save_task / create_task sends, and the line under a
// newly picked project. Spec: agents/chunks/P02-task-form/notes/task-page.md,
// change-project.md, customer.md, new-task.md.
import { EMPTY, same as todoSame, toArgs, type FormValues } from "./todoForm";

export type TaskValues = FormValues & {
  project_id: string;
  partner_id: string | null; // "" never: null is "no customer"
};
export type TaskField = keyof TaskValues;

export const TASK_EMPTY: TaskValues = { ...EMPTY, project_id: "", partner_id: null };

export function sameTask(field: TaskField, a: unknown, b: unknown): boolean {
  if (field === "project_id" || field === "partner_id") return String(a ?? "") === String(b ?? "");
  return todoSame(field as keyof FormValues, a, b);
}

// save_task / create_task args: the to-do form's, the project as a number, the customer as a
// number (0 clears it).
export function taskArgs(e: Partial<TaskValues>): Record<string, unknown> {
  const a = toArgs(e);
  delete a.done;
  delete a.stage_id;
  if (e.project_id !== undefined && e.project_id !== "") a.project_id = Number(e.project_id);
  if (e.partner_id !== undefined) a.partner_id = e.partner_id ? Number(e.partner_id) : 0;
  return a;
}

// What a project change will do, said before Save (change-project.md "Screen"): "Moves to
// Research & Development · stage stays New · customer removed (not billable)".
export function moveLine(p: {
  project: string;
  stageKept: boolean;
  stageNow: string | undefined;
  firstStage: string | undefined;
  stateResets: boolean;
  billable: boolean;
  hadCustomer: boolean;
  projectCustomer: string | null | undefined;
  locked?: boolean;
}): string {
  const bits = [`Moves to ${p.project}`];
  if (p.stageKept) bits.push(`stage stays ${p.stageNow ?? "the same"}`);
  else if (p.firstStage) bits.push(`stage becomes ${p.firstStage}`);
  if (!p.stageKept && p.stateResets) bits.push("state back to In Progress");
  if (!p.billable && p.hadCustomer) bits.push("customer removed (not billable)");
  else if (p.billable && !p.hadCustomer && p.projectCustomer) bits.push(`customer ${p.projectCustomer}`);
  return bits.join(" · ");
}

// A task's time in hours, as Odoo shows allocated time: "5h", "3h 30m".
export function hoursText(h: number | null | undefined): string {
  const v = Number(h ?? 0);
  const whole = Math.floor(Math.abs(v));
  const min = Math.round((Math.abs(v) - whole) * 60);
  const s = min ? `${whole}h ${min}m` : `${whole}h`;
  return v < 0 ? `-${s}` : s;
}

// The rows of the Sub-tasks and Blocked by tabs (JSON columns of the task).
export type TaskLine = { id: number; name: string; state: string; stage?: string | null; deadline?: string | null; users?: string | null; project?: string | null };
export function linesOf(v: unknown): TaskLine[] {
  if (v == null) return [];
  const arr = typeof v === "string" ? (JSON.parse(v) as unknown) : v;
  return Array.isArray(arr) ? (arr as TaskLine[]) : [];
}

// The server refuses with the same words (lib/task/move.rhai time_lock): keep the two alike.
export const TIME_LOCK = "Time is logged on this task; changing its project or customer comes with Timesheets";
