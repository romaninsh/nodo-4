import type { ReactNode } from "react";
import { isWeekend, monthTitle, monthWeeks, sameDay, ymd } from "@/lib/calendar";
import { cn } from "@/lib/utils";

const HEAD = ["S", "M", "T", "W", "T", "F", "S"];

// One small month, Sunday first: the side panel's mini calendar, the year's twelve months and
// the phone's month (dots). Today in a red circle; days of other months left empty (year) or
// grey (mini); weekends and holidays shaded, the holiday's name on hover.
export function SmallMonth({
  month,
  today,
  holidays,
  selected,
  showOther,
  showWeekends = true,
  tint,
  dots,
  heading,
  big,
  onDay,
}: {
  month: Date;
  today: Date;
  holidays: Map<string, string>;
  selected?: (d: Date) => boolean;
  showOther?: boolean; // the mini calendar shows the neighbouring months' days in grey
  showWeekends?: boolean;
  tint?: (key: string) => string | undefined; // the year: the day's first to-do's light colour
  dots?: (key: string) => string[]; // the phone month: up to three column colours
  heading?: ReactNode;
  big?: boolean;
  onDay?: (d: Date, el: HTMLElement) => void;
}) {
  const weeks = monthWeeks(month);
  const cols = showWeekends ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
  return (
    <div>
      {heading}
      <table className="w-full table-fixed border-collapse text-center" aria-label={monthTitle(month)}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} className="py-0.5 text-[10px] font-medium text-muted-foreground">
                {HEAD[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={ymd(w[0]!)}>
              {cols.map((c) => {
                const d = w[c]!;
                const key = ymd(d);
                const inMonth = d.getMonth() === month.getMonth();
                if (!inMonth && !showOther) return <td key={key} />;
                const hol = holidays.get(key);
                const bg = inMonth ? tint?.(key) : undefined;
                const isToday = sameDay(d, today);
                const sel = selected?.(d);
                const label = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
                return (
                  <td key={key} className="p-px">
                    <button
                      type="button"
                      title={hol}
                      aria-label={hol ? `${label}, ${hol}` : label}
                      aria-pressed={sel || undefined}
                      onClick={(e) => onDay?.(d, e.currentTarget)}
                      className={cn(
                        "relative flex w-full flex-col items-center justify-center rounded-sm",
                        big ? "h-11 text-sm" : "h-6 text-[11px]",
                        !inMonth && "text-muted-foreground/60",
                        (isWeekend(d) || hol) && !bg && "bg-muted",
                        hol && "underline decoration-dotted outline outline-1 outline-muted-foreground/40",
                        sel && !bg && "bg-secondary font-semibold",
                        sel && bg && "ring-2 ring-foreground",
                      )}
                      style={bg ? { background: bg } : undefined}
                    >
                      <span className={cn(isToday && "rounded-full bg-red-600 px-1 font-semibold text-white")}>{d.getDate()}</span>
                      {dots && (
                        <span className="flex h-1.5 gap-0.5">
                          {dots(key).map((c, i) => (
                            <i key={i} className="size-1.5 rounded-full" style={{ background: c }} />
                          ))}
                        </span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
