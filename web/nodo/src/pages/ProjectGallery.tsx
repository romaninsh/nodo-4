import { useRef, useState } from "react";
import { Board } from "@/components/board/Board";
import type { BoardColumn, BoardSource } from "@/components/board/types";
import { TaskCard, type TaskCardData, type TaskCardLookups } from "@/components/task/TaskCard";
import { StateMenuPreview, TaskStateButton, openCardState } from "@/components/task/TaskStateButton";
import { ColumnCue } from "@/components/task/ColumnCue";
import { TaskQuickAdd } from "@/components/task/TaskQuickAdd";
import { ProjectRow, GRID, type ProjectRowData, type ProjectLookups } from "@/components/project/ProjectRow";
import { eventsToast } from "@/lib/project";
import { BAR_STATES, MENU_STATES, STATE_STYLE, stateLabel as stateWord } from "@/lib/task";
import { cn } from "@/lib/utils";
import { AreaSwitcher } from "@/components/AreaSwitcher";
import { CardRating, RatingList } from "@/components/rating/Rating";
import type { RatingRow } from "@/lib/rating";

const RATINGS: RatingRow[] = [
  { id: "1", partner_name: "Joel Willis", consumed: true, rating: 5, feedback: "Good Job", rated_on: "2026-11-28T00:44:22Z" },
  { id: "9", partner_name: "Joel Willis", consumed: false, create_date: "2026-12-02T01:13:26" },
  { id: "4", partner_name: "Acme Corporation, Brandon Freeman", consumed: true, rating: 1, feedback: "The installation took three weeks longer than agreed and nobody told us about the delay until we called twice.", rated_on: "2026-11-20T10:00:00Z" },
];

// /gallery, the Project area (P01): the shared board with a project source, the task card in
// every state, the state menu, the column cues, the quick add, and the projects overview's
// rows. Sample data only. Spec: agents/chunks/P01-boards/mockups/*.html.

const NAMES = new Map<string, string | null>([
  ["2", "Mitchell Admin"],
  ["5", "Marc Demo"],
  ["7", "Joel Willis"],
]);
const LOOKUPS: TaskCardLookups = {
  tagById: new Map([
    ["9", { id: "9", label: "Design", color: 10 }],
    ["3", { id: "3", label: "New Feature", color: 4 }],
    ["1", { id: "1", label: "Bug", color: 1 }],
  ]),
  nameById: NAMES,
  freshIds: new Set(["1001"]),
};
const base: TaskCardData = {
  id: "30",
  name: "Energy Certificate",
  priority: "1",
  state: "01_in_progress",
  active: true,
  color: 1,
  partner_name: "Joel Willis",
  milestone_name: "Final Phase",
  milestone_deadline: "2028-11-28",
  milestone_late: false,
  allow_milestones: true,
  date_deadline: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  subtask_count: 0,
  closed_subtask_count: 0,
  remaining_hours: -35,
  allocated_hours: 15,
  allow_timesheets: true,
  tag_ids: [],
  assignee_ids: ["2"],
  can_edit: true,
};
const CARDS: { title: string; task: TaskCardData }[] = [
  { title: "Open, late deadline, hours over", task: base },
  { title: "Changes Requested, tags, sub-tasks", task: { ...base, id: "33", name: "Black Chairs for managers", state: "02_changes_requested", color: 0, tag_ids: ["3"], subtask_count: 1, closed_subtask_count: 0, assignee_ids: ["5"], remaining_hours: 14, date_deadline: null } },
  { title: "Approved, late milestone", task: { ...base, id: "34", name: "Meeting Room Furniture", state: "03_approved", milestone_late: true, color: 4, date_deadline: null, allow_timesheets: false } },
  { title: "Waiting (blocked)", task: { ...base, id: "44", name: "Chair Cabinet", state: "04_waiting_normal", color: null, assignee_ids: ["2", "5", "7"] } },
  { title: "Done (dimmed, no deadline)", task: { ...base, id: "29", name: "Office planning (Done)", state: "1_done", color: null } },
  { title: "Cancelled", task: { ...base, id: "31", name: "Lunch with the architect", state: "1_canceled", color: 9 } },
  { title: "Read-only reader (no ⋮, no stars or state)", task: { ...base, id: "60", name: "Read by a follower", can_edit: false } },
  { title: "Long title, many tags", task: { ...base, id: "61", name: "Order the oak samples for every meeting room on the second and third floors and check the delivery date", tag_ids: ["9", "3", "1"], partner_name: null, milestone_name: null } },
  { title: "Just added (highlighted)", task: { ...base, id: "1001", name: "Order the oak samples", partner_name: "Joel Willis", milestone_name: null, date_deadline: null, allow_timesheets: false, assignee_ids: [] } },
];

type Col = BoardColumn<TaskCardData> & { stage: { hasTemplate?: boolean; rates?: boolean } };

function BoardDemo({ empty, noStages }: { empty?: boolean; noStages?: boolean }) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [cards, setCards] = useState(() => ({
    "1": empty ? [] : [CARDS[8]!.task, { ...CARDS[0]!.task, id: "232", name: "AnalystP01: stage moves", state: "02_changes_requested", color: null }],
    "2": empty ? [] : [CARDS[0]!.task, CARDS[2]!.task, CARDS[1]!.task],
    "3": empty ? [] : [CARDS[3]!.task, CARDS[4]!.task],
    "4": empty ? [] : [CARDS[5]!.task],
  }));
  const [msg, setMsg] = useState<string | undefined>();
  const stages = [
    { key: "1", label: "New", fold: false, hasTemplate: true },
    { key: "2", label: "In Progress", fold: false },
    { key: "3", label: "Done", fold: false, rates: true },
    { key: "4", label: "Cancelled", fold: true },
  ];
  const columns: Col[] = noStages
    ? []
    : stages.map((s) => ({ key: s.key, label: s.label, fold: s.fold, cards: cards[s.key as "1"], canAdd: true, droppable: true, remember: false, stage: s }));
  const find = (id: string) => Object.values(cards).flat().find((c) => c.id === id);
  const source: BoardSource<TaskCardData> = {
    columns,
    loading: false,
    noun: "task",
    foldKey: "gallery.project",
    segments: (c) => {
      const n = new Map<string, number>();
      c.cards.forEach((t) => n.set(t.state ?? "01_in_progress", (n.get(t.state ?? "01_in_progress") ?? 0) + 1));
      return { all: BAR_STATES.map((s) => ({ key: s, label: stateWord(s), colour: STATE_STYLE[s]!.bar, count: n.get(s) ?? 0 })), of: (t) => t.state ?? "01_in_progress" };
    },
    findCard: find,
    move: async (card, column) => {
      setCards((cur) => {
        const next = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, v.filter((c) => c.id !== card.id)])) as typeof cur;
        next[column.key as "1"] = [card, ...next[column.key as "1"]];
        return next;
      });
      const c = column as Col;
      setMsg(eventsToast(c.stage.rates ? ["rating_request"] : c.stage.hasTemplate ? ["stage_template"] : [], column.label, card.partner_name) ?? `Moved to ${column.label}.`);
      return { ok: true };
    },
    renderCard: (t, ctx) => (
      <TaskCard task={t} lookups={LOOKUPS} focused={ctx.focused} onFocusCard={ctx.onFocusCard} onOpen={() => setMsg(`Opens ${t.name} in the side panel`)} onDropAfter={ctx.onDropAfter} onState={(s) => setMsg(`State: ${stateWord(s)}`)} onPriority={(p) => setMsg(`Star ${p}`)} onColour={(c) => setMsg(`Colour ${c}`)} />
    ),
    renderQuickAdd: (column, ctx) => (
      <TaskQuickAdd
        column={column.label}
        people={[{ id: "5", login: "demo", name: "Marc Demo" }, { id: "2", login: "admin", name: "Mitchell Admin" }]}
        tagNames={["Design", "Bug"]}
        onClose={ctx.close}
        onError={setMsg}
        focusToken={ctx.focusToken}
        submit={async (name) => (name.includes("fail") ? { ok: false, message: "That stage isn't one of this project's" } : { ok: true, id: String(Date.now()), events: (column as Col).stage.hasTemplate ? ["stage_template"] : [] })}
        onAdded={(id, events) => setMsg(`Added ${id}${events.length ? `: ${eventsToast(events, column.label, "Joel Willis", "Added in")}` : ""}`)}
        onEdit={(id) => setMsg(`Opens ${id} in the side panel`)}
      />
    ),
    columnBadge: (column) => <ColumnCue hasTemplate={(column as Col).stage.hasTemplate} rates={(column as Col).stage.rates} templateName="Project: Request Acknowledgment" />,
    noColumns: <p className="p-6 text-muted-foreground">This project has no stages yet. Ask a project manager to add them.</p>,
    empty: (openAdd) =>
      empty ? (
        <div className="absolute inset-x-0 top-1/3 mx-auto max-w-md rounded-lg bg-card/95 p-6 text-center shadow-sm">
          <p className="font-semibold">No task found. Let's create one!</p>
          <button className="mt-4 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" onClick={openAdd}>
            Add a task in New
          </button>
        </div>
      ) : null,
    keys: { done: (t) => openCardState(t.id) },
  };
  return (
    <div className="flex h-[640px] flex-col overflow-hidden rounded-lg border">
      <Board source={source} searchRef={searchRef} onError={setMsg} onHelp={() => {}} newSignal={0} onOpen={(id) => setMsg(`Opens ${id}`)} onOrder={() => {}} />
      {msg && <p className="border-t bg-foreground px-3 py-2 text-sm text-background">{msg}</p>}
    </div>
  );
}

const PROJECT: ProjectRowData = {
  id: "1",
  label: "Office Design",
  partner_name: "Joel Willis",
  privacy_visibility: "portal",
  project_tag_ids: ["5"],
  last_update_status: "on_track",
  last_update_name: "Weekly review",
  last_update_author: "Marc Demo",
  last_update_date: new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10),
  last_update_progress: 50,
  task_count: 27,
  closed_task_count: 5,
  open_task_count: 22,
  late_task_count: 3,
  my_open_task_count: 1,
  label_tasks_local: "Tasks",
  allow_milestones: true,
  milestone_count: 3,
  milestone_reached_count: 1,
  milestone_late: false,
  next_milestone_name: "Second Phase",
  next_milestone_deadline: "2028-02-15",
  date_start: "2026-09-26",
  date: new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10),
  user_id: 5,
  team_ids: [2, 5, 7],
  rating_avg: 3.7,
  rating_count: 3,
  remaining_hours: -184.5,
  allow_timesheets: true,
  is_favorite: true,
};
const PLOOKUPS: ProjectLookups = { nameById: NAMES, tagById: new Map([["5", { label: "External", color: 1 }]]) };
const PROJECTS: ProjectRowData[] = [
  PROJECT,
  { ...PROJECT, id: "13", label: "AGR - S00035 - Acme Corporation - Sales Order", partner_name: "Acme Corporation", project_tag_ids: [], last_update_status: "to_define", last_update_name: null, task_count: 14, closed_task_count: 3, open_task_count: 11, late_task_count: 0, my_open_task_count: 9, milestone_late: true, rating_count: 1, rating_avg: 5, date: "2027-01-04", date_start: "2026-11-09", user_id: 2 },
  { ...PROJECT, id: "3", label: "Renovations", partner_name: null, last_update_status: "done", task_count: 5, closed_task_count: 2, open_task_count: 3, late_task_count: 0, allow_milestones: false, date: new Date(Date.now() - 9 * 86_400_000).toISOString().slice(0, 10), rating_count: 0, user_id: 2 },
  { ...PROJECT, id: "12", label: "After-Sales Services", partner_name: null, privacy_visibility: "followers", project_tag_ids: [], last_update_status: "at_risk", label_tasks_local: "Services", task_count: 3, closed_task_count: 0, open_task_count: 3, late_task_count: 0, allow_milestones: false, date: null, date_start: null, user_id: null, team_ids: [], is_favorite: false, rating_count: 0, remaining_hours: 141 },
];

export function ProjectGallery() {
  return (
    <>
      <h1 className="mt-10 mb-1 text-2xl font-semibold" id="project">
        Project (P01): components
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">The shared board with a project source, the card, the state menu, the column cues, the quick add and the overview rows. Sample data only.</p>

      <section className="mb-10" id="board">
        <h2 className="text-lg font-semibold">Shared board (project source)</h2>
        <p className="mb-2 text-sm text-muted-foreground">
          Drag a card to another column (the toast says what the customer will get: Q-B6); the envelope on New and the smiley on Done; Cancelled folded; + opens the quick add (try a title with "fail" for a refusal); arrows walk the cards, D opens the state menu. To-do's board runs on the same component (checked on /todo).
        </p>
        <BoardDemo />
      </section>
      <section className="mb-10">
        <h2 className="text-lg font-semibold">Board states</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 text-sm text-muted-foreground">Empty with the default filters</p>
            <BoardDemo empty />
          </div>
          <div>
            <p className="mb-1 text-sm text-muted-foreground">A project with no stages</p>
            <BoardDemo noStages />
          </div>
        </div>
      </section>
      <section className="mb-10" id="task-card">
        <h2 className="text-lg font-semibold">Task card</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((c) => (
            <div key={c.task.id}>
              <p className="mb-1 text-xs text-muted-foreground">{c.title}</p>
              <TaskCard task={c.task} lookups={LOOKUPS} onState={() => {}} onPriority={() => {}} onColour={() => {}} />
            </div>
          ))}
        </div>
      </section>
      <section className="mb-10" id="state-menu">
        <h2 className="text-lg font-semibold">State button and menu</h2>
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex flex-col gap-2">
            {MENU_STATES.concat(["04_waiting_normal"]).map((s) => (
              <div key={s} className="flex items-center gap-2 text-sm">
                <TaskStateButton state={s} onPick={() => {}} /> {stateWord(s)}
              </div>
            ))}
          </div>
          <StateMenuPreview state="02_changes_requested" />
          <TaskStateButton state="02_changes_requested" labelled onPick={() => {}} />
        </div>
      </section>
      <section className="mb-10" id="area-switcher">
        <h2 className="text-lg font-semibold">Area switcher</h2>
        <p className="mb-2 text-sm text-muted-foreground">One dropdown just before New, naming the current area; opening it lists the other areas (Project users only). Enter or a click opens, arrows move, Esc closes.</p>
        <div className="flex flex-wrap items-center gap-6">
          <span className="flex items-center gap-2 rounded-md border px-3 py-2">
            <AreaSwitcher current="project" show /> <span className="text-sm text-muted-foreground">on Project screens</span>
          </span>
          <span className="flex items-center gap-2 rounded-md border px-3 py-2">
            <AreaSwitcher current="todo" show /> <span className="text-sm text-muted-foreground">on To-do screens</span>
          </span>
          <span className="flex items-center gap-2 rounded-md border px-3 py-2">
            <AreaSwitcher current="project" show phone /> <span className="text-sm text-muted-foreground">phone (44 px)</span>
          </span>
        </div>
      </section>
      <section className="mb-10" id="column-cues">
        <h2 className="text-lg font-semibold">Column cues (Q-B6)</h2>
        <div className="flex gap-6 text-sm">
          <span className="flex items-center gap-1 font-semibold">New <ColumnCue hasTemplate templateName="Project: Request Acknowledgment" /></span>
          <span className="flex items-center gap-1 font-semibold">Done <ColumnCue rates /></span>
          <span className="flex items-center gap-1 font-semibold">In Progress <ColumnCue /></span>
        </div>
      </section>
      <section className="mb-10" id="ratings">
        <h2 className="text-lg font-semibold">Customer ratings (P03)</h2>
        <p className="mb-2 text-sm text-muted-foreground">The card smiley (a rating stage with answered ratings): Happy, Neutral, Unhappy. The task's ratings list: answered with a comment, an open request, empty, loading, a long comment.</p>
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
            <CardRating avg={5} /> 5 <CardRating avg={3} /> 3 <CardRating avg={1} /> 1
          </div>
          <div className="w-80 rounded-md border">
            <RatingList rows={RATINGS} />
          </div>
          <div className="w-60 rounded-md border">
            <RatingList rows={[]} />
          </div>
          <div className="w-60 rounded-md border">
            <RatingList rows={[]} loading />
          </div>
        </div>
      </section>
      <section className="mb-10" id="projects">
        <h2 className="text-lg font-semibold">Projects overview rows</h2>
        <p className="mb-2 text-sm text-muted-foreground">On track with late tasks; a late milestone without a status; ended with open tasks; no manager, no dates. The chevron opens "at a glance".</p>
        <div className="overflow-x-auto rounded-lg border">
          <div className={cn(GRID, "border-b px-3 py-2 text-sm font-medium text-muted-foreground")}>
            <span />
            <span>Project</span>
            <span>Status</span>
            <span>Progress</span>
            <span>Open</span>
            <span>Milestones</span>
            <span>Dates</span>
            <span>Team</span>
            <span />
          </div>
          {PROJECTS.map((p) => (
            <ProjectRow key={p.id} p={p} lookups={PLOOKUPS} phone={false} onStar={() => {}} to="#" />
          ))}
        </div>
        <p className="mt-4 mb-1 text-sm text-muted-foreground">Phone (390 px)</p>
        <div className="w-[390px] rounded-lg border">
          {PROJECTS.slice(0, 2).map((p) => (
            <ProjectRow key={p.id} p={p} lookups={PLOOKUPS} phone onStar={() => {}} to="#" />
          ))}
        </div>
      </section>
    </>
  );
}
