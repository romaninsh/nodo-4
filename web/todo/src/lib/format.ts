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
export function deadlineLabel(iso: string) {
  const r = relativeDeadline(iso);
  const at = new Date(iso).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" });
  return { ...r, at, label: `${r.text} · ${at}` };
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
