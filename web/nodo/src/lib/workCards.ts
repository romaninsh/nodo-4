// My Tasks and All Tasks (P04): pure helpers over `work_cards` rows: the filters as server
// conditions, the kind chips, and the groups of the board and the list. The server filters and
// orders (my_rank: Odoo's project order); the page only groups the rows it is sent.
// Spec: agents/chunks/P04-my-tasks/notes/my-tasks-board.md, all-tasks.md.
import { CLOSED_STATES, PRIORITY_GROUPS } from "./task";
import { deadlineGroup } from "./filters";
import { idList } from "./format";

export type WorkGroup = "stage" | "project" | "taskstage" | "assignee" | "priority" | "deadline" | "none";

export type WorkFilters = {
  tasks: boolean; // chip "Project tasks"
  todos: boolean; // chip "To-dos"
  open: boolean;
  closed: boolean;
  deadline?: "overdue" | "future";
  starred: boolean; // Priority: starred
  favourites: boolean; // Favourite projects
  // All Tasks only:
  mine: boolean;
  unassigned: boolean;
  followed: boolean; // ours
  subtasks: boolean; // Show sub-tasks
  search: string;
};

export const WORK_DEFAULT: WorkFilters = {
  tasks: true,
  todos: true,
  open: true,
  closed: false,
  starred: false,
  favourites: false,
  mine: false,
  unassigned: false,
  followed: false,
  subtasks: false,
  search: "",
};

// The chips never both off: turning the last one off keeps it on.
export function toggleChip(f: WorkFilters, chip: "tasks" | "todos"): WorkFilters {
  const other = chip === "tasks" ? "todos" : "tasks";
  if (f[chip] && !f[other]) return f;
  return { ...f, [chip]: !f[chip] };
}

type Where = [string, "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "in" | "not_in" | "like", unknown];

// The server conditions. My Tasks: my cards only (is_mine), sub-tasks always shown (Odoo's
// `my_tasks`); All Tasks: every card the rule lets me read, sub-tasks on request.
export function workWhere(page: "my" | "all", f: WorkFilters, now = new Date()): Where[] {
  const w: Where[] = [["active", "eq", true]];
  if (page === "my") w.push(["is_mine", "eq", true]);
  if (f.tasks && !f.todos) w.push(["kind", "eq", "task"]);
  else if (f.todos && !f.tasks) w.push(["kind", "eq", "todo"]);
  const closed = [...CLOSED_STATES];
  if (f.open && !f.closed) w.push(["state", "not_in", closed]);
  else if (f.closed && !f.open) w.push(["state", "in", closed]);
  if (f.deadline === "overdue") w.push(["date_deadline", "lt", now.toISOString()]);
  if (f.deadline === "future") w.push(["date_deadline", "gte", now.toISOString()]);
  if (f.starred) w.push(["priority", "in", ["1", "2", "3"]]);
  if (f.favourites) w.push(["is_favorite_project", "eq", true]);
  if (page === "all") {
    if (f.mine) w.push(["is_mine", "eq", true]);
    if (f.unassigned) w.push(["unassigned", "eq", true]);
    if (f.followed) w.push(["is_followed", "eq", true]);
    if (!f.subtasks) w.push(["display_in_project", "eq", true]);
  }
  const s = f.search.trim();
  if (s) w.push(page === "all" ? ["search_text", "like", s.toLowerCase()] : ["name", "like", s]);
  return w;
}

// The filters that differ from the page's default (for "Clear filters").
export const isPristine = (f: WorkFilters) => JSON.stringify(f) === JSON.stringify(WORK_DEFAULT);

export type CardLike = {
  id: string;
  kind: string | null;
  project_id: number | null;
  project_name: string | null;
  stage_name: string | null;
  priority: string | null;
  date_deadline: string | null;
  assignee_ids: unknown;
};

export type Group<C> = { key: string; label: string; cards: C[]; projectId?: number; todo?: boolean };

// The groups of the board and the list, from the rows in server order (each group keeps it).
// `stage` (my columns) is the page's own (it needs my columns, folds and tools).
export function groupCards<C extends CardLike>(cards: readonly C[], by: WorkGroup, nameById: Map<string, string | null>): Group<C>[] {
  if (by === "none") return [{ key: "all", label: "All", cards: [...cards] }];
  const by_ = new Map<string, Group<C>>();
  const add = (key: string, label: string, c: C, extra?: Partial<Group<C>>) => {
    const g = by_.get(key) ?? { key, label, cards: [], ...extra };
    g.cards.push(c);
    by_.set(key, g);
  };
  for (const c of cards) {
    if (by === "project") {
      if (c.kind === "todo") add("~todo", "To-do", c, { todo: true });
      else add(`p${c.project_id}`, c.project_name ?? "No project", c, { projectId: c.project_id ?? undefined });
    } else if (by === "taskstage") {
      // Grouped by the stage's name across projects ("In Progress" once, as Odoo).
      add(c.stage_name ? `s:${c.stage_name}` : "~none", c.stage_name ?? "No stage", c);
    } else if (by === "assignee") {
      const ids = idList(c.assignee_ids);
      if (!ids.length) add("~none", "Unassigned", c);
      ids.forEach((id) => add(`u${id}`, nameById.get(id) ?? "…", c));
    } else if (by === "priority") {
      const g = PRIORITY_GROUPS.find((x) => x.value === (c.priority ?? "0")) ?? PRIORITY_GROUPS[0]!;
      add(`p${g.value}`, g.label, c);
    } else if (by === "deadline") {
      const g = deadlineGroup(c.date_deadline, "month");
      add(g.key, g.label, c);
    }
  }
  const out = [...by_.values()];
  if (by === "priority") {
    const order = PRIORITY_GROUPS.map((g) => `p${g.value}`);
    return out.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  }
  // None / To-do first, then by name (deadline: by date key, none last).
  if (by === "deadline") return out.sort((a, b) => a.key.localeCompare(b.key));
  return out.sort((a, b) => {
    const fa = a.key.startsWith("~") ? 0 : 1;
    const fb = b.key.startsWith("~") ? 0 : 1;
    if (fa !== fb) return by === "assignee" || by === "taskstage" ? fb - fa : fa - fb;
    return a.label.localeCompare(b.label);
  });
}

// The last project used in My Tasks' quick add, kept per browser (quick-add-my-tasks.md).
const LAST_PROJECT = "nodo:my-tasks:last-project";
export function lastProject(): string | undefined {
  try {
    return localStorage.getItem(LAST_PROJECT) ?? undefined;
  } catch {
    return undefined;
  }
}
export function rememberProject(id: string | undefined) {
  try {
    if (id) localStorage.setItem(LAST_PROJECT, id);
  } catch {
    // private mode
  }
}

// All Tasks' "Show sub-tasks", kept per browser (Odoo keeps it too).
const SUBTASKS = "nodo:all-tasks:subtasks";
export const loadSubtasks = () => {
  try {
    return localStorage.getItem(SUBTASKS) === "1";
  } catch {
    return false;
  }
};
export const saveSubtasks = (on: boolean) => {
  try {
    localStorage.setItem(SUBTASKS, on ? "1" : "0");
  } catch {
    // private mode
  }
};
