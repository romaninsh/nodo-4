// The Project area (P01): pure helpers for the projects overview, a project's board and its
// cards. Spec: agents/chunks/P01-boards/notes/*.md; mockups/*.approved.png.
import { CLOSED_STATES } from "./task";

// The overview's status pill: the last update's status, with its word (never colour alone).
export const STATUS: Record<string, { label: string; className: string }> = {
  on_track: { label: "On Track", className: "bg-green-100 text-green-800" },
  at_risk: { label: "At Risk", className: "bg-amber-100 text-amber-800" },
  off_track: { label: "Off Track", className: "bg-red-100 text-red-800" },
  on_hold: { label: "On Hold", className: "bg-sky-100 text-sky-800" },
  done: { label: "Done", className: "bg-purple-100 text-purple-800" },
  to_define: { label: "No status", className: "bg-muted text-muted-foreground" },
};
export const statusOf = (s: string | null | undefined) => STATUS[s ?? "to_define"] ?? STATUS.to_define!;

// "Sep 26 → Dec 11" and "ends in 9 days" / "ended 9 days ago" (red when open tasks remain).
const short = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export function projectDates(start: string | null | undefined, end: string | null | undefined, open: number, now = new Date()) {
  if (!start && !end) return { range: "no dates", hint: undefined, late: false };
  const range = `${start ? short(start) : "…"} → ${end ? short(end) : "…"}`;
  if (!end) return { range, hint: undefined, late: false };
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((new Date(`${end.slice(0, 10)}T00:00:00`).getTime() - today) / 86_400_000);
  if (days >= 0) return { range, hint: days === 0 ? "ends today" : `ends in ${days} day${days === 1 ? "" : "s"}`, late: false };
  const ago = -days;
  return { range, hint: `ended ${ago} day${ago === 1 ? "" : "s"} ago${open ? `, ${open} open` : ""}`, late: open > 0 };
}

// Hours as Odoo writes them on a card: "-35h", "24h", "184h 30m".
export function hours(h: number | null | undefined): string {
  const v = Number(h ?? 0);
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  const whole = Math.floor(a);
  const m = Math.round((a - whole) * 60);
  return `${sign}${whole}h${m ? ` ${m}m` : ""}`;
}

// The toast after a move or a save that queued a customer email (the user's Q-B6).
export function eventsToast(events: readonly string[] | undefined, stage: string, customer: string | null | undefined, verb = "Moved to"): string | undefined {
  if (!events?.length) return undefined;
  const who = customer || "The customer";
  const bits: string[] = [];
  if (events.includes("rating_request")) bits.push(`${who} will be asked for a rating`);
  if (events.includes("stage_template")) bits.push(`${who} will be emailed that the request was received`);
  if (!bits.length) return undefined;
  return `${verb} ${stage}. ${bits.join("; ")}.`;
}

// After closing a repeating task (the user's Q-R2): "Done. The next one is due Dec 24."
export function nextOccurrenceText(state: string, deadline: string | null | undefined, firstColumn: string | undefined): string {
  if (deadline) return `${state}. The next one is due ${new Date(deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`;
  return `${state}. The next one is in ${firstColumn ?? "the first column"}.`;
}

// The board's filter chips (project-board.md "Toolbar"): server conditions only.
export type ProjectFilters = { open: boolean; closed: boolean; mine: boolean; unassigned: boolean; starred: boolean; late: boolean; title: string };
export const PROJECT_DEFAULT: ProjectFilters = { open: true, closed: false, mine: false, unassigned: false, starred: false, late: false, title: "" };
type Where = [string, "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "in" | "not_in" | "like", unknown];
export function projectWhere(projectId: string, f: ProjectFilters, now = new Date()): Where[] {
  const w: Where[] = [
    ["project_id", "eq", Number(projectId)],
    ["active", "eq", true],
    ["display_in_project", "eq", true],
  ];
  const closed = [...CLOSED_STATES];
  if (f.open && !f.closed) w.push(["state", "not_in", closed]);
  else if (f.closed && !f.open) w.push(["state", "in", closed]);
  if (f.mine) w.push(["is_mine", "eq", true]);
  if (f.unassigned) w.push(["unassigned", "eq", true]);
  if (f.starred) w.push(["priority", "in", ["1", "2", "3"]]);
  if (f.late) w.push(["date_deadline", "lt", now.toISOString()]);
  if (f.title.trim()) w.push(["name", "like", f.title.trim()]);
  return w;
}
