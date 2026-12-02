import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plainError } from "@/lib/errors";
import { useToast } from "@/components/Toast";
import { KeysHelp } from "@/components/Overlays";
import { Board } from "@/components/board/Board";
import type { BoardColumn, BoardSource } from "@/components/board/types";
import { TaskQuickAdd } from "@/components/task/TaskQuickAdd";
import { ProjectShell } from "@/components/project/ProjectShell";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { ActivityHub } from "@/components/activities/ActivityHub";
import type { Lookups } from "@/components/TodoCard";
import { WorkCard } from "@/components/work/WorkCard";
import { WorkList, type SortKey } from "@/components/work/WorkList";
import { WorkPanels } from "@/components/work/WorkPanels";
import { ProjectPicker } from "@/components/work/ProjectPicker";
import { ViewSwitch, WorkToolbar } from "@/components/work/WorkToolbar";
import { useCardLookups } from "@/lib/useCardLookups";
import { useMyColumns, type MyColumn } from "@/lib/useMyColumns";
import { addTask, moveMyCard, workKeys, workTaskActions, workTodoActions } from "@/lib/cardActions";
import { stageName } from "@/lib/columns";
import { stateSegments } from "@/lib/task";
import { eventsToast } from "@/lib/project";
import { WORK_DEFAULT, groupCards, isPristine, lastProject, rememberProject, workWhere, type WorkFilters, type WorkGroup } from "@/lib/workCards";
import { MY_TASKS, newTaskPath, taskPath, workPanelPath, workPath, type WorkView } from "@/lib/routes";
import type { Stages, WorkCards } from "../vantage.gen";
import { useDb } from "../db";

type Col = BoardColumn<WorkCards> & { stage?: Stages };
type From = { view?: WorkView };

type PageProps = { uid: number; view: WorkView; panel?: "task" | "todo"; onSignedOut: () => void };

export const MyTasks = observer((p: PageProps) => (
  <ActivityHub uid={p.uid}>
    <TagsProvider uid={p.uid}>
      <MyTasksCore {...p} />
    </TagsProvider>
  </ActivityHub>
));

// My Tasks (/project/my-tasks, P04, mockups/my-tasks-board.approved.png): my personal columns
// (the To-do board's own) holding my to-dos and my project tasks together, in Odoo's project
// order; the kind chips, filters and group by; a card's panel over it (a task in the task side
// panel, a to-do in the to-do panel). Also the list (/project/my-tasks/list).
// Spec: agents/chunks/P04-my-tasks/notes/my-tasks-board.md, move-in-my-columns.md,
// quick-add-my-tasks.md.
const MyTasksCore = observer(({ uid, view: routeView, panel: panelKind, onSignedOut }: PageProps) => {
  const db = useDb();
  const navigate = useNavigate();
  const location = useLocation();
  const { id: routeId } = useParams();
  const panelId = panelKind ? routeId : undefined;
  // Over a panel the page keeps the view it was opened from.
  const view: WorkView = panelId ? ((location.state as From | null)?.view ?? "board") : routeView;
  const searchRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>();
  const [help, setHelp] = useState(false);
  const [filters, setFilters] = useState<WorkFilters>(WORK_DEFAULT);
  const [group, setGroup] = useState<WorkGroup>("stage");
  const [sort, setSort] = useState<[SortKey, "asc" | "desc"]>(["my_rank", "asc"]);
  const [newSignal, setNewSignal] = useState(0);
  const [order, setOrder] = useState<string[]>([]);
  const onOrder = useCallback((ids: string[]) => setOrder(ids), []);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  // A to-do just ticked done stays where it is (dimmed) until the filters change (To-do's rule).
  const [kept, setKept] = useState<{ key: string; ids: Set<string> }>({ key: "", ids: new Set() });
  const filterKey = JSON.stringify(filters);
  const keptIds = kept.key === filterKey ? kept.ids : new Set<string>();

  const look = useCardLookups();
  const stages = useCollection(db.stages.sort("sequence", "asc"));
  const cards = useCollection(db.work_cards.where(workWhere("my", filters)).sort(view === "list" ? sort[0] : "my_rank", view === "list" ? sort[1] : "asc"));
  const showClosed = filters.closed;
  const lookups: Lookups = {
    stages: stages.items,
    tagById: look.tagById,
    nameById: look.nameById,
    activityById: look.activityById,
    sharedBy: look.sharedBy,
    showClosed,
    onError: setError,
    freshIds: fresh,
    keep: (id) => setKept((k) => ({ key: filterKey, ids: new Set([...(k.key === filterKey ? k.ids : []), id]) })),
  };
  const items = cards.items;
  const top = (list: WorkCards[]) => [...list.filter((t) => fresh.has(t.id)), ...list.filter((t) => !fresh.has(t.id))];
  // Kept cards the server no longer sends (a done to-do under Open), read from the client's cache.
  const withKept = (list: WorkCards[], stageId?: string) => {
    const out = [...list];
    for (const id of keptIds) {
      if (out.some((c) => c.id === id)) continue;
      const c = db.work_cards.ref(id).value;
      if (c && (stageId === undefined || String(c.my_stage_id) === stageId)) out.push(c);
    }
    return out;
  };

  // Columns: my personal columns, or the groups (no drag between groups: Q-M2's rule here too).
  // The list is grouped by my columns (my-tasks-board.md "Views").
  const shownGroup: WorkGroup = view === "list" ? "stage" : group;
  const byStage = shownGroup === "stage";
  const columns: Col[] = byStage
    ? stages.items.map((s) => ({
        key: s.id,
        label: stageName(s),
        fold: s.fold === true,
        cards: top(withKept(items.filter((c) => String(c.my_stage_id) === s.id), s.id)),
        canAdd: true,
        droppable: true,
        remember: true,
        stage: s,
      }))
    : groupCards(items, shownGroup, look.nameById).map((g) => ({ key: g.key, label: g.label, fold: false, cards: g.cards, canAdd: false, droppable: false, remember: false }));
  const mine = useMyColumns(columns as MyColumn[], byStage, setError);
  const stageCols = columns.filter((c) => c.stage);
  const findCard = (id: string) => items.find((c) => c.id === id) ?? db.work_cards.ref(id).value ?? undefined;
  const actionsFor = (c: WorkCards) => ({ todo: workTodoActions(db, c), task: workTaskActions(db, c) });

  const open = (id: string, opts?: { focus?: boolean }) => {
    const c = findCard(id);
    navigate(workPanelPath("my", c?.kind === "todo" ? "todo" : "task", id), { state: { view, focus: opts?.focus } });
  };
  const closePanel = () => navigate(workPath("my", view));
  // Both kinds move through the card's own move_my_card (Q-M1: a task keeps its project's order).
  const move = (card: WorkCards, stageId: string, afterId?: string) => moveMyCard(card, Number(stageId), showClosed, afterId ? Number(afterId) : undefined);
  const counts = {
    tasks: filters.tasks ? items.filter((c) => c.kind === "task").length : undefined,
    todos: filters.todos ? items.filter((c) => c.kind === "todo").length : undefined,
  };
  const loaded = (s: string) => s === "complete" || s === "partial";
  const loading = !(loaded(stages.loadState) && loaded(cards.loadState));
  const pristine = isPristine(filters);

  const source: BoardSource<WorkCards> = {
    columns,
    loading,
    noun: "to-do or task",
    // The To-do board's fold key: the same columns fold on both boards (as Odoo).
    foldKey: uid,
    segments: (column) => stateSegments(column.cards),
    findCard,
    move: async (card, column, afterId) => {
      const c = column as Col;
      return c.stage ? move(card, c.stage.id, afterId) : { ok: true };
    },
    renderCard: (c, ctx) => {
      const a = actionsFor(c);
      return (
        <WorkCard
          card={c}
          lookups={lookups}
          todo={a.todo}
          task={a.task}
          stageId={byStage ? (ctx.column as Col).stage?.id : undefined}
          focused={ctx.focused}
          onFocusCard={ctx.onFocusCard}
          onOpen={ctx.onOpen}
          onDropAfter={ctx.onDropAfter}
          onFullPage={() => navigate(taskPath(c.id))}
        />
      );
    },
    renderQuickAdd: (column, ctx) => {
      const c = column as Col;
      if (!c.stage) return null;
      return (
        <MyQuickAdd
          stage={c.stage}
          tasksOnly={filters.tasks && !filters.todos}
          people={look.people}
          tagNames={look.tagNames}
          focusToken={ctx.focusToken}
          onClose={ctx.close}
          onError={setError}
          onArrowDown={ctx.onArrowDown}
          onAdded={(id) => setFresh((f) => new Set(f).add(id))}
          onEdit={(kind, id) => navigate(workPanelPath("my", kind, id), { state: { view, focus: true } })}
        />
      );
    },
    columnTitle: (column) => mine.parts.columnTitle(column.key),
    columnMenu: (column, onFold) => mine.parts.columnMenu(column.key, onFold),
    headerDrag: (column) => mine.parts.headerDrag(column.key),
    onDragEnd: mine.parts.onDragEnd,
    boardEnd: mine.parts.boardEnd,
    pillsEnd: mine.parts.pillsEnd,
    beforeBoard: mine.parts.beforeBoard,
    noColumns: byStage ? <p className="p-6 text-muted-foreground">Setting up your columns…</p> : undefined,
    empty: (openAdd) =>
      !loading && items.length === 0 && pristine ? (
        <div className="absolute inset-x-0 top-1/3 mx-auto max-w-md rounded-lg bg-card/95 p-6 text-center shadow-sm">
          <p className="font-semibold">No task found. Let's create one!</p>
          <p className="mt-2 text-sm text-muted-foreground">Organise your to-dos and tasks across your columns.</p>
          <Button className="mt-4" onClick={openAdd}>
            <Plus className="size-4" /> New
          </Button>
        </div>
      ) : null,
    keys: {
      escape: mine.parts.escape,
      ...workKeys(actionsFor, setError),
      shiftMove: byStage
        ? (c, dir, column) => {
            const at = stageCols.findIndex((x) => x.key === column.key);
            const next = stageCols[at + dir];
            if (next?.stage) void move(c, next.stage.id).then((out) => !out.ok && setError(out.error?.message));
          }
        : undefined,
    },
  };

  async function newOnPage() {
    // P02's blank task page, in the last project used here (else the first I may use).
    const last = lastProject();
    if (last) return navigate(newTaskPath(last));
    const first = (await db.projects.sort("rank", "asc").window(0, 1).whenLoaded()).items[0];
    if (first) navigate(newTaskPath(first.id));
    else setError("There is no project to add a task to");
  }

  const panelCard = panelId ? findCard(panelId) : undefined;
  const listGroups = stageCols.map((c) => ({ key: c.key, label: c.label, cards: c.cards }));
  const columnName = (id: number | null | undefined) => stageName(stages.items.find((s) => s.id === String(id)));

  return (
    <WorkPanels page="my" view={view} panelKind={panelKind} panelId={panelId} uid={uid} order={order} projectName={panelCard?.project_name ?? ""} onOpenId={(id) => open(id)} onClose={closePanel}>
      <ProjectShell
        uid={uid}
        onNew={() => (view === "board" ? setNewSignal((n) => n + 1) : navigate(MY_TASKS))}
        onNewPage={() => void newOnPage()}
        search={filters.search}
        onSearch={(v) => setFilters((f) => ({ ...f, search: v }))}
        searchPlaceholder="Search my tasks…"
        searchRef={searchRef}
        extras={
          <ViewSwitch
            views={[
              { key: "board", label: "Board" },
              { key: "list", label: "List" },
            ]}
            current={view}
            onPick={(v) => navigate(workPath("my", v as WorkView))}
          />
        }
        error={error}
        onDismiss={() => setError(undefined)}
        onSignedOut={onSignedOut}
      >
        <WorkToolbar
          page="my"
          filters={filters}
          onFilters={setFilters}
          group={shownGroup}
          groups={view === "list" ? ["stage"] : ["stage", "project", "priority", "deadline"]}
          onGroup={setGroup}
          counts={counts}
        />
        {view === "board" ? (
          <Board source={source} searchRef={searchRef} onError={setError} onHelp={() => setHelp(true)} newSignal={newSignal} onOpen={open} onOrder={onOrder} onAdded={(_, id) => setFresh((f) => new Set(f).add(id))} show={mine.showCol} />
        ) : (
          <WorkList
            groups={listGroups}
            grouped
            lookups={lookups}
            actionsFor={actionsFor}
            onOpen={(c) => open(c.id)}
            sort={sort}
            onSort={setSort}
            columnName={columnName}
            empty={!loading && items.length === 0 ? <p className="p-6 text-center text-muted-foreground">{pristine ? "No task found. Let's create one!" : "No task matches these filters"}</p> : undefined}
          />
        )}
        {mine.dialogs}
        <KeysHelp open={help} onClose={() => setHelp(false)} />
      </ProjectShell>
    </WorkPanels>
  );
});

// A column's quick add on My Tasks (quick-add-my-tasks.md): the task quick add with the
// "To-do / project" picker beside the title. A to-do goes through To-do's quick_add into this
// column; a project task through quick_add_task in the project's first stage, with me assigned in
// this column. With only "Project tasks" on, the picker starts on the last project used here.
const MyQuickAdd = observer(
  ({
    stage,
    tasksOnly,
    people,
    tagNames,
    focusToken,
    onClose,
    onError,
    onArrowDown,
    onAdded,
    onEdit,
  }: {
    stage: Stages;
    tasksOnly: boolean;
    people: Parameters<typeof TaskQuickAdd>[0]["people"];
    tagNames: string[];
    focusToken: number;
    onClose: () => void;
    onError: (m: string) => void;
    onArrowDown: () => void;
    onAdded: (id: string) => void;
    onEdit: (kind: "todo" | "task", id: string) => void;
  }) => {
    const db = useDb();
    const projects = useCollection(db.projects.sort("rank", "asc"));
    const usable = projects.items.filter((p) => p.first_stage_id != null).map((p) => ({ id: p.id, label: p.label ?? "", favorite: p.is_favorite === true }));
    const [choice, setChoice] = useState<string>(() => (tasksOnly && lastProject()) || "todo");
    const toast = useToast();
    return (
      <TaskQuickAdd
        column={stageName(stage)}
        label={choice === "todo" ? "To-do Title" : "Task Title"}
        assignees={false}
        picker={
          <ProjectPicker
            value={choice}
            projects={usable}
            onChange={(v) => {
              setChoice(v);
              if (v !== "todo") rememberProject(v);
            }}
          />
        }
        people={people}
        tagNames={tagNames}
        focusToken={focusToken}
        onClose={onClose}
        onError={onError}
        onArrowDown={onArrowDown}
        onAdded={(id, events) => {
          onAdded(id);
          const words = eventsToast(events, usable.find((x) => x.id === choice)?.label ?? "the project", undefined, "Added to");
          if (words) toast(words);
        }}
        onEdit={(id) => onEdit(choice === "todo" ? "todo" : "task", id)}
        submit={async (name) => {
          if (choice !== "todo") return addTask(db, { project_id: Number(choice), personal_stage_id: Number(stage.id), name });
          // My Tasks' quick create has an Assignees field (me): Odoo stamps date_assign (to-do 257).
          const run = db.run.quick_add.start({ name, stage_id: Number(stage.id), assign_date: true });
          const out = await run.done;
          if (!out.ok) return { ok: false, message: plainError(run.error?.message, "Could not add the to-do") };
          return { ok: true, id: String((out.value as { id?: number | string } | undefined)?.id ?? ""), events: [] };
        }}
      />
    );
  },
);
