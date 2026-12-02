// Activities (chunk 04): pure helpers shared by the dialog, the chatter list, the card
// popover, the activity view and the header menu. The server's rules live in
// lib/board.rhai (activity_defaults, offered_type) and lib/odoo_mail.rhai (note_html,
// plain_note); these mirror them so the dialog shows what the server will store.
// Spec: agents/chunks/04-activities/notes/*.md.

export type ActState = "overdue" | "today" | "planned";

export type ActType = {
  id: string;
  label: string;
  summary: string | null;
  sequence: number;
  delayCount: number;
  delayUnit: "days" | "weeks" | "months";
  delayFrom: "current_date" | "previous_activity";
  icon: string | null;
  category: string | null;
  resModel: string | null;
  active: boolean;
  suggestedNextId: string | null;
  defaultUserId: string | null;
  defaultNote: string | null;
};

export type Act = {
  id: string;
  todoId: string; // the record's id (a to-do's, a task's or, P05, a project's)
  model?: string; // its Odoo model ("project.task" when absent; P05 "project.project")
  typeId: string | null;
  typeLabel: string;
  icon: string | null;
  summary: string | null;
  note: string | null; // stored HTML
  deadline: string; // YYYY-MM-DD
  userId: string | null;
  userName: string;
  createdBy: string;
  createdAt: string | null;
};

// What the schedule dialog edits.
export type ActValues = { typeId: string; summary: string; deadline: string; userId: string; noteText: string };

const pad = (n: number) => String(n).padStart(2, "0");
export const ymdOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayYmd = (now = new Date()) => ymdOf(now);

// The dates nodo-4 accepts (the server refuses others: "Pick a date between 1900 and 2100").
export const MIN_DAY = "1900-01-01";
export const MAX_DAY = "2100-12-31";
export const DATE_RANGE_MESSAGE = "Pick a date between 1900 and 2100";
export function validDay(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  return y >= 1900 && y <= 2100 && dt.getMonth() === mo - 1 && dt.getDate() === d;
}
const parse = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
const dayNo = (s: string) => {
  const d = parse(s);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};
export const daysFrom = (today: string, deadline: string) => dayNo(deadline) - dayNo(today);

// Offered on a to-do: active, for any model or project.task, not Meeting (Q-A2); by sequence, id.
export function offeredTypes(types: ActType[]): ActType[] {
  return types
    .filter((t) => t.active && (t.resModel == null || t.resModel === "project.task") && t.category !== "meeting")
    .sort((a, b) => a.sequence - b.sequence || Number(a.id) - Number(b.id));
}

function addDays(s: string, n: number) {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymdOf(d);
}
function addMonths(s: string, n: number) {
  const d = parse(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return ymdOf(d);
}

// A new activity of this type: Odoo's computes (a 0-day type is due today; previous_activity
// counts from the done activity's deadline when there is one).
export function defaultsFor(t: ActType, today: string, previousDeadline?: string | null) {
  const base = t.delayFrom === "previous_activity" && previousDeadline ? previousDeadline.slice(0, 10) : today;
  const n = t.delayCount;
  const deadline = !n ? today : t.delayUnit === "weeks" ? addDays(base, 7 * n) : t.delayUnit === "months" ? addMonths(base, n) : addDays(base, n);
  return { summary: t.summary || t.label, deadline, userId: t.defaultUserId };
}

export function stateOf(deadline: string, today: string): ActState {
  const d = daysFrom(today, deadline);
  return d < 0 ? "overdue" : d === 0 ? "today" : "planned";
}

// Odoo's words before the summary in Planned Activities.
export function dueLabel(deadline: string, today: string): string {
  const d = daysFrom(today, deadline);
  if (d === 0) return "Today:";
  if (d === 1) return "Tomorrow:";
  if (d === -1) return "Yesterday:";
  return d > 0 ? `Due in ${d} days:` : `${-d} days overdue:`;
}

// The same, short and without the colon, for the popover's second line.
export function dueShort(deadline: string, today: string): string {
  const d = daysFrom(today, deadline);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "1 day overdue";
  return d > 0 ? `Due in ${d} days` : `${-d} days overdue`;
}

// "Thu, Dec 3" and "(in 5 days)" / "(yesterday)" for the dialog's date line.
export function dateLong(s: string) {
  return parse(s).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
export function dateShort(s: string) {
  return parse(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
export function usDate(s: string) {
  return parse(s).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" });
}
export function inDays(deadline: string, today: string): string {
  const d = daysFrom(today, deadline);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d === -1) return "yesterday";
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}

export const STATE_TEXT: Record<ActState, string> = { overdue: "text-red-700", today: "text-amber-700", planned: "text-green-700" };
export const STATE_BG: Record<ActState, string> = { overdue: "bg-red-100", today: "bg-amber-100", planned: "bg-green-100" };
export const STATE_BADGE: Record<ActState, string> = { overdue: "bg-red-500 text-white", today: "bg-amber-400 text-white", planned: "bg-green-600 text-white" };
export const STATE_BAR: Record<ActState, string> = { overdue: "bg-red-400", today: "bg-amber-400", planned: "bg-green-500" };
export const SECTION_NAME: Record<ActState, string> = { overdue: "Overdue", today: "Today", planned: "Planned" };

// ---- notes (Q-A5): the plain box ⇄ Odoo's stored HTML (lib/odoo_mail.rhai) ----

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export function noteHtml(text: string): string | null {
  const s = text.replace(/\r/g, "");
  if (!s.trim()) return null;
  return s
    .split("\n")
    .map((line, i) => `${i === 0 ? '<div data-oe-version="2.0">' : "<div>"}${line === "" ? "<br>" : esc(line)}</div>`)
    .join("");
}

// The text of a note we could rebuild exactly, else null (formatting Odoo wrote: read-only).
export function plainNote(html: string | null): string | null {
  if (!html) return "";
  const head = '<div data-oe-version="2.0">';
  if (!html.startsWith(head) || !html.endsWith("</div>")) return null;
  const parts = ("<div>" + html.slice(head.length)).split("</div>");
  if (parts.pop() !== "") return null;
  const lines: string[] = [];
  for (const p of parts) {
    if (!p.startsWith("<div>")) return null;
    const inner = p.slice(5);
    if (inner === "<br>") lines.push("");
    else if (/[<>]/.test(inner)) return null;
    else lines.push(unesc(inner));
  }
  const text = lines.join("\n");
  return noteHtml(text) === html ? text : null;
}

// ---- the activity view (notes/activity-view.md) ----

export type Cell = {
  id: string;
  todoId: string;
  typeId: string;
  state: ActState;
  counts: Record<ActState, number>;
  date: string;
  summaries: string[];
  userIds: string[];
  activityIds: string[];
};

export const splitList = (s: string | null, sep = ",") => (s ? s.split(sep).map((x) => x.trim()).filter(Boolean) : []);

// Rows: to-dos with cells, the most urgent (earliest deadline) first.
export function rowOrder(cells: Cell[]): string[] {
  const first = new Map<string, string>();
  for (const c of cells) {
    const d = first.get(c.todoId);
    if (!d || c.date < d) first.set(c.todoId, c.date);
  }
  return [...first.entries()].sort((a, b) => a[1].localeCompare(b[1]) || Number(a[0]) - Number(b[0])).map(([id]) => id);
}

// Per type: counts by state over all cells (the header's bar).
export function typeCounts(cells: Cell[], typeId: string): Record<ActState, number> {
  const out = { overdue: 0, today: 0, planned: 0 };
  for (const c of cells) if (c.typeId === typeId) for (const k of ["overdue", "today", "planned"] as const) out[k] += c.counts[k];
  return out;
}

// The header menu: counts of my to-dos by the state of my most urgent activity.
export function menuCounts(states: (ActState | null)[]) {
  const n = { late: 0, today: 0, future: 0 };
  for (const s of states) {
    if (s === "overdue") n.late++;
    else if (s === "today") n.today++;
    else if (s === "planned") n.future++;
  }
  return n;
}
export const badgeText = (n: number) => (n > 99 ? "99+" : String(n));

// The list's "My activities" filter (query `act`).
export type ActFilter = "due" | "late" | "today" | "future";
export const ACT_FILTER_LABEL: Record<ActFilter, string> = {
  due: "My activities: Late or Today",
  late: "My activities: Late",
  today: "My activities: Today",
  future: "My activities: Future",
};
export function matchesActFilter(f: ActFilter, s: ActState | null | undefined): boolean {
  if (!s) return false;
  if (f === "due") return s === "overdue" || s === "today";
  if (f === "late") return s === "overdue";
  if (f === "today") return s === "today";
  return s === "planned";
}

// Alt+Shift+T, or Ctrl+Shift+T on a Mac (Odoo maps "alt" to Control there).
export function isAddTodoKey(e: { key: string; code?: string; altKey: boolean; ctrlKey: boolean; shiftKey: boolean; metaKey: boolean }, mac: boolean): boolean {
  const t = e.code === "KeyT" || e.key.toLowerCase() === "t";
  if (!t || !e.shiftKey || e.metaKey) return false;
  return mac ? e.ctrlKey && !e.altKey : e.altKey && !e.ctrlKey;
}
export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
