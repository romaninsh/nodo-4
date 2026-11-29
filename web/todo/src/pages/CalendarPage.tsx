import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import type { Todos } from "../vantage.gen";
import { useDb } from "../db";
import type { PageProps } from "./Shell";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { useToast } from "@/components/Toast";
import { deleteText, useConfirm } from "@/components/Confirm";
import { SaveChangesPrompt } from "@/components/form/SaveChangesPrompt";
import { useTagOptions } from "@/components/tags/useTagOptions";
import { CalendarToolbar } from "@/components/calendar/CalendarToolbar";
import { CalendarGrid } from "@/components/calendar/CalendarGrid";
import { MiniMonth } from "@/components/calendar/MiniMonth";
import { YearDayList, YearView } from "@/components/calendar/YearView";
import { SmallMonth } from "@/components/calendar/SmallMonth";
import { PhoneDayList, type DayRow } from "@/components/calendar/PhoneDayList";
import { QuickCreateDialog } from "@/components/calendar/QuickCreateDialog";
import { QuickEditForm, type QuickField, type QuickValues } from "@/components/calendar/QuickEditForm";
import {
  byDay,
  createDeadline,
  eventsFrom,
  firstColumn,
  newDeadline,
  rangeFor,
  readCal,
  sameDay,
  startOfDay,
  stageColor,
  step,
  writeCal,
  ymd,
  type CalEvent,
  type Scale,
} from "@/lib/calendar";
import { toWhere } from "@/lib/filters";
import { idList } from "@/lib/format";
import { plainError } from "@/lib/errors";
import { ordered, stageName } from "@/lib/columns";
import { changed, fieldOf, toArgs, type Edits } from "@/lib/todoForm";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";

type Anchor = { x: number; y: number; w: number; h: number };
const rectOf = (el: HTMLElement): Anchor => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

const WEEKENDS_KEY = "calendar.weekends";
const PANEL_KEY = "calendar.panel";

// /calendar, the 3rd view (chunk 08): my to-dos by deadline in Month (default), Week, Day and
// Year, coloured by my column; holidays shaded; click a day to add, a to-do to edit (OK), drag to
// move. On a phone the day list (Q-K2). Scale and date live in the address.
// Spec: agents/chunks/08-calendar/notes/*.md; approved mockups in agents/chunks/08-calendar/mockups/.
export const CalendarPage = observer(({ uid, filters, onError, newSignal, onOpen }: PageProps) => {
  const db = useDb();
  const toast = useToast();
  const confirm = useConfirm();
  const phone = useMedia("(max-width: 767px)");
  const [q, setQ] = useSearchParams();
  const { scale, date } = readCal(q, phone);
  const setCal = (s: Scale, d: Date) => setQ(writeCal(q, s, d), { replace: true });
  const today = startOfDay(new Date());
  const now = new Date();

  const [weekends, setWeekendsState] = useState(() => localStorage.getItem(WEEKENDS_KEY) !== "false");
  const setWeekends = (on: boolean) => {
    localStorage.setItem(WEEKENDS_KEY, String(on));
    setWeekendsState(on);
  };
  const [panel, setPanelState] = useState(() => localStorage.getItem(PANEL_KEY) !== "false");
  const togglePanel = () =>
    setPanelState((p) => {
      localStorage.setItem(PANEL_KEY, String(!p));
      return !p;
    });

  // Reads: one window of to-dos for the shown range (the board's filters AND the range), my
  // column per to-do (the board's collection), my columns, the holidays of the shown years.
  const [start, end] = rangeFor(scale, date);
  const where = [...toWhere(filters), ["date_deadline", "gte", start.toISOString()], ["date_deadline", "lt", end.toISOString()]] as const;
  const todos = useCollection(db.todos.where(where as never).sort("date_deadline", "asc"));
  const mine = useCollection(db.my_assignments.where({ user_id: uid }));
  const stages = useCollection(db.stages.sort("sequence", "asc"));
  const holidayRows = useCollection(
    db.unusual_days.where([
      ["day", "gte", `${start.getFullYear()}-01-01`],
      ["day", "lt", `${end.getFullYear() + 1}-01-01`],
    ] as never),
  );
  const tags = useTagOptions();
  const people = useCollection(db.people.sort("login", "asc"));

  const stageOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of mine.items) if (a.task_id != null && a.stage_id != null) m.set(String(a.task_id), String(a.stage_id));
    return m;
  }, [mine.items]);
  const holidays = useMemo(() => new Map(holidayRows.items.flatMap((h) => (h.day ? [[h.day, h.name ?? "Holiday"] as const] : []))), [holidayRows.items]);
  const events = eventsFrom(todos.items, stageOf, now);
  const days = byDay(events);
  const cols = ordered(stages.items).map((s) => ({ id: s.id, name: stageName(s) }));
  const first = firstColumn(stages.items);
  const tagById = new Map(tags.options.map((t) => [t.id, t] as const));
  const colleagues = people.items
    .filter((p) => p.active && p.share === false && p.is_regular === true)
    .map((p) => ({ id: p.id, login: p.login, name: p["partner.name"] }));
  const loaded = (s: string) => s === "complete" || s === "partial";
  const loading = !todos.error && !loaded(todos.loadState);

  // ------------------------------------------------------------ quick create
  const [creating, setCreating] = useState<{ when: Date; key: number } | undefined>();
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | undefined>();
  const [freshId, setFreshId] = useState<string | undefined>();
  const openCreate = (at: Date, allDay: boolean) => {
    setCreateError(undefined);
    setCreating({ when: createDeadline(at, allDay), key: Date.now() });
  };
  async function add(title: string, edit: boolean) {
    if (!creating) return;
    if (!first) return setCreateError("Add a column on the board first");
    setCreateBusy(true);
    setCreateError(undefined);
    // Keywords are understood, as on the board (Q-K5): quick_add parses by default.
    const run = db.run.quick_add.start({ name: title, stage_id: Number(first.id), date_deadline: creating.when.toISOString() });
    const out = await run.done;
    setCreateBusy(false);
    if (!out.ok) return setCreateError(plainError(run.error?.message, "Could not add the to-do"));
    setCreating(undefined);
    const id = String((out.value as { id?: number | string } | undefined)?.id ?? "");
    if (!id) return;
    if (edit) return onOpen(id);
    setFreshId(id);
    window.setTimeout(() => setFreshId((f) => (f === id ? undefined : f)), 2000);
  }
  // The toolbar's "New": a to-do on the shown day (today when it is in view) at 7:00 PM.
  const lastNew = useRef(newSignal);
  useEffect(() => {
    if (newSignal === lastNew.current) return;
    lastNew.current = newSignal;
    openCreate(today >= start && today < end ? today : date, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newSignal]);

  // ------------------------------------------------------------ edit in place (Q-K7)
  const [editing, setEditing] = useState<{ id: string; anchor: Anchor; back?: { day: Date; anchor: Anchor } } | undefined>();
  const [edits, setEdits] = useState<Partial<QuickValues>>({});
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<{ message: string; field?: QuickField } | undefined>();
  const [prompt, setPrompt] = useState<(() => void) | undefined>();
  const [yearDay, setYearDay] = useState<{ day: Date; anchor: Anchor } | undefined>();

  const model = (id: string): Todos | undefined => todos.items.find((t) => t.id === id) ?? db.todos.ref(id).value ?? undefined;
  const editTodo = editing ? model(editing.id) : undefined;
  const server: QuickValues | undefined = editTodo
    ? {
        name: editTodo.name ?? "",
        done: editTodo.state === "1_done",
        date_deadline: editTodo.date_deadline,
        priority: editTodo.priority ?? "0",
        tag_ids: idList(editTodo.tag_ids),
        new_tags: [],
        stage_id: stageOf.get(editTodo.id) ?? null,
      }
    : undefined;
  const values: QuickValues | undefined = server ? { ...server, ...edits } : undefined;
  const pending = (): Edits => (server ? changed({ ...server, user_ids: [], description: "" }, edits as Edits) : {});
  const dirty = Object.keys(pending()).length > 0;

  const openEdit = (id: string, el: HTMLElement, back?: { day: Date; anchor: Anchor }) => {
    setYearDay(undefined);
    setEdits({});
    setEditError(undefined);
    setEditing({ id, anchor: rectOf(el), back });
  };
  const closeEdit = () => {
    setEditing(undefined);
    setEdits({});
    setEditError(undefined);
  };
  // Cancel, Esc, ×, a click outside: closes when nothing changed, else asks first.
  const leave = (then: () => void) => (dirty ? setPrompt(() => then) : then());

  async function ok(): Promise<boolean> {
    const t = editTodo;
    if (!t || !server) return false;
    const send = pending();
    if (!Object.keys(send).length) {
      closeEdit();
      return true;
    }
    if (send.name !== undefined && !send.name.trim()) {
      setEditError({ message: "Give the to-do a title", field: "name" });
      return false;
    }
    setSaving(true);
    setEditError(undefined);
    const run = t.$run.save_todo.start(toArgs(send) as never);
    const out = await run.done;
    setSaving(false);
    if (!out.ok) {
      const message = plainError(run.error?.message, "That didn't work");
      const f = fieldOf(message, []).field;
      setEditError({ message, field: message.includes("1900") ? "date_deadline" : (f as QuickField | undefined) });
      return false;
    }
    closeEdit();
    if (send.done === true) toast(`Marked done`, () => void t.toggle_done().then((r) => !r.ok && toast(plainError(r.error?.message, "That didn't work"))));
    return true;
  }
  async function remove() {
    const t = editTodo;
    if (!t) return;
    if (!(await confirm({ title: "Delete to-do", body: deleteText(t.name), confirm: "Delete", cancel: "Keep it", danger: true }))) return;
    const out = await t.delete_todo();
    if (!out.ok) return setEditError({ message: plainError(out.error?.message, "That didn't work") });
    closeEdit();
    toast("To-do deleted");
  }
  const more = () => editing && leave(() => {
    const id = editing.id;
    closeEdit();
    onOpen(id);
  });

  // ------------------------------------------------------------ moves
  async function drop(id: string, at: Date, allDay: boolean, revert: () => void) {
    const t = model(id);
    if (!t?.date_deadline) return revert();
    const iso = newDeadline(t.date_deadline, at, allDay);
    if (new Date(iso).getTime() === new Date(t.date_deadline).getTime()) return;
    const out = await t.set_deadline({ date_deadline: iso });
    if (!out.ok) {
      revert();
      toast(plainError(out.error?.message, "Could not move the to-do"));
    }
  }
  async function toggleDone(r: DayRow) {
    const t = model(r.id);
    if (!t) return;
    const out = await t.toggle_done();
    if (!out.ok) return onError(plainError(out.error?.message, "That didn't work"));
    if (!r.closed) toast("Marked done", () => void t.toggle_done());
  }

  // ------------------------------------------------------------ the screen
  const monthEmpty = scale === "month" && !loading && !events.some((e) => e.start.getMonth() === date.getMonth() && e.start.getFullYear() === date.getFullYear());
  const color = editTodo ? stageColor(stageOf.get(editTodo.id)) : stageColor(undefined);
  const editForm = values && (
    <QuickEditForm
      values={values}
      color={color}
      stages={cols}
      tags={tags.options}
      phone={phone}
      saving={saving}
      error={editError}
      back={editing?.back ? { label: editing.back.day.toLocaleDateString("en-US", { month: "short", day: "numeric" }), onBack: () => leave(() => {
        const b = editing.back!;
        closeEdit();
        setYearDay(b);
      }) } : undefined}
      onChange={(patch) => {
        setEdits((e) => ({ ...e, ...patch }));
        setEditError(undefined);
      }}
      onOk={() => void ok()}
      onCancel={() => leave(closeEdit)}
      onMore={more}
      onDelete={() => void remove()}
    />
  );
  const rowsFor = (d: Date): DayRow[] =>
    (days.get(ymd(d)) ?? []).map((e) => {
      const t = todos.items.find((x) => x.id === e.id);
      const col = cols.find((c) => c.id === e.stageId);
      return {
        ...e,
        column: col?.name ?? "",
        tags: idList(t?.tag_ids).flatMap((id) => (tagById.get(id) ? [tagById.get(id)!] : [])).sort((a, b) => a.label.localeCompare(b.label)),
        priority: Number(t?.priority ?? "0"),
      };
    });

  let body: ReactNode;
  if (scale === "year") {
    body = (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <YearView
          year={date.getFullYear()}
          today={today}
          holidays={holidays}
          days={days}
          showWeekends={phone || weekends}
          phone={phone}
          onDay={(d, el) => (phone ? setCal("list", d) : setYearDay({ day: d, anchor: rectOf(el) }))}
        />
      </div>
    );
  } else if (phone && scale === "month") {
    body = (
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <SmallMonth
          month={date}
          today={today}
          holidays={holidays}
          big
          showOther
          selected={(d) => sameDay(d, date)}
          dots={(k) => (days.get(k) ?? []).slice(0, 3).map((e) => e.strong)}
          onDay={(d) => setCal("list", d)}
        />
      </div>
    );
  } else if (scale === "list") {
    body = (
      <PhoneDayList
        date={date}
        today={today}
        now={now}
        days={days}
        rows={rowsFor(date)}
        holidays={holidays}
        loading={loading}
        onPick={(d) => setCal("list", d)}
        onWeek={(n) => setCal("list", step("list", date, n))}
        onOpen={(r, el) => openEdit(r.id, el)}
        onDone={(r) => void toggleDone(r)}
        onAdd={(d) => openCreate(d, true)}
      />
    );
  } else {
    body = (
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {monthEmpty && <p className="px-3 pt-1 text-xs text-muted-foreground">No deadlines this month</p>}
          <div className="min-h-0 flex-1 p-2">
            <CalendarGrid
              scale={scale}
              date={date}
              weekends={weekends}
              events={events}
              holidays={holidays}
              freshId={freshId}
              onDateClick={(at, allDay) => openCreate(at, allDay)}
              onEventClick={(id, el) => openEdit(id, el)}
              onDrop={(id, at, allDay, revert) => void drop(id, at, allDay, revert)}
            />
          </div>
        </div>
        {panel && (
          <aside className="w-60 shrink-0 border-l bg-card p-3" aria-label="Mini calendar">
            <MiniMonth date={date} scale={scale} today={today} holidays={holidays} onPick={(d) => setCal(scale, d)} />
          </aside>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CalendarToolbar
        scale={scale}
        date={date}
        phone={phone}
        weekends={weekends}
        panel={panel}
        loading={loading}
        onScale={(s) => setCal(s, date)}
        onStep={(n) => setCal(scale, step(scale, date, n))}
        onToday={() => setCal(scale, today)}
        onWeekends={setWeekends}
        onPanel={togglePanel}
      />
      {todos.error && (
        <div role="alert" className="flex items-center gap-2 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Could not load the to-dos.
          <button className="underline" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      )}
      {body}

      {yearDay && !editing && (
        <Anchored anchor={yearDay.anchor} onOutside={() => setYearDay(undefined)}>
          <YearDayList
            day={yearDay.day}
            events={days.get(ymd(yearDay.day)) ?? []}
            holiday={holidays.get(ymd(yearDay.day))}
            onClose={() => setYearDay(undefined)}
            onAdd={() => {
              const d = yearDay.day;
              setYearDay(undefined);
              openCreate(d, true);
            }}
            onOpen={(e: CalEvent) => {
              const b = yearDay;
              setYearDay(undefined);
              setEdits({});
              setEditError(undefined);
              setEditing({ id: e.id, anchor: b.anchor, back: b });
            }}
          />
        </Anchored>
      )}

      {editing && editForm && (phone ? (
        <Dialog open onOpenChange={(o) => !o && leave(closeEdit)}>
          <DialogContent aria-describedby={undefined} className="top-auto bottom-0 left-0 max-h-[90dvh] w-full max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-b-none p-0">
            <DialogTitle className="sr-only">Edit to-do</DialogTitle>
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden />
            {editForm}
          </DialogContent>
        </Dialog>
      ) : (
        <Anchored anchor={editing.anchor} wide onOutside={() => leave(closeEdit)}>
          {editForm}
        </Anchored>
      ))}

      <SaveChangesPrompt
        open={!!prompt}
        saving={saving}
        onKeepEditing={() => setPrompt(undefined)}
        onDiscard={() => {
          const then = prompt;
          setPrompt(undefined);
          setEdits({});
          then?.();
        }}
        onSave={() => {
          const then = prompt;
          void ok().then((saved) => {
            setPrompt(undefined);
            if (saved && then) then();
          });
        }}
      />

      {creating && (
        <QuickCreateDialog
          key={creating.key}
          open
          when={creating.when}
          column={first ? { name: stageName(first), color: stageColor(first.id).strong } : undefined}
          people={colleagues}
          tagNames={tags.options.map((t) => t.label)}
          phone={phone}
          busy={createBusy}
          error={createError}
          onAdd={(title, edit) => void add(title, edit)}
          onClose={() => setCreating(undefined)}
        />
      )}
    </div>
  );
});

// A popover beside what was clicked (an event, a year day): an invisible anchor at its place.
function Anchored({ anchor, wide, onOutside, children }: { anchor: Anchor; wide?: boolean; onOutside: () => void; children: ReactNode }) {
  return (
    <Popover open>
      <PopoverAnchor asChild>
        <div aria-hidden className="pointer-events-none fixed" style={{ left: anchor.x, top: anchor.y, width: anchor.w, height: anchor.h }} />
      </PopoverAnchor>
      <PopoverContent
        side="right"
        align="start"
        collisionPadding={12}
        className={cn("p-0", wide && "w-[360px]")}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          onOutside();
        }}
        onInteractOutside={(e) => {
          // Dialogs opened from inside (the tag colour picker, the prompts) are not "outside".
          const target = e.target as HTMLElement | null;
          if (target?.closest("[role=dialog], [data-radix-popper-content-wrapper]")) return e.preventDefault();
          e.preventDefault();
          onOutside();
        }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
