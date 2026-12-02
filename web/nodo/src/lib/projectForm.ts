// Creating and editing a project (P06): the words for who can see it, the form's values and what
// one save_project sends, the date rule shared with the New project dialog, and the sentences
// of the confirms. Pure, so the gallery and the tests use them without a server.
// Spec: agents/chunks/P06-project-edit/notes/*.md; mockups/new-project.html,
// project-page-edit.html (approved).
import { idList } from "./format";
import type { CreateProjectRun, SaveProjectRun } from "../vantage.gen";

export type CreateProjectArgs = CreateProjectRun["args"];
export type SaveProjectArgs = SaveProjectRun["args"];

// Who can see a project, in nodo's words (visibility-and-team.md), with the one-line
// explanation of the chosen value. Odoo's own labels stay in its tracking messages.
export const VISIBILITY = [
  { value: "followers", label: "Team members only", hint: "Project managers and the team members below." },
  { value: "invited_users", label: "Team members and invited customers", hint: "Project managers, the team members below, and customers invited to it." },
  { value: "employees", label: "Everyone in the company", hint: "Every internal user can open it and its tasks." },
  { value: "portal", label: "Everyone in the company and invited customers", hint: "Every internal user, and customers invited to it see their shared tasks." },
] as const;
export type Visibility = (typeof VISIBILITY)[number]["value"];
export const visibilityLabel = (v: string | null | undefined) => VISIBILITY.find((x) => x.value === v)?.label ?? "—";
export const teamOnly = (v: string | null | undefined) => v === "followers" || v === "invited_users";
export const forCustomers = (v: string | null | undefined) => v === "portal" || v === "invited_users";

// The date rule of the dialog and the form (both or neither, end not before start): the
// sentence and the field it belongs to, or undefined when the dates are fine.
export function dateProblem(start: string | null | undefined, end: string | null | undefined): { field: "date_start" | "date"; text: string } | undefined {
  const s = start || null;
  const e = end || null;
  if (!!s !== !!e) return { field: s ? "date" : "date_start", text: "Pick both dates, or neither" };
  if (s && e && e.slice(0, 10) < s.slice(0, 10)) return { field: "date", text: "The end date can't be before the start date" };
  return undefined;
}

// The New project dialog's arguments (create_project): the name trimmed, the customer and the
// dates only when given.
export type NewProject = { name: string; partner_id: string | null; date_start: string; date: string };
export function createArgs(v: NewProject): CreateProjectArgs {
  const a: CreateProjectArgs = { name: v.name.trim() };
  if (v.partner_id) a.partner_id = Number(v.partner_id);
  if (v.date_start) a.date_start = v.date_start;
  if (v.date) a.date = v.date;
  return a;
}
export function newProjectProblem(v: NewProject): { field: "name" | "date_start" | "date"; text: string } | undefined {
  if (!v.name.trim()) return { field: "name", text: "Give the project a name" };
  return dateProblem(v.date_start, v.date);
}

// The line under a picked customer (new-project.md "Anti-patterns"): what picking one does.
export function customerNote(customer: string | null | undefined, visibility: string | null | undefined): string | undefined {
  if (!customer) return undefined;
  return forCustomers(visibility)
    ? `${customer} is invited to see this project's shared tasks, and the project is marked billable.`
    : "Picking a customer marks the project billable.";
}

// The editable page's values (one useRecordForm over project_records).
export type ProjectValues = {
  name: string;
  partner_id: string | null;
  user_id: string | null;
  date_start: string;
  date: string;
  tag_ids: string[];
  new_tags: { name: string; color?: number }[];
  description: string;
  label_tasks: string;
  company_id: string | null;
  privacy_visibility: string;
  member_ids: string[];
  allow_recurring_tasks: boolean;
  allow_task_dependencies: boolean;
  allow_milestones: boolean;
  allow_timesheets: boolean;
};

type Row = {
  label?: string | null;
  partner_id?: number | null;
  user_id?: number | null;
  date_start?: string | null;
  date?: string | null;
  project_tag_ids?: unknown;
  description?: string | null;
  label_tasks_local?: string | null;
  company_id?: number | null;
  privacy_visibility?: string | null;
  member_ids?: unknown;
  allow_recurring_tasks?: boolean | null;
  allow_task_dependencies?: boolean | null;
  allow_milestones?: boolean | null;
  allow_timesheets?: boolean | null;
};

export function projectValues(p: Row | undefined): ProjectValues {
  return {
    name: p?.label ?? "",
    partner_id: p?.partner_id != null ? String(p.partner_id) : null,
    user_id: p?.user_id != null ? String(p.user_id) : null,
    date_start: p?.date_start?.slice(0, 10) ?? "",
    date: p?.date?.slice(0, 10) ?? "",
    tag_ids: idList(p?.project_tag_ids),
    new_tags: [],
    description: p?.description ?? "",
    label_tasks: p?.label_tasks_local ?? "Tasks",
    company_id: p?.company_id != null ? String(p.company_id) : null,
    privacy_visibility: p?.privacy_visibility ?? "portal",
    member_ids: idList(p?.member_ids),
    allow_recurring_tasks: p?.allow_recurring_tasks === true,
    allow_task_dependencies: p?.allow_task_dependencies === true,
    allow_milestones: p?.allow_milestones === true,
    allow_timesheets: p?.allow_timesheets === true,
  };
}

const sameSet = (a: unknown, b: unknown) => {
  const x = [...((a as string[]) ?? [])].sort().join();
  const y = [...((b as string[]) ?? [])].sort().join();
  return x === y;
};
export function sameProject(field: keyof ProjectValues, a: unknown, b: unknown): boolean {
  if (field === "tag_ids" || field === "member_ids") return sameSet(a, b);
  if (field === "new_tags") return ((a as unknown[]) ?? []).length === 0 && ((b as unknown[]) ?? []).length === 0;
  if (field === "name" || field === "label_tasks") return String(a ?? "").trim() === String(b ?? "").trim();
  return (a ?? null) === (b ?? null) || (a ?? "") === (b ?? "");
}

// What one save_project sends for the changed fields `send` (ids as numbers, 0 for "none",
// "" to clear the dates; dates go together).
export function saveArgs(id: string, send: Partial<ProjectValues>, values: ProjectValues): SaveProjectArgs {
  const a: SaveProjectArgs = { id: Number(id) };
  const num = (v: string | null | undefined) => (v ? Number(v) : 0);
  if (send.name !== undefined) a.name = send.name;
  if (send.partner_id !== undefined) a.partner_id = num(send.partner_id);
  if (send.user_id !== undefined) a.user_id = num(send.user_id);
  if (send.company_id !== undefined) a.company_id = num(send.company_id);
  if (send.tag_ids !== undefined) a.tag_ids = send.tag_ids.map(Number);
  if (send.member_ids !== undefined) a.member_ids = send.member_ids.map(Number);
  if (send.new_tags?.length) {
    a.new_tags = send.new_tags;
    a.tag_ids = values.tag_ids.map(Number);
  }
  // The dates go together ("" clears both).
  if (send.date_start !== undefined || send.date !== undefined) {
    a.date_start = values.date_start || "";
    a.date = values.date || "";
  }
  if (send.description !== undefined) a.description = send.description;
  if (send.label_tasks !== undefined) a.label_tasks = send.label_tasks;
  if (send.privacy_visibility !== undefined) a.privacy_visibility = send.privacy_visibility;
  if (send.allow_recurring_tasks !== undefined) a.allow_recurring_tasks = send.allow_recurring_tasks;
  if (send.allow_task_dependencies !== undefined) a.allow_task_dependencies = send.allow_task_dependencies;
  if (send.allow_milestones !== undefined) a.allow_milestones = send.allow_milestones;
  if (send.allow_timesheets !== undefined) a.allow_timesheets = send.allow_timesheets;
  return a;
}

// ---- the confirms' sentences (archive-and-delete.md, settings.md, the approved mockup)

const tasks = (n: number) => (n === 1 ? "1 task" : `${n} tasks`);

export function archiveText(name: string, taskCount: number) {
  return {
    title: `Archive ${name}?`,
    body: taskCount ? `Its ${tasks(taskCount)} ${taskCount === 1 ? "is" : "are"} archived too. Unarchive brings them all back.` : "Unarchive brings it back.",
    confirm: "Archive",
  };
}

// Q-P6-7: unarchive brings every task back, those archived on their own before too.
export function unarchiveText(name: string, taskCount: number, archivedBefore: number) {
  const before = archivedBefore > 0 && archivedBefore < taskCount ? `, including ${archivedBefore} archived before` : "";
  return {
    title: `Unarchive ${name}?`,
    body: taskCount ? `${name} and all its tasks come back${before}.` : `${name} comes back.`,
    confirm: "Unarchive",
  };
}

export function deleteText(name: string, taskCount: number) {
  return {
    title: `Delete ${name}?`,
    body: taskCount ? `Its ${tasks(taskCount)} and all their messages are deleted too. This can't be undone.` : "Its messages are deleted too. This can't be undone.",
    confirm: "Delete",
  };
}

// What a Save asks first, in order: the feature switches that change tasks, going private on
// a shared project, a company change. Each is { title, body, confirm }.
export type SaveContext = {
  name: string;
  waiting: number;
  recurring: number;
  collaborators: string | null | undefined;
  company: string | null | undefined;
};
export function saveQuestions(send: Partial<ProjectValues>, before: ProjectValues, c: SaveContext): { title: string; body: string; confirm: string }[] {
  const out: { title: string; body: string; confirm: string }[] = [];
  if (send.allow_task_dependencies === false && before.allow_task_dependencies && c.waiting > 0) {
    out.push({ title: `Stop using task dependencies on ${c.name}?`, body: `Its ${c.waiting} waiting ${c.waiting === 1 ? "task goes" : "tasks go"} back to In Progress.`, confirm: "Switch off" });
  }
  if (send.allow_recurring_tasks === false && before.allow_recurring_tasks && c.recurring > 0) {
    out.push({ title: `Stop repeating tasks on ${c.name}?`, body: `Its ${c.recurring} repeating ${c.recurring === 1 ? "task stops" : "tasks stop"} repeating.`, confirm: "Switch off" });
  }
  if (send.privacy_visibility && forCustomers(before.privacy_visibility) && !forCustomers(send.privacy_visibility)) {
    const who = c.collaborators ? `${c.collaborators} ${c.collaborators.includes(",") ? "lose" : "loses"} access to it, and its` : "Its";
    out.push({ title: `Make ${c.name} visible to ${send.privacy_visibility === "followers" ? "its team only" : "your company only"}?`, body: `${who} shared task links stop working.`, confirm: "Save" });
  }
  if (send.company_id !== undefined && send.company_id !== before.company_id && send.company_id) {
    out.push({
      title: `Move ${c.name} to ${c.company ?? "another company"}?`,
      body: `Its tasks move with it. Assignees, team members and a manager who don't work for ${c.company ?? "that company"} are taken off.`,
      confirm: "Move",
    });
  }
  return out;
}
