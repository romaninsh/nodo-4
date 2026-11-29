import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { rangeFor, type Scale } from "@/lib/calendar";
import { SmallMonth } from "./SmallMonth";

const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The side panel's mini calendar: its own month pager, today red, the shown day or week
// marked; clicking a day goes there in the current scale. Holidays named on hover.
export function MiniMonth({ date, scale, today, holidays, onPick }: { date: Date; scale: Scale; today: Date; holidays: Map<string, string>; onPick: (d: Date) => void }) {
  const [month, setMonth] = useState(() => new Date(date.getFullYear(), date.getMonth(), 1));
  // Follow the calendar when it pages to another month.
  useEffect(() => setMonth(new Date(date.getFullYear(), date.getMonth(), 1)), [date]);
  const [s, e] = rangeFor(scale === "month" || scale === "year" ? "day" : scale, date);
  const marked = scale === "day" || scale === "week" ? (d: Date) => d >= s && d < e : undefined;
  return (
    <SmallMonth
      month={month}
      today={today}
      holidays={holidays}
      showOther
      selected={marked}
      onDay={(d) => onPick(d)}
      heading={
        <div className="mb-1 flex items-center justify-between">
          <span className="flex">
            <button type="button" aria-label="Previous month" className="rounded p-1 hover:bg-accent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <ChevronLeft className="size-3.5" />
            </button>
            <button type="button" aria-label="Next month" className="rounded p-1 hover:bg-accent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <ChevronRight className="size-3.5" />
            </button>
          </span>
          <b className="text-xs">
            {SHORT[month.getMonth()]} {month.getFullYear()}
          </b>
        </div>
      }
    />
  );
}
