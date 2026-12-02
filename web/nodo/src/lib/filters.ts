// Search, filters and group-by, kept in the URL query so a reload keeps them.
// Spec: agents/chunks/01-board/notes/search-filters-groupby.md (Q7 Archived, Q8 Closed On).
// The server filters (where tuples); the page only groups the rows it is sent.

import type { ActFilter } from "./activities";
import { CLOSED_STATES } from "./task";

export type PeriodKind = "day" | "week" | "month" | "quarter" | "year";
export type Period = { kind: PeriodKind; start: string }; // start: local date YYYY-MM-DD
export type GroupBy = "stage" | "priority" | "deadline" | "tags";
export type Interval = "year" | "quarter" | "month" | "week" | "day";

export type Filters = {
  open: boolean;
  closed: boolean;
  archived: boolean;
  closedOn?: Period;
  deadline?: Period;
  title: string[];
  tags: string[];
  group: GroupBy;
  interval: Interval;
  act?: ActFilter; // chunk 04: "My activities" (late / today / future, or late or today)
};

export const DEFAULT: Filters = { open: true, closed: false, archived: false, title: [], tags: [], group: "stage", interval: "month" };

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};

function periodRange(p: Period): [Date, Date] {
  const s = parseYmd(p.start);
  const e = new Date(s);
  if (p.kind === "day") e.setDate(e.getDate() + 1);
  if (p.kind === "week") e.setDate(e.getDate() + 7);
  if (p.kind === "month") e.setMonth(e.getMonth() + 1);
  if (p.kind === "quarter") e.setMonth(e.getMonth() + 3);
  if (p.kind === "year") e.setFullYear(e.getFullYear() + 1);
  return [s, e];
}

export function stepPeriod(p: Period, n: number): Period {
  const s = parseYmd(p.start);
  if (p.kind === "day") s.setDate(s.getDate() + n);
  if (p.kind === "week") s.setDate(s.getDate() + 7 * n);
  if (p.kind === "month") s.setMonth(s.getMonth() + n);
  if (p.kind === "quarter") s.setMonth(s.getMonth() + 3 * n);
  if (p.kind === "year") s.setFullYear(s.getFullYear() + n);
  return { kind: p.kind, start: ymd(s) };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function periodLabel(p: Period): string {
  const s = parseYmd(p.start);
  const today = new Date();
  if (p.kind === "day") return ymd(s) === ymd(today) ? "Today" : s.toLocaleDateString("en-US");
  if (p.kind === "week") return ymd(s) === ymd(startOf("week", today)) ? "This Week" : `Week of ${s.toLocaleDateString("en-US")}`;
  if (p.kind === "month") return `${MONTHS[s.getMonth()]}${s.getFullYear() === today.getFullYear() ? "" : ` ${s.getFullYear()}`}`;
  if (p.kind === "quarter") return `Q${Math.floor(s.getMonth() / 3) + 1} ${s.getFullYear()}`;
  return String(s.getFullYear());
}

export function startOf(kind: PeriodKind, d = new Date()): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (kind === "week") s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  if (kind === "month") s.setDate(1);
  if (kind === "quarter") s.setMonth(Math.floor(s.getMonth() / 3) * 3, 1);
  if (kind === "year") s.setMonth(0, 1);
  return s;
}

// The period list Odoo offers: Today, This Week, This Month, This Quarter, This Year, then
// three months by name and three years, the current ones first ("November", "2026").
export function periodChoices(): { label: string; period: Period }[] {
  const now = new Date();
  const out: { label: string; period: Period }[] = [
    { label: "Today", period: { kind: "day", start: ymd(now) } },
    { label: "This Week", period: { kind: "week", start: ymd(startOf("week")) } },
    { label: "This Month", period: { kind: "month", start: ymd(startOf("month")) } },
    { label: "This Quarter", period: { kind: "quarter", start: ymd(startOf("quarter")) } },
    { label: "This Year", period: { kind: "year", start: ymd(startOf("year")) } },
  ];
  for (let i = 0; i < 3; i++) {
    const p = stepPeriod({ kind: "month", start: ymd(startOf("month")) }, -i);
    out.push({ label: periodLabel(p), period: p });
  }
  for (let i = 0; i < 3; i++) {
    const p = stepPeriod({ kind: "year", start: ymd(startOf("year")) }, -i);
    out.push({ label: periodLabel(p), period: p });
  }
  return out;
}

type Op = "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "in" | "not_in" | "like";
type Where = [string, Op, unknown];

// The server conditions for these filters. Open and Closed are one group (both on = all);
// Archived (ours, Q7) shows archived to-dos only, open or closed; a period ANDs.
export function toWhere(f: Filters): Where[] {
  const w: Where[] = [];
  const open = f.open && !f.closedOn && !f.archived;
  const closed = (f.closed || !!f.closedOn) && !f.archived;
  w.push(["active", "eq", !f.archived]);
  if (f.closedOn) w.push(["state", "in", CLOSED_STATES]);
  else if (open && !closed) w.push(["state", "not_in", CLOSED_STATES]);
  else if (closed && !open) w.push(["state", "in", CLOSED_STATES]);
  if (f.closedOn) {
    const [s, e] = periodRange(f.closedOn);
    w.push(["date_last_stage_update", "gte", s.toISOString()], ["date_last_stage_update", "lt", e.toISOString()]);
  }
  if (f.deadline) {
    const [s, e] = periodRange(f.deadline);
    w.push(["date_deadline", "gte", s.toISOString()], ["date_deadline", "lt", e.toISOString()]);
  }
  // Odoo ORs several terms of one facet; the API ANDs conditions, so one term per facet.
  if (f.title[0]) w.push(["name", "like", f.title[0]]);
  if (f.tags[0]) w.push(["tag_names", "like", f.tags[0]]);
  return w;
}

const enc = (p?: Period) => (p ? `${p.kind}:${p.start}` : undefined);
const dec = (s: string | null): Period | undefined => {
  if (!s) return undefined;
  const [kind, start] = s.split(":");
  return kind && start ? { kind: kind as PeriodKind, start } : undefined;
};

export function fromQuery(q: URLSearchParams): Filters {
  if (![...q.keys()].length) return DEFAULT;
  return {
    open: q.get("open") === "1",
    closed: q.get("closed") === "1",
    archived: q.get("archived") === "1",
    closedOn: dec(q.get("closed_on")),
    deadline: dec(q.get("deadline")),
    title: q.getAll("title"),
    tags: q.getAll("tag"),
    group: (q.get("group") as GroupBy) ?? "stage",
    interval: (q.get("interval") as Interval) ?? "month",
    act: (["due", "late", "today", "future"] as const).find((a) => a === q.get("act")),
  };
}

export function toQuery(f: Filters): URLSearchParams {
  const q = new URLSearchParams();
  q.set("open", f.open ? "1" : "0");
  if (f.closed) q.set("closed", "1");
  if (f.archived) q.set("archived", "1");
  if (f.closedOn) q.set("closed_on", enc(f.closedOn)!);
  if (f.deadline) q.set("deadline", enc(f.deadline)!);
  f.title.forEach((t) => q.append("title", t));
  f.tags.forEach((t) => q.append("tag", t));
  if (f.group !== "stage") q.set("group", f.group);
  if (f.group === "deadline" && f.interval !== "month") q.set("interval", f.interval);
  if (f.act) q.set("act", f.act);
  return q;
}

// The deadline group a to-do falls in, for "Group by Deadline" with an interval.
export function deadlineGroup(iso: string | null, interval: Interval): { key: string; label: string } {
  if (!iso) return { key: "~none", label: "None" };
  const d = new Date(iso);
  if (interval === "year") return { key: `${d.getFullYear()}`, label: `${d.getFullYear()}` };
  if (interval === "quarter") {
    const q = Math.floor(d.getMonth() / 3) + 1;
    return { key: `${d.getFullYear()}-q${q}`, label: `Q${q} ${d.getFullYear()}` };
  }
  if (interval === "month") return { key: ymd(startOf("month", d)), label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` };
  if (interval === "week") {
    const s = startOf("week", d);
    return { key: ymd(s), label: `W${isoWeek(d)} ${s.getFullYear()}` };
  }
  return { key: ymd(d), label: d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) };
}

function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86_400_000 + 1) / 7);
}
