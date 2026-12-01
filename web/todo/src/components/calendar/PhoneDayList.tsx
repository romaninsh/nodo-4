import { useRef } from "react";
import { ChevronLeft, ChevronRight, Plus, Star } from "lucide-react";
import { addDays, isWeekend, sameDay, shortDay, startOfWeek, timeText, ymd, type CalEvent } from "@/lib/calendar";
import { tagClass } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CardColorDot } from "@/components/ColorGrid";

const HEAD = ["S", "M", "T", "W", "T", "F", "S"];

export type DayRow = CalEvent & { column: string; tags: { id: string; label: string; color: number | null }[]; priority: number };

// The phone's calendar (Q-K2): this week's strip with coloured dots, the chosen day's to-dos as
// big rows, "+ Add on Tue 1". Swipe the strip (or ‹ ›) for another week.
// Spec: agents/chunks/08-calendar/notes/phone.md; mockups/phone.html.
export function PhoneDayList({
  date,
  today,
  now,
  days,
  rows,
  holidays,
  loading,
  onPick,
  onWeek,
  onOpen,
  onDone,
  onAdd,
}: {
  date: Date;
  today: Date;
  now: Date;
  days: Map<string, { strong: string }[]>; // the week's to-dos per day, for the dots
  rows: DayRow[]; // the chosen day's
  holidays: Map<string, string>;
  loading?: boolean;
  onPick: (d: Date) => void;
  onWeek: (n: number) => void;
  onOpen: (row: DayRow, el: HTMLElement) => void;
  onDone: (row: DayRow) => void;
  onAdd: (d: Date) => void;
}) {
  const start = startOfWeek(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const holiday = holidays.get(ymd(date));
  const touch = useRef<number | undefined>(undefined);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div
        className="flex items-center gap-0.5 border-b px-1 py-2"
        onTouchStart={(e) => (touch.current = e.touches[0]?.clientX)}
        onTouchEnd={(e) => {
          const x0 = touch.current;
          const x1 = e.changedTouches[0]?.clientX;
          touch.current = undefined;
          if (x0 !== undefined && x1 !== undefined && Math.abs(x1 - x0) > 50) onWeek(x1 < x0 ? 1 : -1);
        }}
      >
        <button type="button" aria-label="Previous week" className="flex size-11 items-center justify-center" onClick={() => onWeek(-1)}>
          <ChevronLeft className="size-4" />
        </button>
        {week.map((d) => {
          const k = ymd(d);
          const sel = sameDay(d, date);
          const hol = holidays.get(k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={sel}
              aria-label={`${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${hol ? `, ${hol}` : ""}`}
              title={hol}
              onClick={() => onPick(d)}
              className={cn(
                "flex min-h-14 flex-1 flex-col items-center gap-0.5 rounded-md py-1",
                (isWeekend(d) || hol) && !sel && "bg-muted",
                hol && "outline outline-1 outline-muted-foreground/50",
                sel && "bg-primary text-primary-foreground",
              )}
            >
              <span className="text-[10px]">{HEAD[d.getDay()]}</span>
              <span className={cn("text-sm font-semibold", sameDay(d, today) && "rounded-full bg-red-600 px-1.5 text-white")}>{d.getDate()}</span>
              <span className="flex h-1.5 gap-0.5">
                {(days.get(k) ?? []).slice(0, 3).map((e, i) => (
                  <i key={i} className="size-1.5 rounded-full" style={{ background: e.strong }} />
                ))}
              </span>
            </button>
          );
        })}
        <button type="button" aria-label="Next week" className="flex size-11 items-center justify-center" onClick={() => onWeek(1)}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <h3 className="px-4 pt-3 pb-1 text-sm font-semibold">
        {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        {holiday && <span className="font-normal text-muted-foreground"> · {holiday}</span>}
      </h3>
      {loading ? (
        <div aria-label="Loading" className="space-y-2 px-4 py-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : (
        <>
          {rows.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">Nothing due on {shortDay(date)}.</p>}
          <ul>
            {rows.map((r) => {
              const late = !r.closed && r.start.getTime() < now.getTime();
              return (
                <li key={r.id} className="flex min-h-14 items-center gap-3 border-b pr-3">
                  <span className="w-1.5 self-stretch" style={{ background: r.strong }} aria-hidden />
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={r.closed}
                    aria-label={r.closed ? `Reopen ${r.title}` : `Mark ${r.title} as done`}
                    className={cn("flex size-11 shrink-0 items-center justify-center")}
                    onClick={() => onDone(r)}
                  >
                    <span className={cn("flex size-6 items-center justify-center rounded-full border-2 border-foreground/60", r.closed && "border-green-700 bg-green-600 text-white")}>{r.closed && "✓"}</span>
                  </button>
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left" onClick={(e) => onOpen(r, e.currentTarget)}>
                    <span className={cn("w-16 shrink-0 text-xs", late ? "font-semibold text-red-600" : "text-muted-foreground")}>{timeText(r.start)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <CardColorDot hex={r.cardColor} />
                        <span className={cn("block truncate font-medium", r.closed && "line-through opacity-60")}>{r.title}</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                        {r.column}
                        {r.tags.map((t) => (
                          <span key={t.id} className={cn("rounded-full px-1.5", tagClass(t.color))}>
                            {t.label}
                          </span>
                        ))}
                      </span>
                    </span>
                    {r.priority > 0 && (
                      <span className="flex shrink-0" aria-label={`${r.priority} stars`}>
                        {Array.from({ length: r.priority }, (_, i) => (
                          <Star key={i} className="size-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <button type="button" className="flex min-h-14 items-center gap-2 px-4 text-left font-medium text-primary" onClick={() => onAdd(date)}>
        <Plus className="size-4" /> Add on {shortDay(date)}
      </button>
    </div>
  );
}
