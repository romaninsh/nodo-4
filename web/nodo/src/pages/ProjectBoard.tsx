import { Suspense, lazy, useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { Star, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { plainError } from "@/lib/errors";
import { useMedia } from "@/lib/useMedia";
import { deadlineGroup } from "@/lib/filters";
import { Avatar } from "@/components/Avatar";
import { colleaguePeople } from "@/lib/people";
import { PROJECT_DEFAULT, eventsToast, nextOccurrenceText, projectDates, projectWhere, statusOf, type ProjectFilters } from "@/lib/project";
import { PRIORITY_GROUPS, stateLabel as stateWord, stateSegments } from "@/lib/task";
import { addTask } from "@/lib/cardActions";
import { relativeTime } from "@/lib/projectTime";
import { PROJECT_HOME, newTaskPath, projectAboutPath, projectPath, projectTaskPanelPath } from "@/lib/routes";
import { ActivityHub } from "@/components/activities/ActivityHub";
import { useToast } from "@/components/Toast";
import { useFavorite } from "@/lib/useFavorite";
import { KeysHelp } from "@/components/Overlays";
import { Board } from "@/components/board/Board";
import type { BoardColumn, BoardSource } from "@/components/board/types";
import { openCardColours } from "@/components/board/cardParts";
import { TaskCard, type TaskCardLookups } from "@/components/task/TaskCard";
import { TaskQuickAdd } from "@/components/task/TaskQuickAdd";
import { ColumnCue } from "@/components/task/ColumnCue";
import { useProjectColumns } from "@/lib/useProjectColumns";
import { openCardState } from "@/components/task/TaskStateButton";
import { ProjectShell } from "@/components/project/ProjectShell";
import { TagsProvider } from "@/components/tags/TagsProvider";
import { toTagOption } from "@/components/tags/useTagOptions";
import type { WorkCards, ProjectColumns } from "../vantage.gen";
import { useDb } from "../db";

// The side panel (and its editor) loads only when a card is opened.
const TaskPanel = lazy(() => import("@/components/task/TaskPanel").then((m) => ({ default: m.TaskPanel })));

type Group = "stage" | "priority" | "deadline";
type TaskColumn = BoardColumn<WorkCards> & { stage?: ProjectColumns; priority?: string };
const CHIPS: { key: keyof ProjectFilters; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "mine", label: "My Tasks" },
  { key: "unassigned", label: "Unassigned" },
  { key: "starred", label: "Starred" },
  { key: "late", label: "Late" },
  { key: "closed", label: "Closed" },
];

export const ProjectBoard = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => (
  // P05: the task panel's chatter plans and changes activities (the activity dialogs).
  <ActivityHub uid={uid}>
    <TagsProvider uid={uid}>
      <ProjectBoardCore uid={uid} onSignedOut={onSignedOut} />
    </TagsProvider>
  </ActivityHub>
));

// A project's board (/project/:projectId, P01, mockups/project-board.html): the header strip,
// filter chips and group by, the project's stages as columns on the shared Board, Odoo's card
// order from the server, the side panel at /project/:projectId/task/:taskId.
const ProjectBoardCore = observer(({ uid, onSignedOut }: { uid: number; onSignedOut: () => void }) => {
  const { projectId = "0", taskId } = useParams();
  const db = useDb();
  const navigate = useNavigate();
  const toast = useToast();
  const phone = useMedia("(max-width: 767px)");
  const searchRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>();
  const [help, setHelp] = useState(false);
  const [filters, setFilters] = useState<ProjectFilters>(PROJECT_DEFAULT);
  const [group, setGroup] = useState<Group>("stage");
  const [newSignal, setNewSignal] = useState(0);
  const [order, setOrder] = useState<string[]>([]);
  const onOrder = useCallback((ids: string[]) => setOrder(ids), []);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  const projectRef = useMemo(() => db.projects.ref(projectId), [db, projectId]);
  const project = useRecord(projectRef).value;
  const stages = useCollection(db.project_columns.where({ project_id: Number(projectId), active: true }).sort("rank", "asc"));
  const tasks = useCollection(db.work_cards.where(projectWhere(projectId, filters)).sort("my_rank", "asc"));
  const people = useCollection(db.people.sort("login", "asc"));
  const tags = useCollection(db.tags.sort("name_local", "asc"));
  const lookups: TaskCardLookups = {
    tagById: new Map(tags.items.map((t) => [t.id, toTagOption(t)] as const)),
    nameById: new Map(people.items.map((p) => [p.id, p["partner.name"]] as const)),
    freshIds: fresh,
  };
  const colleagues = colleaguePeople(people.items);
  const loaded = (s: string) => s === "complete" || s === "partial";
  const loading = !(loaded(stages.loadState) && loaded(tasks.loadState));

  // Columns: the project's stages (Odoo's order), or the priority / deadline groups.
  const columns: TaskColumn[] = [];
  const items = tasks.items;
  const top = (cards: WorkCards[]) => [...cards.filter((t) => fresh.has(t.id)), ...cards.filter((t) => !fresh.has(t.id))];
  if (group === "stage") {
    for (const s of stages.items) {
      const cards = items.filter((t) => String(t.stage_id) === String(s.type_id));
      columns.push({ key: String(s.type_id), label: s.name_local ?? s.label ?? "", fold: s.fold === true, cards: top(cards), canAdd: true, droppable: true, remember: true, stage: s });
    }
  } else if (group === "priority") {
    for (const g of PRIORITY_GROUPS) {
      const cards = items.filter((t) => (t.priority ?? "0") === g.value);
      if (cards.length) columns.push({ key: `p${g.value}`, label: g.label, fold: false, cards, canAdd: false, droppable: true, remember: false, priority: g.value });
    }
  } else {
    const by = new Map<string, TaskColumn>();
    for (const t of items) {
      const g = deadlineGroup(t.date_deadline, "month");
      const c = by.get(g.key) ?? { key: g.key, label: g.label, fold: false, cards: [], canAdd: false, droppable: false, remember: false };
      c.cards.push(t);
      by.set(g.key, c);
    }
    [...by.values()].sort((a, b) => a.key.localeCompare(b.key)).forEach((c) => columns.push(c));
  }
  const stageCols = columns.filter((c) => c.stage);
  const findCard = (id: string) => items.find((t) => t.id === id);
  // P07: the column tools (project managers: add, rename, Edit, move, delete / archive; everyone:
  // Fold), from the session's verdict on my own people row.
  const manage = people.items.find((p) => p.id === String(uid))?.can_manage_columns === true;
  const cols = useProjectColumns(projectId, project?.label ?? "", stageCols, group === "stage", manage, setError);

  // A card's own action (row actions of `work_cards`, P01 review #4): run it, say a refusal in
  // words. Returns the body's answer.
  async function act<K extends keyof WorkCards["$run"]>(id: string, name: K, args: Parameters<WorkCards["$run"][K]["start"]>[0]): Promise<{ ok: boolean; value?: unknown; error?: { message: string } }> {
    const t = findCard(id) ?? (await db.work_cards.ref(id).load());
    if (!t) {
      setError("This task isn't available any more");
      return { ok: false, error: { message: "This task isn't available any more" } };
    }
    const run = (t.$run[name] as { start: (a: unknown) => { done: Promise<{ ok: boolean; value?: unknown }>; error?: { message?: string } } }).start(args);
    const out = await run.done;
    if (!out.ok) {
      const message = plainError(run.error?.message, "That didn't work");
      setError(message);
      return { ok: false, error: { message } };
    }
    return out;
  }
  async function moveTo(card: WorkCards, stage: ProjectColumns, afterId?: string) {
    const out = await act(card.id, "move_task", { stage_id: Number(stage.type_id), after_id: afterId ? Number(afterId) : undefined, include_closed: filters.closed });
    if (out.ok) {
      const v = out.value as { events?: string[] } | undefined;
      const words = eventsToast(v?.events, stage.name_local ?? stage.label ?? "", card.partner_name);
      if (words) toast(words);
    }
    return out;
  }

  // The state menu; closing a repeating task says when the next one is due (the user's Q-R2:
  // a message, the new card appears in the first column, nothing opens).
  async function setState(id: string, state: string) {
    const out = await act(id, "set_task_state", { state });
    if (!out.ok) return;
    const next = (out.value as { next?: { deadline?: string | null } | null } | undefined)?.next;
    if (next) toast(nextOccurrenceText(stateWord(state), next.deadline, stageCols[0]?.label));
  }

  // The card's ⋮ Duplicate (P02): the task form's own action (duplicate_task runs on `tasks`),
  // then the copy opens in the side panel (land on new entities).
  async function duplicate(id: string) {
    const task = await db.tasks.ref(id).load();
    if (!task) return setError("This task isn't available any more");
    const run = task.$run.duplicate_task.start({} as never);
    const out = await run.done;
    if (!out.ok) return setError(plainError(run.error?.message, "That didn't work"));
    const copy = String((out.value as { id: number | string }).id);
    setFresh((f) => new Set(f).add(copy));
    toast("Copied.");
    navigate(projectTaskPanelPath(projectId, copy));
  }

  const source: BoardSource<WorkCards> = {
    columns,
    loading,
    noun: "task",
    foldKey: `project.${projectId}.${uid}`,
    segments: (column) => stateSegments(column.cards),
    findCard,
    move: async (card, column, afterId) => {
      const c = column as TaskColumn;
      if (c.stage) return moveTo(card, c.stage, afterId);
      if (c.priority !== undefined) return act(card.id, "set_task_priority", { priority: c.priority!, exact: true });
      return { ok: true };
    },
    renderCard: (t, ctx) => (
      <TaskCard
        task={t}
        lookups={lookups}
        focused={ctx.focused}
        onFocusCard={ctx.onFocusCard}
        onOpen={ctx.onOpen}
        onDropAfter={ctx.onDropAfter}
        onState={(s) => void setState(t.id, s)}
        onPriority={(star) => void act(t.id, "set_task_priority", { priority: String(star) })}
        onColour={(color) => void act(t.id, "set_task_color", { color })}
        onDuplicate={() => void duplicate(t.id)}
      />
    ),
    renderQuickAdd: (column, ctx) => {
      const c = column as TaskColumn;
      if (!c.stage) return null;
      return (
        <TaskQuickAdd
          column={column.label}
          people={colleagues}
          tagNames={tags.items.map((x) => x.name_local ?? x.label ?? "")}
          focusToken={ctx.focusToken}
          onClose={ctx.close}
          onError={setError}
          onArrowDown={ctx.onArrowDown}
          onEdit={ctx.onEdit}
          onAdded={(id, events) => {
            setFresh((f) => new Set(f).add(id));
            const words = eventsToast(events, column.label, project?.partner_name, "Added in");
            if (words) toast(words);
          }}
          submit={(name, userIds) => addTask(db, { project_id: Number(projectId), stage_id: Number(c.stage!.type_id), name, user_ids: userIds })}
        />
      );
    },
    columnBadge: (column) => {
      const c = column as TaskColumn;
      return c.stage ? <ColumnCue hasTemplate={c.stage.has_template} rates={c.stage.rates} templateName={c.stage.template_name} /> : null;
    },
    columnTitle: (column) => cols.parts.columnTitle(column.key),
    columnMenu: (column, onFold) => cols.parts.columnMenu(column.key, onFold),
    headerDrag: (column) => cols.parts.headerDrag(column.key),
    onDragEnd: cols.parts.onDragEnd,
    boardEnd: cols.parts.boardEnd,
    pillsEnd: cols.parts.pillsEnd,
    beforeBoard: cols.parts.beforeBoard,
    // P07 (mockups §4): a project made elsewhere with no columns.
    noColumns:
      group === "stage" ? (
        <div className="m-6 max-w-md rounded-lg border border-dashed p-6 text-center">
          <p className="font-semibold">This project has no columns yet.</p>
          {manage ? (
            cols.addOpen ? (
              <div className="mt-4 flex justify-center">{cols.parts.boardEnd}</div>
            ) : (
              <button className="mt-4 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" onClick={cols.openAdd}>
                + Add the first column
              </button>
            )
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Ask a project manager to add them.</p>
          )}
        </div>
      ) : undefined,
    empty: (openAdd) =>
      !loading && items.length === 0 && JSON.stringify(filters) === JSON.stringify(PROJECT_DEFAULT) && stageCols.length > 0 ? (
        <div className="absolute inset-x-0 top-1/3 mx-auto max-w-md rounded-lg bg-card/95 p-6 text-center shadow-sm">
          <p className="font-semibold">No task found. Let's create one!</p>
          <button className="mt-4 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" onClick={openAdd}>
            Add a task in {stageCols.find((c) => !c.fold)?.label ?? stageCols[0]?.label}
          </button>
        </div>
      ) : null,
    keys: {
      escape: cols.parts.escape,
      // The user's Q-B8: D opens the state menu (Done is a stage and a state in Odoo).
      done: (t) => openCardState(t.id),
      priority: (t, k) => void act(t.id, "set_task_priority", { priority: k, exact: true }),
      colour: (t) => openCardColours(t.id),
      shiftMove:
        group === "stage"
          ? (t, dir, column) => {
              const at = stageCols.findIndex((c) => c.key === column.key);
              const next = stageCols[at + dir];
              if (next?.stage) void moveTo(t, next.stage);
            }
          : undefined,
    },
  };

  const openTask = (id: string) => navigate(projectTaskPanelPath(projectId, id));
  const status = statusOf(project?.last_update_status);
  const dates = project ? projectDates(project.date_start, project.date, Number(project.open_task_count ?? 0)) : undefined;
  const { favorite, toggle: star } = useFavorite(project, setError);

  return (
    <ProjectShell
      uid={uid}
      onNew={() => setNewSignal((n) => n + 1)}
      onNewPage={() => navigate(newTaskPath(projectId))}
      title={
        <>
          <Link to={PROJECT_HOME} className="text-sm font-normal text-muted-foreground hover:underline">
            Projects /
          </Link>
          {/* P05 (Q-H1): the project's name opens its page (details and discussion). */}
          <Link to={projectAboutPath(projectId)} className="truncate hover:underline" title="About this project">
            {project?.label ?? "…"}
          </Link>
        </>
      }
      search={filters.title}
      onSearch={(v) => setFilters((f) => ({ ...f, title: v }))}
      searchPlaceholder="Search tasks…"
      searchRef={searchRef}
      error={error}
      onDismiss={() => setError(undefined)}
      onSignedOut={onSignedOut}
    >
      {project && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-3 py-2 text-sm" aria-label="Project">
          <button type="button" onClick={() => void star()} aria-pressed={favorite} aria-label={favorite ? "Remove from favourites" : "Add to favourites"}>
            <Star className={cn("size-5", favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
          </button>
          {project.partner_name && (
            <span className="flex items-center gap-1">
              <User className="size-4 text-muted-foreground" /> {project.partner_name}
            </span>
          )}
          <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
          {!phone && project.last_update_name && (
            <span className="text-muted-foreground">
              {project.last_update_name}
              {project.last_update_date ? ` · ${relativeTime(project.last_update_date)}` : ""}
            </span>
          )}
          {!phone && dates && (
            <span>
              {dates.range}
              {dates.hint && <span className={cn(dates.late ? "font-semibold text-red-600" : "text-muted-foreground")}> · {dates.hint}</span>}
            </span>
          )}
          {!phone && project.manager_name && (
            <span className="flex items-center gap-1 text-muted-foreground">
              Manager
              <Avatar name={project.manager_name} />
            </span>
          )}
          <Link to={projectAboutPath(projectId)} className="text-muted-foreground underline-offset-2 hover:underline">
            About
          </Link>
          {/* The smart-button row: P01 fills "Tasks"; later parts add milestones, updates, rating, time. */}
          <span className="ml-auto rounded border px-2 py-0.5 font-semibold" aria-current="page">
            {project.open_task_count ?? 0} {project.label_tasks_local ?? "Tasks"}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        {CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={filters[c.key] === true}
            onClick={() => setFilters((f) => ({ ...f, [c.key]: !f[c.key] }))}
            className={cn("min-h-9 rounded-full border px-3 text-sm", filters[c.key] === true ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent")}
          >
            {c.label}
          </button>
        ))}
        {JSON.stringify(filters) !== JSON.stringify(PROJECT_DEFAULT) && (
          <button type="button" className="text-sm underline" onClick={() => setFilters(PROJECT_DEFAULT)}>
            Clear filters
          </button>
        )}
        <label className="ml-auto flex items-center gap-1 text-sm text-muted-foreground">
          Group by
          <select aria-label="Group by" className="h-9 rounded border bg-background px-1 text-foreground" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
            <option value="stage">Stage</option>
            <option value="priority">Priority</option>
            <option value="deadline">Deadline</option>
          </select>
        </label>
      </div>
      <Board
        source={source}
        searchRef={searchRef}
        onError={setError}
        onHelp={() => setHelp(true)}
        newSignal={newSignal}
        onOpen={(id) => openTask(id)}
        onOrder={onOrder}
        show={cols.showCol}
      />
      {cols.dialogs}
      <KeysHelp open={help} onClose={() => setHelp(false)} />
      {taskId && (
        <Suspense fallback={<div className="fixed inset-y-0 right-0 z-40 w-full bg-card md:w-[min(760px,92vw)]" />}>
          <TaskPanel
            id={taskId}
            uid={uid}
            projectName={project?.label ?? ""}
            order={order}
            onOpenId={(id) => navigate(projectTaskPanelPath(projectId, id), { replace: true })}
            onClose={() => navigate(projectPath(projectId))}
          />
        </Suspense>
      )}
    </ProjectShell>
  );
});
