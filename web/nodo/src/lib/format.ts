// Odoo's relative deadline (RelativeDateField: Luxon toRelativeCalendar, unit by distance).
// date_deadline is a UTC timestamp; days are counted in the browser's time zone.
const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
const startOfIsoWeek = (d: Date) => {
  const s = startOfDay(d);
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
};
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

function phrase(n: number, unit: "day" | "week" | "month" | "year"): string {
  if (n === 0) return unit === "day" ? "Today" : `This ${unit}`;
  if (n === 1) return unit === "day" ? "Tomorrow" : `Next ${unit}`;
  if (n === -1) return unit === "day" ? "Yesterday" : `Last ${unit}`;
  return n > 0 ? `In ${n} ${unit}s` : `${-n} ${unit}s ago`;
}

export function relativeDeadline(iso: string, now = new Date()) {
  const d = new Date(iso);
  const days = dayNumber(d) - dayNumber(now);
  const today = startOfDay(now);
  const target = startOfDay(d);
  let text: string;
  // Within a week (7 days included) Odoo counts days: "In 7 days", not "Next week".
  if (Math.abs(days) <= 7) text = phrase(days, "day");
  else if (target >= addMonths(today, -1) && target <= addMonths(today, 1))
    text = phrase(Math.round((dayNumber(startOfIsoWeek(d)) - dayNumber(startOfIsoWeek(now))) / 7), "week");
  else if (target >= addMonths(today, -12) && target <= addMonths(today, 12))
    text = phrase((d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth(), "month");
  else text = phrase(d.getFullYear() - now.getFullYear(), "year");
  const tone = days < 0 ? "overdue" : days === 0 ? "today" : "future";
  return { text, tone, full: d.toLocaleDateString("en-US") } as const;
}

// One deadline format for the board, the list and the form: the relative words, then the
// date and time ("In 6 days · 12/4/2026, 10:00 AM"). A deadline picked without a time is 09:00.
export const DEFAULT_DEADLINE_TIME = "09:00";
// The form's label is compact so it fits one line ("2 days ago · Nov 30, 12:44 AM", the year
// only when it isn't this year); `at` is the full date and time, for the tooltip.
export function deadlineLabel(iso: string, now = new Date()) {
  const r = relativeDeadline(iso, now);
  const at = new Date(iso).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" });
  return { ...r, at, label: `${r.text} · ${shortDateTime(iso, now)}` };
}

// "Nov 30, 12:44 AM"; "Nov 30, 2027, 9:00 AM" in another year.
export function shortDateTime(iso: string, now = new Date()) {
  const d = new Date(iso);
  const year = d.getFullYear() !== now.getFullYear() ? { year: "numeric" as const } : {};
  return d.toLocaleString("en-US", { month: "short", day: "numeric", ...year, hour: "numeric", minute: "2-digit" });
}

// A server timestamp as UTC: Odoo's datetimes come without a zone ("2026-12-02T01:13:26").
export function fromServer(iso: string): string {
  return iso.endsWith("Z") || iso.includes("+") ? iso : `${iso}Z`;
}

// A date without time ("2028-11-28"): "Nov 28", with the year when it isn't this year.
export function shortDate(ymd: string, now = new Date()) {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  const date = new Date(y!, (m ?? 1) - 1, d ?? 1);
  const year = date.getFullYear() !== now.getFullYear() ? { year: "numeric" as const } : {};
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...year });
}

export function idList(v: unknown): string[] {
  if (v == null) return [];
  const arr = typeof v === "string" ? (JSON.parse(v) as unknown) : v;
  return Array.isArray(arr) ? arr.map(String) : [];
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "")).toUpperCase();
}

export const PRIORITY_LABELS = ["Low priority", "Medium priority", "High priority", "Urgent"];
