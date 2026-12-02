import { useRef, useState } from "react";
import { Board } from "@/components/board/Board";
import type { BoardColumn, BoardSource } from "@/components/board/types";
import { KindLine } from "@/components/board/KindLine";
import { TaskQuickAdd } from "@/components/task/TaskQuickAdd";
import { AreaNav } from "@/components/AreaSwitcher";
import { Avatar, AvatarStack } from "@/components/Avatar";
import type { Lookups } from "@/components/TodoCard";
import { WorkCard, type WorkCardData } from "@/components/work/WorkCard";
import { WorkList, type SortKey, type WorkRowData } from "@/components/work/WorkList";
import { ProjectPicker } from "@/components/work/ProjectPicker";
import { ViewSwitch, WorkToolbar } from "@/components/work/WorkToolbar";
import type { Res, TaskActions, TodoActions } from "@/lib/cardActions";
import { stateSegments } from "@/lib/task";
import { WORK_DEFAULT, groupCards, toggleChip, type WorkFilters, type WorkGroup } from "@/lib/workCards";

// /gallery, P04 (My Tasks and All Tasks): the mixed board with both kinds, the kind line, the
// chips and filters, the quick add with its To-do / project picker, the list grouped and flat,
// the empty and filtered states, the Project nav and the shared avatars. Sample data only.
// Spec: agents/chunks/P04-my-tasks/mockups/*.html.

const NAMES = new Map<string, string | null>([
  ["2", "Mitchell Admin"],
  ["5", "Marc Demo"],
  ["7", "Joel Willis"],
]);
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const base: WorkRowData = {
  id: "0",
  project_id: null,
  kind: "task",
  name: "",
  priority: "0",
  state: "01_in_progress",
  active: true,
  color: null,
  project_name: null,
  parent_name: null,
  partner_name: null,
  milestone_name: null,
  milestone_deadline: null,
  milestone_late: false,
  allow_milestones: false,
  date_deadline: null,
  subtask_count: 0,
  closed_subtask_count: 0,
  remaining_hours: 0,
  allocated_hours: 0,
  allow_timesheets: false,
  tag_ids: [],
  assignee_ids: ["2"],
  can_edit: true,
  stage_name: null,
  next_activity: null,
  my_stage_id: 5,
};
type Sample = WorkRowData & { col: string };
const SAMPLE: Sample[] = [
  { ...base, col: "5", id: "258", project_id: 1, name: "AnalystP04: quick add into Office Design", project_name: "Office Design", partner_name: "Joel Willis", stage_name: "New" },
  { ...base, col: "5", id: "140", project_id: null, kind: "todo", name: "Order printer toner (2 boxes)", priority: "3", date_deadline: day(2), tag_ids: ["4", "6"], assignee_ids: ["2", "5"], next_activity: "Call Marc about the toner" },
  { ...base, col: "5", id: "236", project_id: 1, name: "Sub-step of the chair cabinet", project_name: "Office Design", parent_name: "Chair Cabinet", stage_name: "In Progress" },
  { ...base, col: "6", id: "95", project_id: null, kind: "todo", name: "Review and reply to emails", date_deadline: day(-4), tag_ids: ["6"] },
  { ...base, col: "6", id: "23", project_id: 1, name: "Room 1: Decoration", color: 9, project_name: "Office Design", partner_name: "Joel Willis", milestone_name: "Final Phase", allow_milestones: true, date_deadline: day(-4), state: "03_approved", tag_ids: ["3"], stage_name: "In Progress" },
  { ...base, col: "6", id: "127", project_id: 13, name: "Furniture", project_name: "AGR - S00035 - Acme Corporation - Sales Order", partner_name: "Acme Corporation", stage_name: "In Progress" },
  { ...base, col: "7", id: "53", project_id: 2, name: "Planning and budget", priority: "1", project_name: "Research & Development", date_deadline: day(-8), state: "03_approved", assignee_ids: ["2", "5"], allow_timesheets: true, allocated_hours: 10, remaining_hours: -4, stage_name: "In Progress" },
  { ...base, col: "7", id: "139", project_id: null, kind: "todo", name: "Analyst: grammar check @Nobody", priority: "1", tag_ids: ["14"] },
  { ...base, col: "7", id: "68", project_id: null, kind: "todo", name: "Change left screen cable", tag_ids: ["15"], state: "1_done" },
  { ...base, col: "8", id: "200", project_id: 4, name: "Carpet fitting", project_name: "DPC - S00036 - Ready Mat - Sales Order", partner_name: "Ready Mat", state: "02_changes_requested", stage_name: "Changes Requested" },
];
const COLUMNS = [
  { key: "5", label: "Inbox", fold: false },
  { key: "6", label: "Today", fold: false },
  { key: "7", label: "This Week", fold: false },
  { key: "8", label: "This Month", fold: false },
  { key: "9", label: "Later", fold: true },
  { key: "10", label: "Done", fold: true },
  { key: "11", label: "Cancelled", fold: true },
];
const TAGS = new Map([
  ["4", { id: "4", label: "Finance", color: 4 }],
  ["6", { id: "6", label: "Office", color: 6 }],
  ["3", { id: "3", label: "New Feature", color: 3 }],
  ["14", { id: "14", label: "Home", color: 1 }],
  ["15", { id: "15", label: "Work", color: 2 }],
]);
const PROJECTS = [
  { id: "1", label: "Office Design", favorite: true },
  { id: "2", label: "Research & Development" },
  { id: "13", label: "AGR - S00035 - Acme Corporation - Sales Order" },
];

function lookups(onError: (m: string) => void, fresh = new Set<string>()): Lookups {
  return { stages: [], tagById: TAGS, nameById: NAMES, activityById: new Map(), showClosed: false, onError, freshIds: fresh };
}
const ok = async (): Promise<Res> => ({ ok: true });
function stubs(say: (m: string) => void, name: string): { todo: TodoActions; task: TaskActions } {
  const s = (what: string) => async (): Promise<Res> => (say(`${what}: ${name}`), { ok: true });
  return {
    todo: { done: s("Done"), priority: s("Stars"), colour: s("Colour"), move: s("Moved"), archive: s("Archived"), unarchive: s("Unarchived"), remove: s("Deleted"), duplicate: ok },
    task: { state: s("State"), priority: s("Stars"), colour: s("Colour") },
  };
}

type Col = BoardColumn<Sample>;

function MixedBoard({ empty }: { empty?: boolean }) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | undefined>();
  const [filters, setFilters] = useState<WorkFilters>(WORK_DEFAULT);
  const [group, setGroup] = useState<WorkGroup>("stage");
  const [cards, setCards] = useState<Sample[]>(empty ? [] : SAMPLE);
  const shown = cards.filter((c) => (c.kind === "todo" ? filters.todos : filters.tasks) && (filters.closed || c.state !== "1_done"));
  const columns: Col[] =
    group === "stage"
      ? COLUMNS.map((c) => ({ ...c, cards: shown.filter((x) => x.col === c.key), canAdd: true, droppable: true, remember: false }))
      : groupCards(shown, group, NAMES).map((g) => ({ key: g.key, label: g.label, fold: false, cards: g.cards, canAdd: false, droppable: false, remember: false }));
  const source: BoardSource<Sample> = {
    columns,
    loading: false,
    noun: "to-do or task",
    foldKey: "gallery.my-tasks",
    segments: (c) => stateSegments(c.cards),
    findCard: (id) => cards.find((c) => c.id === id),
    move: async (card, column) => {
      setCards((cur) => cur.map((c) => (c.id === card.id ? { ...c, col: column.key } : c)));
      setMsg(`Moved to ${column.label}: only my column changes${card.kind === "task" ? "; the task keeps its project's order" : ""}.`);
      return { ok: true };
    },
    renderCard: (c, ctx) => {
      const a = stubs(setMsg, c.name ?? "");
      return (
        <WorkCard
          card={c as WorkCardData}
          lookups={lookups(setMsg)}
          todo={a.todo}
          task={a.task}
          stageId={group === "stage" ? ctx.column.key : undefined}
          focused={ctx.focused}
          onFocusCard={ctx.onFocusCard}
          onOpen={() => setMsg(`Opens ${c.name} in the ${c.kind === "todo" ? "to-do panel" : "task side panel"}`)}
          onDropAfter={ctx.onDropAfter}
          onFullPage={() => setMsg(`Opens ${c.name} on its own page`)}
        />
      );
    },
    renderQuickAdd: (column, ctx) => <QuickAddDemo column={column.label} close={ctx.close} focusToken={ctx.focusToken} say={setMsg} />,
    empty: (openAdd) =>
      empty ? (
        <div className="absolute inset-x-0 top-1/3 mx-auto max-w-md rounded-lg bg-card/95 p-6 text-center shadow-sm">
          <p className="font-semibold">No task found. Let's create one!</p>
          <p className="mt-2 text-sm text-muted-foreground">Organise your to-dos and tasks across your columns.</p>
          <button className="mt-4 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" onClick={openAdd}>
            New
          </button>
        </div>
      ) : null,
    keys: {},
  };
  return (
    <div className="flex h-[620px] flex-col rounded-lg border bg-background">
      <WorkToolbar
        page="my"
        filters={filters}
        onFilters={setFilters}
        group={group}
        groups={["stage", "project", "priority", "deadline"]}
        onGroup={setGroup}
        counts={{ tasks: filters.tasks ? shown.filter((c) => c.kind === "task").length : undefined, todos: filters.todos ? shown.filter((c) => c.kind === "todo").length : undefined }}
      />
      <Board source={source} searchRef={searchRef} onError={setMsg} onHelp={() => {}} newSignal={0} onOpen={() => {}} onOrder={() => {}} />
      {msg && <p className="border-t px-3 py-2 text-sm" role="status">{msg}</p>}
    </div>
  );
}

function QuickAddDemo({ column, close, focusToken, say }: { column: string; close: () => void; focusToken: number; say: (m: string) => void }) {
  const [choice, setChoice] = useState("todo");
  return (
    <TaskQuickAdd
      column={column}
      label={choice === "todo" ? "To-do Title" : "Task Title"}
      assignees={false}
      picker={<ProjectPicker value={choice} projects={PROJECTS} onChange={setChoice} />}
      people={[{ id: "5", login: "demo", name: "Marc Demo" }]}
      tagNames={["Office", "Home"]}
      focusToken={focusToken}
      onClose={close}
      onError={say}
      submit={async (name) =>
        name.includes("fail") ? { ok: false, message: "That column is not one of yours" } : { ok: true, id: String(Date.now()), events: choice === "1" ? ["stage_template"] : [] }
      }
      onAdded={(id) => say(choice === "todo" ? `To-do ${id} added in ${column}` : `Task ${id} added to ${PROJECTS.find((p) => p.id === choice)?.label}'s first stage, in my ${column}`)}
    />
  );
}

function ListDemo({ group, empty }: { group: WorkGroup; empty?: "none" | "filtered" }) {
  const [msg, setMsg] = useState<string | undefined>();
  const [sort, setSort] = useState<[SortKey, "asc" | "desc"]>(["my_rank", "asc"]);
  const rows = empty ? [] : SAMPLE;
  return (
    <div className="flex max-h-[420px] flex-col rounded-lg border bg-background">
      <WorkList
        groups={groupCards(rows, group, NAMES)}
        grouped={group !== "none"}
        lookups={lookups(setMsg)}
        actionsFor={(c) => stubs(setMsg, c.name ?? "")}
        onOpen={(c) => setMsg(c.kind === "todo" ? `Opens ${c.name} in the to-do panel` : `Opens ${c.name} on its own page`)}
        sort={sort}
        onSort={(s) => (setSort(s), setMsg(`The server sorts by ${s[0]} ${s[1]}`))}
        columnName={(id) => COLUMNS.find((c) => c.key === String(id))?.label ?? ""}
        empty={
          empty ? (
            <div className="p-6 text-center">
              <p className="font-semibold">{empty === "none" ? "No task found. Let's create one!" : "No task matches these filters"}</p>
              {empty === "filtered" && <button className="mt-2 text-sm underline">Clear filters</button>}
            </div>
          ) : undefined
        }
      />
      {msg && <p className="border-t px-3 py-2 text-sm" role="status">{msg}</p>}
    </div>
  );
}

export function MyTasksGallery() {
  const [chips, setChips] = useState<WorkFilters>(WORK_DEFAULT);
  const [view, setView] = useState("board");
  return (
    <section className="mb-10" id="my-tasks">
      <h2 className="mb-1 text-lg font-semibold">My Tasks and All Tasks (P04)</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Both kinds of card in my columns, the kind line, the chips (never both off), quick add with the To-do / project picker (type "fail" for a refusal), the
        list grouped and flat. Drag a card between columns; grouped by anything but My columns, cards only open.
      </p>
      <h3 className="mb-2 font-medium">Project nav, view switch, avatars</h3>
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-lg border bg-card p-3">
        <AreaNav area="project" />
        <ViewSwitch views={[{ key: "board", label: "Board" }, { key: "list", label: "List" }]} current={view} onPick={setView} />
        <Avatar name="Mitchell Admin" />
        <AvatarStack people={[{ id: "2", name: "Mitchell Admin" }, { id: "5", name: "Marc Demo" }]} />
        <AvatarStack people={[{ id: "2", name: "Mitchell Admin" }, { id: "5", name: "Marc Demo" }, { id: "7", name: "Joel Willis" }]} />
      </div>
      <h3 className="mb-2 font-medium">Kind line</h3>
      <div className="mb-4 flex flex-wrap gap-6 rounded-lg border bg-card p-3">
        <KindLine kind="todo" />
        <KindLine kind="task" project="Office Design" />
        <KindLine kind="task" project="Office Design" parent="Chair Cabinet" />
        <KindLine kind="task" project="AGR - S00035 - Acme Corporation - Sales Order with a very long name" className="w-48" />
      </div>
      <h3 className="mb-2 font-medium">Chips: the last one on stays on</h3>
      <div className="mb-4 flex gap-2">
        {(["tasks", "todos"] as const).map((k) => (
          <button key={k} className="rounded-full border px-3 py-1 text-sm" aria-pressed={chips[k]} onClick={() => setChips(toggleChip(chips, k))}>
            {k === "tasks" ? "Project tasks" : "To-dos"}: {chips[k] ? "on" : "off"}
          </button>
        ))}
      </div>
      <h3 className="mb-2 font-medium">My Tasks board (mixed)</h3>
      <MixedBoard />
      <h3 className="mt-6 mb-2 font-medium">My Tasks, nothing yet</h3>
      <MixedBoard empty />
      <h3 className="mt-6 mb-2 font-medium">All Tasks list (flat; header sort; ⚙ optional columns)</h3>
      <ListDemo group="none" />
      <h3 className="mt-6 mb-2 font-medium">All Tasks list grouped by project (To-do first; groups fold)</h3>
      <ListDemo group="project" />
      <h3 className="mt-6 mb-2 font-medium">All Tasks list grouped by assignee (a shared card under each person)</h3>
      <ListDemo group="assignee" />
      <h3 className="mt-6 mb-2 font-medium">Empty and filtered</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <ListDemo group="none" empty="none" />
        <ListDemo group="none" empty="filtered" />
      </div>
    </section>
  );
}
