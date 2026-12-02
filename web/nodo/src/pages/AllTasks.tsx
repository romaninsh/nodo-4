import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { observer, useWindow } from "@vantage-ui/client/react";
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
import { ViewSwitch, WorkToolbar } from "@/components/work/WorkToolbar";
import { useCardLookups } from "@/lib/useCardLookups";
import { addTask, workKeys, workTaskActions, workTodoActions } from "@/lib/cardActions";
import { stateSegments } from "@/lib/task";
import { eventsToast } from "@/lib/project";
import { WORK_DEFAULT, groupCards, isPristine, loadSubtasks, saveSubtasks, workWhere, type Group, type WorkFilters, type WorkGroup } from "@/lib/workCards";
import { taskPath, workPanelPath, workPath, type WorkView } from "@/lib/routes";
import type { WorkCards } from "../vantage.gen";
import { useDb } from "../db";

const PAGE = 80; // rows a page, Odoo's list
const BOARD = 500; // the board's cards (Odoo's kanban loads groups lazily; ours reads one window)
type Col = BoardColumn<WorkCards> & { projectId?: number };
type From = { view?: WorkView };

type PageProps = { uid: number; view: WorkView; panel?: "task" | "todo"; onSignedOut: () => void };

export const AllTasks = observer((p: PageProps) => (
  <ActivityHub uid={p.uid}>
    <TagsProvider uid={p.uid}>
      <AllTasksCore {...p} />
    </TagsProvider>
  </ActivityHub>
));

// All Tasks (/project/tasks, P04, mockups/all-tasks.approved.png): every project task I may
// read and my own to-dos. The list (default: 80 a page, Load more, header sort, groups) and the
// board (/project/tasks/board, grouped by project; "+" adds a task to a project's first stage;
// no drag between columns: the user's Q-M2). A task row opens its full page, a board card the
// side panel; a to-do opens the to-do panel. Spec: agents/chunks/P04-my-tasks/notes/all-tasks.md.
const AllTasksCore = observer(({ uid, view: routeView, panel: panelKind, onSignedOut }: PageProps) => {
  const db = useDb();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { id: routeId } = useParams();
  const panelId = panelKind ? routeId : undefined;
  const view: WorkView = panelId ? ((location.state as From | null)?.view ?? "board") : routeView;
  const searchRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>();
  const [help, setHelp] = useState(false);
  const [filters, setFiltersState] = useState<WorkFilters>(() => ({ ...WORK_DEFAULT, subtasks: loadSubtasks() }));
  const setFilters = (f: WorkFilters) => {
    if (f.subtasks !== filters.subtasks) saveSubtasks(f.subtasks);
    setFiltersState(f);
    setCount(PAGE);
  };
  const [listGroup, setListGroup] = useState<WorkGroup>("none");
  const [boardGroup, setBoardGroup] = useState<WorkGroup>("project");
  const group = view === "list" ? listGroup : boardGroup;
  const [sort, setSort] = useState<[SortKey, "asc" | "desc"]>(["my_rank", "asc"]);
  const [count, setCount] = useState(PAGE);
  const [newSignal, setNewSignal] = useState(0);
  const [order, setOrder] = useState<string[]>([]);
  const onOrder = useCallback((ids: string[]) => setOrder(ids), []);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  const look = useCardLookups();
  const where = workWhere("all", filters);
  // One window on the server: the list pages through it (80 more each time); the board reads
  // the cards it groups, in Odoo's order, up to BOARD of them.
  const list = view === "list";
  const page = useWindow(db.work_cards.where(where).sort(list ? sort[0] : "my_rank", list ? sort[1] : "asc"), 0, list ? count : BOARD);
  const rows = page.items.filter((c): c is WorkCards => !!c);
  const lookups: Lookups = {
    stages: [],
    tagById: look.tagById,
    nameById: look.nameById,
    activityById: look.activityById,
    sharedBy: look.sharedBy,
    showClosed: filters.closed,
    onError: setError,
    freshIds: fresh,
  };
  const actionsFor = (c: WorkCards) => ({ todo: workTodoActions(db, c), task: workTaskActions(db, c) });
  const findCard = (id: string) => rows.find((c) => c.id === id) ?? db.work_cards.ref(id).value ?? undefined;
  const groups: Group<WorkCards>[] = groupCards(rows, group, look.nameById);
  const loading = !page.settled && rows.length === 0;
  const pristine = isPristine({ ...filters, subtasks: false });

  const openPanel = (id: string) => {
    const c = findCard(id);
    navigate(workPanelPath("all", c?.kind === "todo" ? "todo" : "task", id), { state: { view } });
  };
  // Lists open a task's full page (Q-P5); a to-do has no page: its panel.
  const openRow = (c: WorkCards) => (c.kind === "todo" ? navigate(workPanelPath("all", "todo", c.id), { state: { view } }) : navigate(taskPath(c.id)));
  const closePanel = () => navigate(workPath("all", view));

  const columns: Col[] = groups.map((g) => ({
    key: g.key,
    label: g.label,
    fold: false,
    cards: [...g.cards.filter((t) => fresh.has(t.id)), ...g.cards.filter((t) => !fresh.has(t.id))],
    // "+" only in a project's column (Odoo's "None" column has none); no column add.
    canAdd: group === "project" && g.projectId !== undefined,
    droppable: false,
    remember: false,
    projectId: g.projectId,
  }));
  const source: BoardSource<WorkCards> = {
    columns,
    loading,
    noun: "task",
    foldKey: `all-tasks.${uid}`,
    segments: (column) => stateSegments(column.cards),
    findCard,
    move: async () => ({ ok: true }),
    renderCard: (c, ctx) => {
      const a = actionsFor(c);
      return (
        <WorkCard
          card={c}
          lookups={lookups}
          todo={a.todo}
          task={a.task}
          kindLine={group !== "project"}
          focused={ctx.focused}
          onFocusCard={ctx.onFocusCard}
          onOpen={ctx.onOpen}
          onFullPage={() => navigate(taskPath(c.id))}
        />
      );
    },
    renderQuickAdd: (column, ctx) => {
      const c = column as Col;
      if (c.projectId === undefined) return null;
      return (
        <TaskQuickAdd
          column={column.label}
          people={look.people}
          tagNames={look.tagNames}
          focusToken={ctx.focusToken}
          onClose={ctx.close}
          onError={setError}
          onArrowDown={ctx.onArrowDown}
          onEdit={(id) => navigate(workPanelPath("all", "task", id), { state: { view } })}
          onAdded={(id, events) => {
            setFresh((f) => new Set(f).add(id));
            const words = eventsToast(events, column.label, undefined, "Added in");
            if (words) toast(words);
          }}
          // The project's first stage, nobody assigned by default (as on the project's board).
          submit={(name, userIds) => addTask(db, { project_id: c.projectId!, name, user_ids: userIds })}
        />
      );
    },
    empty: () =>
      !loading && rows.length === 0 ? (
        <p className="absolute inset-x-0 top-1/3 mx-auto max-w-md rounded-lg bg-card/95 p-6 text-center font-semibold shadow-sm">
          {pristine ? "No task found. Let's create one!" : "No task matches these filters"}
        </p>
      ) : null,
    keys: workKeys(actionsFor, setError),
  };

  const total = page.lengthExact ? page.length : undefined;
  const pager =
    view === "list" && rows.length > 0 ? (
      <>
        <span>
          1-{rows.length}
          {total !== undefined ? ` of ${total}` : ""}
        </span>
        {!page.lengthExact || (total !== undefined && rows.length < total) ? (
          <button type="button" className="underline" onClick={() => setCount((n) => n + PAGE)}>
            Load more
          </button>
        ) : null}
      </>
    ) : undefined;
  const panelCard = panelId ? findCard(panelId) : undefined;

  return (
    <WorkPanels
      page="all"
      view={view}
      panelKind={panelKind}
      panelId={panelId}
      uid={uid}
      order={order}
      todoOrder={view === "list" ? rows.filter((c) => c.kind === "todo").map((c) => c.id) : undefined}
      projectName={panelCard?.project_name ?? ""}
      onOpenId={openPanel}
      onClose={closePanel}
    >
      <ProjectShell
        uid={uid}
        onNew={view === "board" && group === "project" ? () => setNewSignal((n) => n + 1) : undefined}
        search={filters.search}
        onSearch={(v) => setFilters({ ...filters, search: v })}
        searchPlaceholder="Search title, project, assignee, tag…"
        searchRef={searchRef}
        extras={
          <ViewSwitch
            views={[
              { key: "list", label: "List" },
              { key: "board", label: "Board" },
            ]}
            current={view}
            onPick={(v) => navigate(workPath("all", v as WorkView))}
          />
        }
        error={error}
        onDismiss={() => setError(undefined)}
        onSignedOut={onSignedOut}
      >
        <WorkToolbar
          page="all"
          filters={filters}
          onFilters={setFilters}
          group={group}
          groups={view === "list" ? ["none", "project", "taskstage", "assignee", "priority", "deadline"] : ["project", "taskstage", "assignee", "priority", "deadline"]}
          onGroup={(g) => (view === "list" ? setListGroup(g) : setBoardGroup(g))}
          end={pager}
        />
        {view === "board" ? (
          <Board source={source} searchRef={searchRef} onError={setError} onHelp={() => setHelp(true)} newSignal={newSignal} onOpen={openPanel} onOrder={onOrder} />
        ) : (
          <WorkList
            groups={groups}
            grouped={group !== "none"}
            lookups={lookups}
            actionsFor={actionsFor}
            onOpen={openRow}
            sort={sort}
            onSort={(s) => {
              setSort(s);
              setCount(PAGE);
            }}
            columnName={() => ""}
            empty={
              !loading ? (
                <div className="p-6 text-center">
                  <p className="font-semibold">{pristine ? "No task found. Let's create one!" : "No task matches these filters"}</p>
                  {!pristine && (
                    <button type="button" className="mt-2 text-sm underline" onClick={() => setFilters({ ...WORK_DEFAULT, subtasks: filters.subtasks })}>
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <p className="p-6 text-muted-foreground">Loading…</p>
              )
            }
          />
        )}
        <KeysHelp open={help} onClose={() => setHelp(false)} />
      </ProjectShell>
    </WorkPanels>
  );
});
