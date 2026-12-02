import { useEffect, useRef } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventDropArg, EventInput } from "@fullcalendar/core";
import { addDays, isWeekend, isoWeek, timeText, ymd, type CalEvent } from "@/lib/calendar";
import { CardColorDot } from "@/components/ColorGrid";

const VIEW = { day: "timeGridDay", week: "timeGridWeek", month: "dayGridMonth" } as const;

// Month, week and day on FullCalendar (the engine Odoo draws with): week numbers, "+N more"
// after five, drag and drop, slot clicks. One-hour events at the deadline, title only, in the
// column's colour; no resize (Q-K6). The scale and date come from the page (the address).
// Spec: agents/chunks/08-calendar/notes/calendar-view.md, move.md; mockups/calendar.html.
export function CalendarGrid({
  scale,
  date,
  weekends,
  events,
  holidays,
  freshId,
  onDateClick,
  onEventClick,
  onDrop,
}: {
  scale: "day" | "week" | "month";
  date: Date;
  weekends: boolean;
  events: CalEvent[];
  holidays: Map<string, string>;
  freshId?: string;
  onDateClick: (at: Date, allDay: boolean, el: HTMLElement) => void;
  onEventClick: (id: string, el: HTMLElement) => void;
  onDrop: (id: string, start: Date, allDay: boolean, revert: () => void) => void;
}) {
  const ref = useRef<FullCalendar>(null);
  // The page owns the scale and the date: follow it.
  useEffect(() => {
    const api = ref.current?.getApi();
    if (!api) return;
    if (api.view.type !== VIEW[scale]) api.changeView(VIEW[scale], date);
    else api.gotoDate(date);
  }, [scale, date]);

  const input: EventInput[] = events.map((e) => ({
    id: e.id,
    title: e.title,
    start: e.start,
    end: e.end,
    backgroundColor: e.light,
    borderColor: e.strong,
    textColor: "#1f1f1f",
    classNames: [e.past ? "cal-past" : "", e.closed ? "cal-closed" : "", e.id === freshId ? "cal-fresh" : ""].filter(Boolean),
    extendedProps: { strong: e.strong, cardColor: e.cardColor },
  }));

  return (
    <div className="cal-grid h-full min-h-0">
      <FullCalendar
        ref={ref}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={VIEW[scale]}
        initialDate={date}
        headerToolbar={false}
        height="100%"
        firstDay={0}
        weekends={weekends}
        weekNumbers={scale === "month"}
        // Odoo numbers a Sunday-first row by its Monday's ISO week (Nov 29 – Dec 5 is week 49).
        weekNumberCalculation={(d: Date) => isoWeek(addDays(d, 1))}
        weekText=""
        dayMaxEvents={5}
        moreLinkText={(n) => `+${n} more`}
        displayEventTime={false}
        eventDisplay="block"
        nowIndicator={false}
        allDaySlot
        allDayText=""
        scrollTime="06:00:00"
        slotDuration="00:30:00"
        snapDuration="00:15:00"
        defaultTimedEventDuration="01:00"
        editable
        eventDurationEditable={false}
        eventStartEditable
        dayHeaderFormat={scale === "month" ? { weekday: "short" } : { weekday: "short", day: "numeric" }}
        events={input}
        eventContent={(arg) => (
          <span className="flex min-w-0 items-center gap-1 px-1 text-xs" title={`${timeText(arg.event.start!)} · ${arg.event.title}`}>
            <CardColorDot hex={arg.event.extendedProps.cardColor as string | undefined} />
            <span className="truncate">{arg.event.title}</span>
          </span>
        )}
        eventClick={(arg) => {
          arg.jsEvent.preventDefault();
          onEventClick(arg.event.id, arg.el);
        }}
        dateClick={(arg) => onDateClick(arg.date, arg.allDay, arg.dayEl)}
        eventDrop={(arg: EventDropArg) => onDrop(arg.event.id, arg.event.start!, scale === "month", arg.revert)}
        dayCellClassNames={(arg) => (isWeekend(arg.date) || holidays.has(ymd(arg.date)) ? ["cal-shade"] : [])}
        dayCellContent={(arg) => {
          const hol = holidays.get(ymd(arg.date));
          return <span title={hol} className={hol ? "underline decoration-dotted" : undefined}>{arg.dayNumberText}</span>;
        }}
        dayHeaderClassNames={(arg) => (holidays.has(ymd(arg.date)) ? ["cal-holiday"] : [])}
        dayHeaderContent={(arg) => {
          const hol = holidays.get(ymd(arg.date));
          const wd = arg.date.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
          return (
            <span title={hol}>
              {wd}
              {scale !== "month" && (
                <> <span className={arg.isToday ? "rounded-full bg-red-600 px-1.5 font-semibold text-white" : undefined}>{arg.date.getDate()}</span></>
              )}
            </span>
          );
        }}
      />
    </div>
  );
}
