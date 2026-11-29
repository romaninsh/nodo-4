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

// Odoo's 12-colour tag palette (0 = no colour: a plain grey chip).
const TAG_COLORS: Record<number, string> = {
  1: "bg-red-100 text-red-800",
  2: "bg-orange-100 text-orange-800",
  3: "bg-yellow-100 text-yellow-800",
  4: "bg-sky-100 text-sky-800",
  5: "bg-purple-100 text-purple-800",
  6: "bg-amber-100 text-amber-900",
  7: "bg-teal-100 text-teal-800",
  8: "bg-blue-100 text-blue-800",
  9: "bg-pink-100 text-pink-800",
  10: "bg-green-100 text-green-800",
  11: "bg-violet-100 text-violet-800",
};
export const tagClass = (color: number | null) => TAG_COLORS[color ?? 0] ?? "bg-muted text-muted-foreground";

// The palette as solid dots (the colour popover, My tags), Odoo's own swatch colours read from
// its colour list (Red … Violet); 0 is an empty dashed circle.
const TAG_DOTS: Record<number, string> = {
  1: "bg-[#ee2d2d]",
  2: "bg-[#dc8534]",
  3: "bg-[#e8bb1d]",
  4: "bg-[#5794dd]",
  5: "bg-[#9f628f]",
  6: "bg-[#db8865]",
  7: "bg-[#41a9a2]",
  8: "bg-[#304be0]",
  9: "bg-[#ee2f8a]",
  10: "bg-[#61c36e]",
  11: "bg-[#9872e6]",
};
export const tagDot = (color: number | null) => TAG_DOTS[color ?? 0] ?? "border border-dashed border-muted-foreground bg-transparent";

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
