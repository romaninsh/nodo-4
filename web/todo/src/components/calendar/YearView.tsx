import { Plus, X } from "lucide-react";
import { monthTitle, timeText, type CalEvent } from "@/lib/calendar";
import { SmallMonth } from "./SmallMonth";
import { CardColorDot } from "@/components/ColorGrid";

// The year: twelve small months, four per row (two on a phone). A day with to-dos is tinted
// in its first to-do's column colour; weekends and holidays shaded. Clicking a day opens its
// list (YearDayList). No drag here.
export function YearView({
  year,
  today,
  holidays,
  days,
  showWeekends,
  phone,
  onDay,
}: {
  year: number;
  today: Date;
  holidays: Map<string, string>;
  days: Map<string, CalEvent[]>;
  showWeekends: boolean;
  phone: boolean;
  onDay: (d: Date, el: HTMLElement) => void;
}) {
  return (
    <div className={phone ? "grid grid-cols-2 gap-4 p-3" : "grid grid-cols-4 gap-x-6 gap-y-4 p-4"}>
      {Array.from({ length: 12 }, (_, m) => {
        const month = new Date(year, m, 1);
        return (
          <SmallMonth
            key={m}
            month={month}
            today={today}
            holidays={holidays}
            showWeekends={showWeekends}
            tint={(k) => days.get(k)?.[0]?.light}
            onDay={onDay}
            heading={<h3 className="mb-1 text-xs font-semibold">{monthTitle(month)}</h3>}
          />
        );
      })}
    </div>
  );
}

// A day's to-dos: "12:00 AM  Analyst4: wizard to-do", then "+ Add" (quick create at 7:00 PM).
export function YearDayList({ day, events, holiday, onOpen, onAdd, onClose }: { day: Date; events: CalEvent[]; holiday?: string; onOpen: (e: CalEvent) => void; onAdd: () => void; onClose: () => void }) {
  return (
    <div className="w-64 text-sm">
      <div className="flex items-center border-b px-3 py-2">
        <b>{day.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</b>
        <button type="button" aria-label="Close" className="ml-auto rounded p-1 hover:bg-accent" onClick={onClose}>
          <X className="size-3.5" />
        </button>
      </div>
      {holiday && <p className="px-3 pt-2 text-xs text-muted-foreground">{holiday}</p>}
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            <button type="button" className="flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-accent" onClick={() => onOpen(e)}>
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: e.strong }} aria-hidden />
              <span className="shrink-0 text-xs text-muted-foreground">{timeText(e.start)}</span>
              <CardColorDot hex={e.cardColor} />
              <span className={e.closed ? "truncate line-through opacity-60" : "truncate"}>{e.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="flex w-full items-center gap-1 border-t px-3 py-2 text-left hover:bg-accent" onClick={onAdd}>
        <Plus className="size-3.5" /> Add
      </button>
    </div>
  );
}
