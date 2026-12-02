import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ScheduleActivityDialog } from "@/components/activities/ScheduleActivityDialog";
import { ActivityList, type ActHandlers } from "@/components/activities/ActivityList";
import { ActivityPopoverBody } from "@/components/activities/ActivityPopover";
import { ActivityView } from "@/components/activities/ActivityView";
import { ActivitiesMenu } from "@/components/activities/ActivitiesMenu";
import { AddTodoDialog } from "@/components/activities/AddTodoDialog";
import { MarkDoneForm } from "@/components/activities/MarkDoneForm";
import { useToast } from "@/components/Toast";
import { offeredTypes, todayYmd, ymdOf, type Act, type ActType, type ActValues, type Cell } from "@/lib/activities";
import { safeBody } from "@/lib/chatter";

// /gallery, chunk 04: every activity component in every state of the approved wireframes
// (agents/chunks/04-activities/mockups/*.html), on sample data; nothing talks to the server.

const TODAY = todayYmd();
const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymdOf(d);
};
const T = (id: string, label: string, sequence: number, icon: string, delayCount: number, category = "default", resModel: string | null = null, active = true): ActType => ({
  id, label, summary: label, sequence, delayCount, delayUnit: "days", delayFrom: "previous_activity", icon, category, resModel, active, suggestedNextId: null, defaultUserId: null, defaultNote: null,
});
const ALL_TYPES = [T("4", "To-Do", 2, "check", 5), T("1", "Email", 3, "mail", 0), T("2", "Call", 6, "phone", 2, "phonecall"), T("3", "Meeting", 9, "calendar_today", 0, "meeting"), T("5", "Document", 25, "upload", 5, "upload_file")];
const TYPES = offeredTypes(ALL_TYPES);
const ASSIGNEES = [
  { id: "2", name: "Mitchell Admin" },
  { id: "5", name: "Marc Demo" },
];
const NOTE = '<div data-oe-version="2.0">Ask about &lt;the&gt; leak &amp; price</div>';
const ODOO_NOTE = '<div data-oe-version="2.0"><b>Bring:</b><ul><li>Q3 figures</li><li>the <u>new</u> forecast</li></ul></div>';
const act = (id: string, o: Partial<Act>): Act => ({ id, todoId: "205", typeId: "4", typeLabel: "To-Do", icon: "check", summary: null, note: null, deadline: TODAY, userId: "2", userName: "Mitchell Admin", createdBy: "Mitchell Admin", createdAt: new Date().toISOString(), ...o });
const ACTS: Act[] = [
  act("98", { typeId: "2", typeLabel: "Call", icon: "phone", summary: "Analyst4: call the plumber", note: NOTE, deadline: day(-1) }),
  act("212", { summary: "Analyst4: for Marc", userId: "5", userName: "Marc Demo" }),
  act("210", { summary: "Analyst4: next step", deadline: day(4) }),
];
const CARD_ACTS: Act[] = [act("30", { typeId: "1", typeLabel: "Email", icon: "mail", summary: "Review Mark as Important Emails First" })];
const NEW: ActValues = { typeId: "4", summary: "To-Do", deadline: day(5), userId: "2", noteText: "" };
const CALL: ActValues = { typeId: "2", summary: "Analyst4: call the plumber", deadline: day(2), userId: "5", noteText: "Ask about <the> leak & price" };

const ok = async () => undefined;
const noop = () => {};

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="mb-2 text-sm text-muted-foreground">{note}</p>}
      <div className="flex flex-wrap items-start gap-6">{children}</div>
    </section>
  );
}
const Box = ({ w = 460, phone, children }: { w?: number; phone?: boolean; children: ReactNode }) => (
  <div className={phone ? "w-[375px] overflow-hidden rounded-[1.5rem] border-4 border-foreground/80 bg-card" : "overflow-hidden rounded-lg border bg-card shadow-sm"} style={phone ? undefined : { width: w }}>
    {children}
  </div>
);

// Opens a dialog from a button, so several states fit on one page.
function Opener({ label, children }: { label: string; children: (open: boolean, close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {label}
      </Button>
      {children(open, () => setOpen(false))}
    </>
  );
}

export function ActivityGallery() {
  const toast = useToast();
  const handlers: ActHandlers = {
    onDone: ok,
    onDoneNext: ok,
    onEdit: () => toast("Edit opens the dialog"),
    onCancel: () => toast("Activity cancelled", noop),
    onSchedule: () => toast("Schedule Activity opens"),
  };
  const refusing: ActHandlers = { ...handlers, onDone: async () => "This activity is already done (someone else marked it)." };
  const cells: Cell[] = [
    { id: "205:4", todoId: "205", typeId: "4", state: "today", counts: { overdue: 0, today: 1, planned: 1 }, date: TODAY, summaries: ["Analyst4: for Marc", "Analyst4: next step"], userIds: ["5", "2"], activityIds: ["212", "210"] },
    { id: "205:2", todoId: "205", typeId: "2", state: "overdue", counts: { overdue: 1, today: 0, planned: 0 }, date: day(-1), summaries: ["Analyst4: call the plumber"], userIds: ["2"], activityIds: ["98"] },
    { id: "72:1", todoId: "72", typeId: "1", state: "today", counts: { overdue: 0, today: 1, planned: 0 }, date: TODAY, summaries: ["Review Mark as Important Emails First"], userIds: ["2"], activityIds: ["30"] },
    { id: "75:4", todoId: "75", typeId: "4", state: "planned", counts: { overdue: 0, today: 0, planned: 1 }, date: day(20), summaries: ["Prepare the budget review"], userIds: ["2"], activityIds: ["31"] },
    { id: "75:1", todoId: "75", typeId: "1", state: "planned", counts: { overdue: 0, today: 0, planned: 1 }, date: day(20), summaries: ["Collect data regarding finances"], userIds: ["2"], activityIds: ["29"] },
  ];
  const rows = [
    { id: "205", title: "Analyst4: wizard to-do", assignees: ["Mitchell Admin", "Marc Demo"] },
    { id: "72", title: "Review and reply to emails", assignees: ["Mitchell Admin"] },
    { id: "75", title: "Review Finances", assignees: ["Mitchell Admin"] },
  ];
  const names = new Map([["2", "Mitchell Admin"], ["5", "Marc Demo"]]);
  const [term, setTerm] = useState("");
  const [picker, setPicker] = useState(false);
  const view = (phone?: boolean, o?: Partial<Parameters<typeof ActivityView>[0]>) => (
    <ActivityView
      types={TYPES}
      rows={rows}
      cells={cells}
      names={names}
      onOpenTodo={(id) => toast(`Opens to-do ${id}`)}
      onEmpty={(t, ty) => toast(`Schedule Activity on ${t}, type ${ty}`)}
      cellPopover={(c) => <ActivityPopoverBody acts={ACTS.filter((a) => c.activityIds.includes(a.id))} today={TODAY} handlers={handlers} />}
      picker={{ open: picker, onOpen: () => setPicker(true), onClose: () => setPicker(false), term, onTerm: setTerm, options: [{ id: "143", title: "Order printer toner (copy)" }, { id: "138", title: "Analyst: keywords" }, { id: "195", title: "Analyst3: chatter test" }], more: 15, onPick: () => setPicker(false) }}
      phone={phone}
      {...o}
    />
  );
  const dialog = (open: boolean, close: () => void, o: Partial<Parameters<typeof ScheduleActivityDialog>[0]>, phone?: boolean) => (
    <ScheduleActivityDialog open={open} title="Schedule Activity" types={TYPES} assignees={ASSIGNEES} meId="2" initial={NEW} today={TODAY} onSave={close} onMarkDone={close} onClose={close} phone={phone} {...o} />
  );

  return (
    <div className="mt-16 border-t pt-8">
      <h1 className="mb-1 text-2xl font-semibold">Activities: components</h1>
      <p className="mb-6 text-sm text-muted-foreground">Chunk 04, sample data only. Each dialog opens from its button.</p>

      <Section title="Schedule Activity dialog" note="To-Do, Email, Call, Document (no Meeting); Assigned to lists the to-do's assignees only; a plain note; Save (Alt+S), Mark Done, Discard. Closing with changes asks first.">
        <Opener label="1. New (To-Do defaults)">{(open, close) => dialog(open, close, {})}</Opener>
        <Opener label="2. Filled in: a Call for Marc">{(open, close) => dialog(open, close, { initial: CALL })}</Opener>
        <Opener label="3. Edit, with Cancel activity">{(open, close) => dialog(open, close, { title: "Edit Activity", initial: { ...CALL, userId: "2", deadline: day(-1) }, onCancelActivity: close })}</Opener>
        <Opener label="4. Edit: a note Odoo wrote with formatting">{(open, close) => dialog(open, close, { title: "Edit Activity", initial: { ...NEW, summary: "Prepare the budget review", deadline: day(20) }, formattedNote: ODOO_NOTE, onCancelActivity: close })}</Opener>
        <Opener label="5. Schedule the next activity">{(open, close) => dialog(open, close, { title: "Schedule the next activity", initial: { ...NEW, deadline: day(4) } })}</Opener>
        <Opener label="6a. Saving">{(open, close) => dialog(open, close, { initial: CALL, busy: "save" })}</Opener>
        <Opener label="6b. Refused">{(open, close) => dialog(open, close, { initial: { ...CALL, userId: "8" }, error: "Sam Newman isn't on this to-do" })}</Opener>
        <Opener label="6c. Loading the types">{(open, close) => dialog(open, close, { types: null })}</Opener>
        <Opener label="7. Unsaved changes prompt">{(open, close) => dialog(open, close, { demoPrompt: true })}</Opener>
        <Opener label="8. Phone: full-screen sheet">{(open, close) => dialog(open, close, {}, true)}</Opener>
      </Section>

      <Section title="Planned Activities in the chatter" note="Above the messages, by due date: avatar with the type badge in the state colour, Odoo's due words, summary, for <assignee>, ⓘ, the note; Done (popover), Edit, Cancel (Undo toast).">
        <Box>
          <div className="p-3">
            <ActivityList acts={ACTS} today={TODAY} handlers={handlers} />
          </div>
        </Box>
        <Box>
          <div className="p-3">
            <p className="text-xs text-muted-foreground">Collapsed (remembered per browser)</p>
            <ActivityList acts={ACTS} today={TODAY} handlers={handlers} demo={{ collapsed: true }} />
            <p className="mt-4 text-xs text-muted-foreground">Loading</p>
            <ActivityList acts={[]} loading today={TODAY} handlers={handlers} />
            <p className="mt-4 text-xs text-muted-foreground">No activities: the section isn't shown (as Odoo).</p>
            <ActivityList acts={[]} today={TODAY} handlers={handlers} />
          </div>
        </Box>
        <Box phone>
          <div className="p-3">
            <ActivityList acts={ACTS.slice(0, 2)} today={TODAY} handlers={handlers} phone />
          </div>
        </Box>
      </Section>

      <Section title="Mark Done" note="Feedback optional; Odoo's order: Done & Schedule Next (then the dialog, prefilled), Done (Ctrl/Cmd+Enter), Discard. A refusal leaves only Close.">
        <Box w={340}>
          <div className="p-3">
            <MarkDoneForm onDone={ok} onDoneNext={ok} onClose={noop} demo={{ feedback: "Called <him> & agreed\nsecond line" }} />
          </div>
        </Box>
        <Box w={340}>
          <div className="p-3">
            <MarkDoneForm onDone={ok} onDoneNext={ok} onClose={noop} demo={{ busy: true }} />
          </div>
        </Box>
        <Box w={340}>
          <div className="p-3">
            <MarkDoneForm onDone={ok} onDoneNext={ok} onClose={noop} demo={{ error: "This activity is already done (someone else marked it)." }} />
          </div>
        </Box>
        <Box w={460}>
          <div className="p-3">
            <p className="text-xs text-muted-foreground">After Done: the message as the chatter draws Odoo's stored HTML</p>
            <div
              className="safe-html text-sm"
              dangerouslySetInnerHTML={{
                __html: safeBody(
                  '<div>\n    <p class="o_mail_activity_title mb-1">\n        <span class="oi oi-fw oi-filled" data-icon="phone"></span>\n        <span>Analyst4: call the plumber</span>\n    </p>\n    <div class="o_mail_activity_note pb-2">\n        <div class="fst-italic"><div data-oe-version="2.0">Ask about &lt;the&gt; leak &amp; price</div></div>\n    </div>\n    <div>\n            Called &lt;him&gt; &amp; agreed\n            <br>\n            second line\n    </div>\n</div>',
                ),
              }}
            />
          </div>
        </Box>
        <Button variant="outline" onClick={() => toast("Activity cancelled", noop)}>
          Cancel toast with Undo
        </Button>
      </Section>

      <Section title="The card's activity popover" note="One section per state with a count; ✓ inline Mark Done, ✎ Edit, ✕ Cancel; Schedule an activity.">
        <Box w={330}>
          <ActivityPopoverBody acts={CARD_ACTS} today={TODAY} handlers={handlers} />
        </Box>
        <Box w={330}>
          <ActivityPopoverBody acts={ACTS} today={TODAY} handlers={handlers} />
        </Box>
        <Box w={330}>
          <ActivityPopoverBody acts={CARD_ACTS} today={TODAY} handlers={refusing} demo={{ doneOpen: "30" }} />
        </Box>
        <Box w={330}>
          <ActivityPopoverBody acts={[]} today={TODAY} handlers={handlers} />
        </Box>
        <Box w={330}>
          <ActivityPopoverBody acts={[]} loading today={TODAY} handlers={handlers} />
        </Box>
        <Box w={330}>
          <ActivityPopoverBody acts={CARD_ACTS} today={TODAY} error="This activity is already done." handlers={handlers} />
        </Box>
        <Box phone>
          <ActivityPopoverBody acts={CARD_ACTS} today={TODAY} handlers={handlers} phone title="Review and reply to emails" />
        </Box>
      </Section>

      <Section title="Activity view" note="Rows: my to-dos with ongoing activities, most urgent first. Click a bar segment to filter; ⚙ chooses columns; an empty cell's + schedules that type.">
        <div className="w-full overflow-hidden rounded-lg border">{view()}</div>
        <div className="w-full overflow-hidden rounded-lg border">{view(false, { demo: { filter: { typeId: "2", state: "overdue" } } })}</div>
        <Box w={420}>{view(false, { cells: [], rows: [] })}</Box>
        <Box w={420}>{view(false, { cells: [], loading: true })}</Box>
        <Box w={420}>{view(false, { error: "closed", onRetry: noop })}</Box>
        <Box phone>
          <div className="flex h-[560px] flex-col">{view(true)}</div>
        </Box>
      </Section>

      <Section title="Header Activities menu" note="Badge = my to-dos with an activity late or today (hidden at 0). Click the clocks.">
        {[
          { label: "1 / 1 / 2", counts: { late: 1, today: 1, future: 2 } },
          { label: "Demo data (0 / 1 / 1)", counts: { late: 0, today: 1, future: 1 } },
          { label: "Nothing planned", counts: { late: 0, today: 0, future: 0 } },
          { label: "Only future", counts: { late: 0, today: 0, future: 3 } },
          { label: "Large numbers (badge 43)", counts: { late: 12, today: 31, future: 140 } },
          { label: "Above 99", counts: { late: 80, today: 31, future: 1 } },
        ].map((x) => (
          <div key={x.label} className="flex flex-col items-center gap-1 rounded-lg border bg-card p-3">
            <span className="text-xs text-muted-foreground">{x.label}</span>
            <ActivitiesMenu counts={x.counts} onOpenList={(f) => toast(`Opens the list: ${f}`)} onAdd={() => toast("Add a To-Do opens")} />
          </div>
        ))}
        <div className="flex flex-col items-center gap-1 rounded-lg border bg-card p-3">
          <span className="text-xs text-muted-foreground">Loading</span>
          <ActivitiesMenu loading counts={{ late: 0, today: 0, future: 0 }} onOpenList={noop} onAdd={noop} />
        </div>
        <div className="flex flex-col items-center gap-1 rounded-lg border bg-card p-3">
          <span className="text-xs text-muted-foreground">Can't load</span>
          <ActivitiesMenu error="closed" onRetry={noop} counts={{ late: 0, today: 0, future: 0 }} onOpenList={noop} onAdd={noop} />
        </div>
        <div className="flex flex-col items-center gap-1 rounded-lg border bg-card p-3">
          <span className="text-xs text-muted-foreground">Phone: bottom sheet</span>
          <ActivitiesMenu phone counts={{ late: 1, today: 1, future: 2 }} onOpenList={noop} onAdd={noop} />
        </div>
      </Section>

      <Section title="Add a To-Do" note="Summary required and focused, Due Date today, Assigned to me, a plain note → the description. Enter or Ctrl/Cmd+Enter adds; closing with text asks first.">
        <Opener label="1. Empty">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" onAdd={async () => (close(), toast("Your to-do has been successfully added to your pipeline.", noop, { label: "Open" }), undefined)} onClose={close} />}</Opener>
        <Opener label="2. Filled in">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" demo={{ values: { summary: "Analyst4: wizard to-do", deadline: day(4), noteText: "First line of details & more" } }} onAdd={async () => (close(), undefined)} onClose={close} />}</Opener>
        <Opener label="4a. Summary missing">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" demo={{ error: "Write what to do" }} onAdd={ok} onClose={close} />}</Opener>
        <Opener label="4b. Adding">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" demo={{ values: { summary: "Call the bank" }, busy: true }} onAdd={ok} onClose={close} />}</Opener>
        <Opener label="4c. Refused">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" demo={{ values: { summary: "Call the bank" }, error: "Couldn't add the to-do: you are signed out. Sign in again; what you typed is kept." }} onAdd={ok} onClose={close} />}</Opener>
        <Opener label="5. Closing with text typed">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" demo={{ values: { summary: "Call the bank" }, prompt: true }} onAdd={ok} onClose={close} />}</Opener>
        <Opener label="6. Phone: full-screen">{(open, close) => <AddTodoDialog open={open} meName="Mitchell Admin" phone onAdd={ok} onClose={close} />}</Opener>
      </Section>
    </div>
  );
}
