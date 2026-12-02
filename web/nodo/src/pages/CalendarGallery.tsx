import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";
import { CalendarToolbar } from "@/components/calendar/CalendarToolbar";
import { MiniMonth } from "@/components/calendar/MiniMonth";
import { PhoneDayList, type DayRow } from "@/components/calendar/PhoneDayList";
import { QuickCreateDialog } from "@/components/calendar/QuickCreateDialog";
import { QuickEditForm, type QuickValues } from "@/components/calendar/QuickEditForm";
import { SmallMonth } from "@/components/calendar/SmallMonth";
import { YearDayList, YearView } from "@/components/calendar/YearView";
import { byDay, eventsFrom, stageColor, type CalTodo, type Scale } from "@/lib/calendar";

// The calendar (chunk 08) on sample data, every state of the approved mockups
// (agents/chunks/08-calendar/mockups/calendar.html, quick-create.html, phone.html).
const at = (m: number, d: number, h: number, min = 0) => new Date(2026, m - 1, d, h, min).toISOString();
const TODAY = new Date(2026, 10, 29);
const NOW = new Date(2026, 10, 29, 3, 20);
const SAMPLE: CalTodo[] = [
  { id: "76", name: "Attend a Local Event", date_deadline: at(11, 16, 10), state: "01_in_progress", priority: "0" },
  { id: "206", name: "nodo-4: Add a To-Do check", date_deadline: at(11, 28, 0), state: "01_in_progress", priority: "0" },
  { id: "71", name: "Review and reply to emails", date_deadline: at(11, 28, 2, 44), state: "01_in_progress", priority: "0" },
  { id: "72", name: "Attend a project status meeting", date_deadline: at(11, 28, 5, 44), state: "01_in_progress", priority: "1" },
  { id: "205", name: "Analyst4: wizard to-do", date_deadline: at(12, 2, 0), state: "01_in_progress", priority: "2" },
  { id: "140", name: "Order printer toner (2 boxes) and a very long title that does not fit", date_deadline: at(12, 4, 10), state: "01_in_progress", priority: "2" },
  { id: "142", name: "Analyst: list add line renamed", date_deadline: at(12, 5, 9), state: "01_in_progress", priority: "0" },
  { id: "78", name: "Research Investment Options", date_deadline: at(12, 2, 23), state: "01_in_progress", priority: "0" },
  // A busy day: seven on Dec 10 ("+2 more"), one done.
  ...Array.from({ length: 7 }, (_, i) => ({ id: `b${i}`, name: `Busy day to-do ${i + 1}`, date_deadline: at(12, 10, 8 + i), state: i === 4 ? "1_done" : "01_in_progress", priority: "0" })),
];
const STAGE_OF = new Map<string, string>([["76", "11"], ["206", "5"], ["71", "6"], ["72", "6"], ["205", "5"], ["140", "5"], ["142", "6"], ["78", "9"], ...Array.from({ length: 7 }, (_, i) => [`b${i}`, String(5 + (i % 3))] as [string, string])]);
const EVENTS = eventsFrom(SAMPLE, STAGE_OF, NOW);
const DAYS = byDay(EVENTS);
const HOLIDAYS = new Map([["2026-02-13", "Public Time Off"], ["2026-12-25", "Christmas Day"]]);
const STAGES = [{ id: "5", name: "Inbox" }, { id: "6", name: "Today" }, { id: "7", name: "This Week" }, { id: "9", name: "Later" }, { id: "11", name: "Cancelled" }];
const TAGS = [
  { id: "1", label: "Office", color: 4 },
  { id: "2", label: "Finance", color: 8 },
  { id: "3", label: "Home", color: 2 },
];
const PEOPLE = [{ id: "5", login: "demo", name: "Marc Demo" }];
const noop = () => {};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-10">
      <h3 className="mb-3 font-semibold">{title}</h3>
      <div className="flex flex-wrap items-start gap-4">{children}</div>
    </section>
  );
}

function EditDemo({ phone, error, saving, back }: { phone?: boolean; error?: { message: string; field?: "name" }; saving?: boolean; back?: boolean }) {
  const [v, setV] = useState<QuickValues>({
    name: error ? "" : "Order printer toner (2 boxes)",
    done: false,
    date_deadline: at(12, 4, 10),
    priority: "2",
    tag_ids: ["1", "2"],
    new_tags: [],
    stage_id: "5",
  });
  return (
    <div className={phone ? "w-[390px] rounded-t-lg border bg-card shadow" : "w-[360px] rounded-md border bg-card shadow"}>
      <QuickEditForm
        values={v}
        color={stageColor(v.stage_id)}
        stages={STAGES}
        tags={TAGS}
        phone={!!phone}
        saving={saving}
        error={error}
        back={back ? { label: "Dec 2", onBack: noop } : undefined}
        onChange={(p) => setV((x) => ({ ...x, ...p }))}
        onOk={noop}
        onCancel={noop}
        onMore={noop}
        onDelete={noop}
      />
    </div>
  );
}

type Create = "plain" | "keywords" | "empty" | "refused" | "busy" | "asking" | "phone" | undefined;

export function CalendarGallery() {
  const [scale, setScale] = useState<Scale>("month");
  const [date, setDate] = useState(TODAY);
  const [weekends, setWeekends] = useState(true);
  const [create, setCreate] = useState<Create>();
  const [listDay, setListDay] = useState(new Date(2026, 11, 2));
  const grid = scale === "day" || scale === "week" || scale === "month";
  const btn = (k: Exclude<Create, undefined>, label: string) => (
    <Button variant="outline" onClick={() => setCreate(k)}>
      {label}
    </Button>
  );
  const when = new Date(2026, 11, 1, 19);
  return (
    <div className="p-6" id="calendar">
      <h2 className="mb-1 text-xl font-semibold">Calendar (chunk 08)</h2>
      <p className="mb-6 text-sm text-muted-foreground">Month, week, day, year; edit in place; quick create; the phone's day list. Sample data, today Sun 29 Nov 2026.</p>

      <Section title="1-4. Month / Week / Day (FullCalendar), toolbar and mini calendar">
        <div className="w-full rounded border">
          <CalendarToolbar
            scale={scale}
            date={date}
            phone={false}
            weekends={weekends}
            panel
            onScale={setScale}
            onStep={(n) => setDate((d) => new Date(d.getFullYear(), d.getMonth() + (scale === "month" ? n : 0), d.getDate() + (scale === "week" ? 7 * n : scale === "day" ? n : 0)))}
            onToday={() => setDate(TODAY)}
            onWeekends={setWeekends}
            onPanel={noop}
          />
          <div className="flex h-[640px]">
            <div className="min-w-0 flex-1 p-2">
              {grid ? (
                <CalendarGrid scale={scale} date={date} weekends={weekends} events={EVENTS} holidays={HOLIDAYS} freshId="205" onDateClick={() => setCreate("plain")} onEventClick={noop} onDrop={(_i, _a, _d, revert) => revert()} />
              ) : (
                <YearView year={2026} today={TODAY} holidays={HOLIDAYS} days={DAYS} showWeekends={weekends} phone={false} onDay={noop} />
              )}
            </div>
            <aside className="w-60 border-l p-3">
              <MiniMonth date={date} scale={scale} today={TODAY} holidays={HOLIDAYS} onPick={setDate} />
            </aside>
          </div>
        </div>
        <CalendarToolbar scale="month" date={TODAY} phone={false} weekends panel={false} loading onScale={noop} onStep={noop} onToday={noop} onWeekends={noop} onPanel={noop} />
      </Section>

      <Section title="1, 1b. Edit in place: the form, a refusal, saving, from the year's list">
        <EditDemo />
        <EditDemo error={{ message: "Give the to-do a title", field: "name" }} />
        <EditDemo saving />
        <EditDemo back />
      </Section>

      <Section title="5. Year: tints, holidays, the day list">
        <div className="w-[900px] rounded border">
          <YearView year={2026} today={TODAY} holidays={HOLIDAYS} days={DAYS} showWeekends phone={false} onDay={noop} />
        </div>
        <div className="rounded-md border bg-card shadow">
          <YearDayList day={new Date(2026, 11, 2)} events={DAYS.get("2026-12-02") ?? []} onOpen={noop} onAdd={noop} onClose={noop} />
        </div>
        <div className="rounded-md border bg-card shadow">
          <YearDayList day={new Date(2026, 11, 25)} events={[]} holiday="Christmas Day" onOpen={noop} onAdd={noop} onClose={noop} />
        </div>
      </Section>

      <Section title="Quick create (quick-create.html)">
        {btn("plain", "Month day: Tue 1 · 7:00 PM")}
        {btn("keywords", "Keywords: preview line")}
        {btn("empty", "Empty title")}
        {btn("refused", "Refused by the server")}
        {btn("busy", "Adding…")}
        {btn("asking", "Add this to-do?")}
        {btn("phone", "Phone sheet")}
      </Section>

      <Section title="Phone (phone.html): day list, an empty holiday, month with dots, the edit sheet">
        <div className="h-[700px] w-[390px] overflow-hidden rounded border">
          <CalendarToolbar scale="list" date={listDay} phone weekends panel={false} onScale={noop} onStep={noop} onToday={noop} onWeekends={noop} onPanel={noop} />
          <PhoneDayList
            date={listDay}
            today={TODAY}
            now={NOW}
            days={DAYS}
            rows={(DAYS.get(`${listDay.getFullYear()}-${String(listDay.getMonth() + 1).padStart(2, "0")}-${String(listDay.getDate()).padStart(2, "0")}`) ?? []).map((e): DayRow => ({ ...e, column: STAGES.find((s) => s.id === e.stageId)?.name ?? "", tags: e.id === "71" ? [TAGS[0]!] : [], priority: e.id === "205" ? 2 : 0 }))}
            holidays={HOLIDAYS}
            onPick={setListDay}
            onWeek={(n) => setListDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n))}
            onOpen={noop}
            onDone={noop}
            onAdd={() => setCreate("phone")}
          />
        </div>
        <div className="h-[420px] w-[390px] overflow-hidden rounded border">
          <PhoneDayList date={new Date(2026, 11, 25)} today={TODAY} now={NOW} days={DAYS} rows={[]} holidays={HOLIDAYS} onPick={noop} onWeek={noop} onOpen={noop} onDone={noop} onAdd={noop} />
        </div>
        <div className="h-[420px] w-[390px] overflow-hidden rounded border">
          <PhoneDayList date={new Date(2026, 11, 2)} today={TODAY} now={NOW} days={DAYS} rows={[]} holidays={HOLIDAYS} loading onPick={noop} onWeek={noop} onOpen={noop} onDone={noop} onAdd={noop} />
        </div>
        <div className="w-[390px] rounded border p-2">
          <SmallMonth month={new Date(2026, 11, 1)} today={TODAY} holidays={HOLIDAYS} big showOther dots={(k) => (DAYS.get(k) ?? []).slice(0, 3).map((e) => e.strong)} onDay={noop} />
        </div>
        <EditDemo phone />
      </Section>

      {create && (
        <QuickCreateDialog
          key={create}
          open
          when={create === "phone" ? new Date(2026, 11, 2, 19) : when}
          column={{ name: "Inbox", color: stageColor("5").strong }}
          people={PEOPLE}
          tagNames={["Home", "Office", "Finance"]}
          phone={create === "phone"}
          busy={create === "busy"}
          error={create === "refused" ? "That column is not one of yours" : undefined}
          demo={{
            title: create === "keywords" ? "Pay rent #home #Bills @Marc !!" : create === "refused" || create === "busy" ? "Order printer paper" : create === "asking" ? "Pay rent" : "",
            invalid: create === "empty",
            asking: create === "asking",
          }}
          onAdd={() => setCreate(undefined)}
          onClose={() => setCreate(undefined)}
        />
      )}
    </div>
  );
}
