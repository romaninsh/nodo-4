import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT } from "@/lib/filters";
import { useBoardData, type Column } from "@/lib/useBoardData";
import { useMyColumns } from "@/lib/useMyColumns";
import { TodoCard } from "@/components/TodoCard";
import { todoActions } from "@/lib/cardActions";
import { clickDone, openCardColours } from "@/components/board/cardParts";
import { QuickAdd } from "@/components/QuickAdd";
import { Board } from "@/components/board/Board";
import type { BoardColumn, BoardSource, Segment } from "@/components/board/types";
import type { Todos } from "../vantage.gen";
import { useDb } from "../db";
import type { PageProps } from "./Shell";

// The activity progress bar of a To-do column (chunk 04): Planned / Today / Overdue / Other.
const SEGMENTS: { key: string; label: string; colour: string }[] = [
  { key: "planned", label: "Planned", colour: "bg-green-500" },
  { key: "today", label: "Today", colour: "bg-amber-400" },
  { key: "overdue", label: "Overdue", colour: "bg-red-500" },
  { key: "other", label: "Other", colour: "bg-muted-foreground/30" },
];

type TodoColumn = BoardColumn<Todos> & { col: Column };

// The To-do board on the shared Board (P01): the same columns, cards, keys and column tools
// as before the split (chunks 01-10); only the mechanics moved to components/board/ and (P04)
// the personal-column tools to lib/useMyColumns.tsx, shared with My Tasks.
export const TodoBoard = observer(({ uid, filters, searchRef, onError, onHelp, newSignal, onOpen, onOrder }: PageProps) => {
  const db = useDb();
  const data = useBoardData(uid, filters, onError);
  const { lookups, loading } = data;
  const mine = useMyColumns(data.columns, filters.group === "stage", onError);
  const stageCols = mine.stageCols;

  async function run(p: Promise<{ ok: boolean; error?: { message: string } }>) {
    const out = await p;
    if (!out.ok) onError(plainError(out.error?.message, "That didn't work"));
  }

  const columns: TodoColumn[] = data.columns.map((c) => ({
    key: c.key,
    label: c.label,
    fold: c.fold,
    cards: c.cards,
    canAdd: !!c.stage,
    // Drops: onto my columns (move_card) or a priority column (set_priority, exact). Cards
    // can't move between deadline or tag columns (Odoo's rule); no reorder there either.
    droppable: !!c.stage || c.priority !== undefined,
    remember: !!c.stage,
    col: c,
  }));
  const colOf = (c: BoardColumn<Todos>) => (c as TodoColumn).col;
  const findTodo = (id: string): Todos | undefined => {
    for (const c of data.columns) for (const t of c.cards) if (t.id === id) return t;
    return db.todos.ref(id).value ?? undefined;
  };
  const segOf = (t: Todos) => (lookups.activityById.get(t.id)?.state as string | undefined) ?? "other";
  const noTodos = !loading && data.todos.items.length === 0;
  const pristine = JSON.stringify(filters) === JSON.stringify(DEFAULT);

  const source: BoardSource<Todos> = {
    columns,
    loading,
    noun: "to-do",
    foldKey: uid,
    segments: (column) => {
      const counts: Record<string, number> = { planned: 0, today: 0, overdue: 0, other: 0 };
      column.cards.forEach((t) => counts[segOf(t)]!++);
      const all: Segment[] = SEGMENTS.map((s) => ({ ...s, count: counts[s.key] ?? 0 }));
      return { all, of: segOf };
    },
    findCard: findTodo,
    move: (t, column, afterId) => {
      const c = colOf(column);
      const after = afterId ? Number(afterId) : undefined;
      return c.stage
        ? t.move_card({ stage_id: Number(c.stage.id), after_id: after, include_closed: lookups.showClosed })
        : t.set_priority({ priority: c.priority!, exact: true, after_id: after, include_closed: lookups.showClosed });
    },
    renderCard: (t, ctx) => (
      <TodoCard
        todo={t}
        actions={todoActions(t)}
        stageId={filters.group === "stage" ? colOf(ctx.column).stage?.id : undefined}
        lookups={lookups}
        onDropAfter={ctx.onDropAfter}
        focused={ctx.focused}
        onFocusCard={ctx.onFocusCard}
        onOpen={ctx.onOpen}
      />
    ),
    renderQuickAdd: (column, ctx) => {
      const c = colOf(column);
      return c.stage ? (
        <QuickAdd
          stageId={c.stage.id}
          people={data.people}
          tagNames={data.tagNames}
          onClose={ctx.close}
          onError={lookups.onError}
          focusToken={ctx.focusToken}
          onAdded={ctx.onAdded}
          onEdit={ctx.onEdit}
          onArrowDown={ctx.onArrowDown}
        />
      ) : null;
    },
    columnTitle: (column) => mine.parts.columnTitle(column.key),
    columnMenu: (column, onFold) => mine.parts.columnMenu(column.key, onFold),
    headerDrag: (column) => mine.parts.headerDrag(column.key),
    onDragEnd: mine.parts.onDragEnd,
    boardEnd: mine.parts.boardEnd,
    pillsEnd: mine.parts.pillsEnd,
    beforeBoard: mine.parts.beforeBoard,
    noColumns: filters.group === "stage" ? <p className="p-6 text-muted-foreground">Setting up your columns…</p> : undefined,
    empty: (openAdd) =>
      noTodos && pristine ? (
        <div className="absolute inset-x-0 top-1/3 mx-auto max-w-md rounded-lg bg-card/95 p-6 text-center shadow-sm">
          <p className="font-semibold">No to-do found. Let's create one!</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Keep your work organized by using memos and to-do lists. Your to-do items are private by default, but you can
            choose to share them with others by adding them as assignees.
          </p>
          <Button className="mt-4" onClick={openAdd}>
            <Plus className="size-4" /> New to-do
          </Button>
        </div>
      ) : null,
    keys: {
      escape: mine.parts.escape,
      shiftMove: filters.group === "stage"
        ? (todo, dir, column) => {
            const at = stageCols.findIndex((c) => c.key === column.key);
            const next = stageCols[at + dir];
            if (next?.stage) void run(todo.move_card({ stage_id: Number(next.stage.id), include_closed: lookups.showClosed }));
          }
        : undefined,
      // Same as clicking the card's check: the card stays (dimmed), keeps the focus, and D
      // again undoes it.
      done: (todo) => clickDone(todo.id),
      priority: (todo, k) => void run(todo.set_priority({ priority: k, exact: true })),
      // Chunk 10: the card's menu opens with the focus on its current colour.
      colour: (todo) => openCardColours(todo.id),
    },
  };

  return (
    <>
      <Board
        source={source}
        searchRef={searchRef}
        onError={onError}
        onHelp={onHelp}
        newSignal={newSignal}
        onOpen={onOpen}
        onOrder={onOrder}
        onAdded={(c, id) => data.addFresh(c.key, id)}
        show={mine.showCol}
      />
      {mine.dialogs}
    </>
  );
});
