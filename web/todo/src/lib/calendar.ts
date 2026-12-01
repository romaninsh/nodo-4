// The calendar view (chunk 08): scales and ranges, the address, colours by column, moves and
// quick-create times. Pure functions, unit-tested in calendar.test.ts.
// Spec: agents/chunks/08-calendar/notes/calendar-view.md, move.md, quick-create.md, phone.md.
import { cardColorHex } from "./cardColors";

export type Scale = "day" | "week" | "month" | "year" | "list"; // list: the phone's day list
export const SCALES: Scale[] = ["day", "week", "month", "year", "list"];

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseYmd(s: string | null | undefined): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) || d.getFullYear() < 1900 || d.getFullYear() > 2100 ? undefined : d;
}
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const sameDay = (a: Date, b: Date) => ymd(a) === ymd(b);
// Weeks start on Sunday (Odoo's en_US week_start 7), week numbers are ISO.
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -d.getDay());

export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y.getTime()) / 86_400_000 + 1) / 7);
}

// ---------------------------------------------------------------- the address

// scale= and date= live beside the board's filter query; reload and Back keep them.
export const CAL_KEYS = ["scale", "date"];

export function readCal(q: URLSearchParams, phone: boolean, today = new Date()): { scale: Scale; date: Date } {
  const s = q.get("scale") as Scale | null;
  let scale: Scale = s && SCALES.includes(s) ? s : phone ? "list" : "month";
  // The day list is a phone screen; a desktop opens a shared link of it on the week.
  if (scale === "list" && !phone) scale = "week";
  // Day and week grids don't fit a phone: they open as the day list.
  if (phone && (scale === "day" || scale === "week")) scale = "list";
  return { scale, date: parseYmd(q.get("date")) ?? startOfDay(today) };
}

export function writeCal(q: URLSearchParams, scale: Scale, date: Date): URLSearchParams {
  const out = new URLSearchParams(q);
  out.set("scale", scale);
  out.set("date", ymd(date));
  return out;
}

// The filter query without the calendar's own keys (the board and list links).
export function withoutCal(q: URLSearchParams): URLSearchParams {
  const out = new URLSearchParams(q);
  for (const k of CAL_KEYS) out.delete(k);
  return out;
}

// ---------------------------------------------------------------- ranges and titles

// The days a scale shows, [start, end) in local time: the read's date range. Month is the
// six-week grid (Sunday before the 1st, 42 days), as FullCalendar draws it.
export function rangeFor(scale: Scale, date: Date): [Date, Date] {
  const d = startOfDay(date);
  if (scale === "day") return [d, addDays(d, 1)];
  if (scale === "week" || scale === "list") {
    const s = startOfWeek(d);
    return [s, addDays(s, 7)];
  }
  if (scale === "month") {
    const s = startOfWeek(new Date(d.getFullYear(), d.getMonth(), 1));
    return [s, addDays(s, 42)];
  }
  return [new Date(d.getFullYear(), 0, 1), new Date(d.getFullYear() + 1, 0, 1)];
}

export function step(scale: Scale, date: Date, n: number): Date {
  const d = startOfDay(date);
  if (scale === "day") return addDays(d, n);
  if (scale === "week" || scale === "list") return addDays(d, 7 * n);
  if (scale === "month") return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28));
  return new Date(d.getFullYear() + n, d.getMonth(), Math.min(d.getDate(), 28));
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map((m) => m.slice(0, 3));
export const monthTitle = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

export function title(scale: Scale, date: Date): string {
  if (scale === "day") return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  if (scale === "month" || scale === "list") return monthTitle(date);
  if (scale === "year") return String(date.getFullYear());
  const [s, e0] = rangeFor("week", date);
  const e = addDays(e0, -1);
  if (s.getFullYear() !== e.getFullYear()) return `${SHORT[s.getMonth()]} ${s.getDate()}, ${s.getFullYear()} – ${SHORT[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
  if (s.getMonth() !== e.getMonth()) return `${SHORT[s.getMonth()]} ${s.getDate()} – ${SHORT[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
  return `${SHORT[s.getMonth()]} ${s.getDate()} – ${e.getDate()}, ${e.getFullYear()}`;
}

// The weeks of a month grid (Sunday first), for the mini calendar, the year and the phone.
export function monthWeeks(month: Date): Date[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = startOfWeek(first);
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i));
    if (w > 0 && days[0]!.getMonth() !== month.getMonth()) break;
    weeks.push(days);
  }
  return weeks;
}

export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

// ---------------------------------------------------------------- colours by column

// Odoo's calendar palette (strong, light) by colour number 0..55 (calendar-view.md).
const PALETTE: [string, string][] = [
  ["#a2a2a2", "#d5d5d5"], ["#ee2d2d", "#f7a1a1"], ["#dc8534", "#efc8a4"], ["#e8bb1d", "#f5e099"], ["#5794dd", "#b3cff0"],
  ["#9f628f", "#d4b8cd"], ["#db8865", "#efc9ba"], ["#41a9a2", "#aad8d5"], ["#304be0", "#a2aef1"], ["#ee2f8a", "#f7a1ca"],
  ["#61c36e", "#b8e4be"], ["#9872e6", "#d1c0f4"], ["#aa4b6b", "#d9aebc"], ["#30C381", "#a2e4c6"], ["#97743a", "#d0c0a6"],
  ["#F7CD1F", "#fbe99a"], ["#4285F4", "#aac8fa"], ["#8E24AA", "#cc9cd9"], ["#D6145F", "#ed95b7"], ["#173e43", "#97a8aa"],
  ["#348F50", "#a4cdb0"], ["#AA3A38", "#d9a6a5"], ["#795548", "#c3b3ad"], ["#5e0231", "#b78da2"], ["#6be585", "#bcf3c8"],
  ["#999966", "#d1d1ba"], ["#e9d362", "#f5ebb8"], ["#b56969", "#debcbc"], ["#bdc3c7", "#e1e4e6"], ["#649173", "#b9cec0"],
  ["#ea00ff", "#f68cff"], ["#ff0026", "#ff8c9d"], ["#8bcc00", "#cbe88c"], ["#00bfaf", "#8ce2db"], ["#006aff", "#8cbcff"],
  ["#af00bf", "#db8ce2"], ["#bf001d", "#e28c99"], ["#bf6300", "#e2b98c"], ["#8cff00", "#cbff8c"], ["#00f2ff", "#8cf9ff"],
  ["#004ab3", "#8caedd"], ["#ff00d0", "#ff8cea"], ["#ffa600", "#ffd78c"], ["#3acc00", "#a6e88c"], ["#00b6bf", "#8cdee2"],
  ["#0048ff", "#8cadff"], ["#bf7c00", "#e2c48c"], ["#04ff00", "#8eff8c"], ["#00d0ff", "#8ceaff"], ["#0036bf", "#8ca5e2"],
  ["#ff008c", "#ff8ccb"], ["#00bf49", "#8ce2ad"], ["#0092b3", "#8ccedd"], ["#0004ff", "#8c8eff"], ["#b20062", "#dc8cb8"],
  ["#649173", "#b9cec0"],
];

// Odoo colours a to-do by my column's id: ((id - 1) % 55) + 1; no column: 0 (grey).
export function colorIndex(stageId: string | number | null | undefined): number {
  const n = Number(stageId);
  if (stageId == null || stageId === "" || !Number.isFinite(n) || n < 1) return 0;
  return ((Math.trunc(n) - 1) % 55) + 1;
}
export function stageColor(stageId: string | number | null | undefined): { strong: string; light: string } {
  const [strong, light] = PALETTE[colorIndex(stageId)]!;
  return { strong, light };
}

// ---------------------------------------------------------------- events

export type CalTodo = { id: string; name: string | null; date_deadline: string | null; state: string | null; priority: string | null; tag_ids?: unknown; color?: number | null };
export type CalEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  stageId?: string;
  strong: string;
  light: string;
  past: boolean;
  closed: boolean;
  cardColor?: string; // chunk 10 (Q-L3): the dot before the title; none for "No color"
};

const HOUR = 3_600_000;
const CLOSED = ["1_done", "1_canceled"];

// One one-hour event per to-do with a deadline; past when its hour is over.
export function eventsFrom(todos: readonly CalTodo[], stageOf: Map<string, string>, now = new Date()): CalEvent[] {
  const out: CalEvent[] = [];
  for (const t of todos) {
    if (!t.date_deadline) continue;
    const start = new Date(t.date_deadline);
    if (Number.isNaN(start.getTime())) continue;
    const end = new Date(start.getTime() + HOUR);
    const stageId = stageOf.get(t.id);
    out.push({ id: t.id, title: t.name ?? "", start, end, stageId, ...stageColor(stageId), past: end.getTime() <= now.getTime(), closed: CLOSED.includes(t.state ?? ""), cardColor: cardColorHex(t.color) });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title));
}

// The events of each day, by local date.
export function byDay(events: readonly CalEvent[]): Map<string, CalEvent[]> {
  const m = new Map<string, CalEvent[]>();
  for (const e of events) {
    const k = ymd(e.start);
    m.set(k, [...(m.get(k) ?? []), e]);
  }
  return m;
}

// ---------------------------------------------------------------- moves and creates

// A drop: in week and day the slot's start; on a whole day (month) the dropped day at the
// to-do's old local time (Odoo adds an hour on every month move: move.md).
export function newDeadline(oldIso: string, drop: Date, allDay: boolean): string {
  if (!allDay) return drop.toISOString();
  const old = new Date(oldIso);
  const d = new Date(drop.getFullYear(), drop.getMonth(), drop.getDate(), old.getHours(), old.getMinutes(), old.getSeconds());
  return d.toISOString();
}

// A to-do made on a whole day (month, year, the phone's "+ Add") is due at 7:00 PM that day,
// as in Odoo (Q-K1); on a slot (week, day) at the slot's time.
export const DAY_CREATE_HOUR = 19;
export function createDeadline(at: Date, allDay: boolean): Date {
  return allDay ? new Date(at.getFullYear(), at.getMonth(), at.getDate(), DAY_CREATE_HOUR, 0, 0) : new Date(at);
}

export const timeText = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const dayText = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
// "Tue, Dec 1 · 7:00 PM"
export const whenText = (d: Date) => `${dayText(d)} · ${timeText(d)}`;
// "Tue 1" (the phone's "+ Add on Tue 1")
export const shortDay = (d: Date) => `${d.toLocaleDateString("en-US", { weekday: "short" })} ${d.getDate()}`;

// My first column: by sequence, then id (quick create puts the to-do there, as Odoo does).
export function firstColumn<T extends { id: string; sequence: number | null }>(stages: readonly T[]): T | undefined {
  return [...stages].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0) || Number(a.id) - Number(b.id))[0];
}

// The deadline split into the form's date and time inputs (local), and back.
export function splitDeadline(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}
export function joinDeadline(date: string, time: string): string | null {
  const d = parseYmd(date);
  if (!d) return null;
  const [h, m] = (time || "09:00").split(":").map(Number);
  d.setHours(h ?? 9, m ?? 0, 0, 0);
  return d.toISOString();
}
