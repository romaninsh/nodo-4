import { useEffect, useRef, useState, type DragEvent } from "react";
import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DEFAULT } from "@/lib/filters";
import { useBoardData, type Column } from "@/lib/useBoardData";
import { TodoCard } from "@/components/TodoCard";
import { openCardColours } from "@/components/board/cardParts";
import { QuickAdd } from "@/components/QuickAdd";
import { useToast } from "@/components/Toast";
import { useMedia } from "@/lib/useMedia";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog, type EditValues } from "@/components/columns/ColumnDialogs";
import { deletedToast, dropAfter, neighbour, stageName, stepAfter } from "@/lib/columns";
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
// as before the split (chunks 01-10); only the mechanics moved to components/board/.
export const TodoBoard = observer(({ uid, filters, searchRef, onError, onHelp, newSignal, onOpen, onOrder }: PageProps) => {
  const db = useDb();
  const data = useBoardData(uid, filters, onError);
  const { lookups, loading } = data;
  const toast = useToast();
  const phone = useMedia("(max-width: 767px)");
  const byStage = filters.group === "stage"; // the column actions exist only on my columns
  const stageCols = data.columns.filter((c) => c.stage);
  const stageIds = stageCols.map((c) => c.key);
  const [editing, setEditing] = useState<string | undefined>(); // column id in the Edit dialog
  const [deleting, setDeleting] = useState<string | undefined>(); // column id being confirmed
  const [addOpen, setAddOpen] = useState(false); // "+ Add column" (desktop) / "+ Column" (phone)
  const [drag, setDrag] = useState<{ id: string; gap?: number } | undefined>(); // a header being dragged
  const [showCol, setShowCol] = useState<string | undefined>(); // a column just added, on a phone
  const ensured = useRef(false);

  // Q12: a person who reaches the board with no columns gets Odoo's seven.
  const stagesDone = data.stages.loadState === "complete";
  useEffect(() => {
    if (stagesDone && data.stages.items.length === 0 && !ensured.current) {
      ensured.current = true;
      void db.run.ensure_my_columns.start({}).done;
    }
  }, [stagesDone, data.stages.items.length, db]);

  async function run(p: Promise<{ ok: boolean; error?: { message: string } }>) {
    const out = await p;
    if (!out.ok) onError(plainError(out.error?.message, "That didn't work"));
  }

  // ---- My columns (chunk 07): add, rename / Edit, move, delete. Each returns the refusal.
  async function addColumn(name: string): Promise<string | undefined> {
    const r = db.run.add_column.start({ label: name });
    const out = await r.done;
    if (!out.ok) return plainError(r.error?.message, "Could not add the column");
    const id = (out.value as { id?: number | string } | undefined)?.id;
    if (phone && id !== undefined) {
      setShowCol(String(id));
      setAddOpen(false);
    }
    return undefined;
  }
  async function saveColumn(c: Column, v: { label: string; fold?: boolean }): Promise<string | undefined> {
    if (!c.stage) return undefined;
    const out = await c.stage.save_column(v);
    return out.ok ? undefined : plainError(out.error.message, "Could not save the column");
  }
  async function moveColumn(c: Column, after: string | undefined | null) {
    if (!c.stage || after === null) return;
    await run(c.stage.move_column(after === undefined ? {} : { after_id: Number(after) }));
  }
  async function deleteColumn(c: Column) {
    const s = c.stage;
    if (!s) return;
    const to = neighbour(stageCols.map((x) => x.stage!), c.key);
    const count = c.cards.length;
    const out = await s.delete_column();
    if (!out.ok) onError(plainError(out.error.message, "Could not delete the column"));
    else toast(deletedToast(c.label, count, stageName(to?.column)));
  }
  // Header drag (chunk 07 mockups section 7): the gap the pointer is nearest, among my columns.
  function dragOverColumn(e: DragEvent, c: Column) {
    if (!drag || !c.stage) return;
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const i = stageIds.indexOf(c.key);
    const gap = e.clientX > r.left + r.width / 2 ? i + 1 : i;
    if (gap !== drag.gap) setDrag({ ...drag, gap });
  }
  function dropColumn() {
    const d = drag;
    setDrag(undefined);
    if (!d || d.gap === undefined) return;
    const c = stageCols.find((x) => x.key === d.id);
    if (c) void moveColumn(c, dropAfter(stageIds, d.id, d.gap));
  }
  const editCol = stageCols.find((c) => c.key === editing);
  const deleteCol = stageCols.find((c) => c.key === deleting);
  const deleteTo = deleteCol ? neighbour(stageCols.map((x) => x.stage!), deleteCol.key) : undefined;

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
    columnTitle: (column) => {
      const tools = byStage && colOf(column).stage;
      return tools ? <ColumnTitle name={column.label} canRename phone={phone} onRename={(name) => saveColumn(colOf(column), { label: name })} /> : undefined;
    },
    columnMenu: (column, onFold) => {
      const c = colOf(column);
      if (!byStage || !c.stage) return null;
      const index = stageIds.indexOf(c.key);
      return (
        <ColumnMenu
          name={column.label}
          phone={phone}
          canLeft={index > 0}
          canRight={index < stageIds.length - 1}
          onFold={onFold}
          onEdit={() => setEditing(c.key)}
          onLeft={() => void moveColumn(c, stepAfter(stageIds, c.key, -1))}
          onRight={() => void moveColumn(c, stepAfter(stageIds, c.key, 1))}
          onDelete={() => setDeleting(c.key)}
        />
      );
    },
    headerDrag: (column) => {
      const c = colOf(column);
      if (!byStage || !c.stage) return undefined;
      const i = stageIds.indexOf(c.key);
      return {
        phone,
        dragging: drag?.id === c.key,
        dropBefore: !!drag && drag.gap === i && dropAfter(stageIds, drag.id, drag.gap) !== null,
        dropAfterLast: !!drag && drag.gap === stageIds.length && i === stageIds.length - 1 && dropAfter(stageIds, drag.id, drag.gap) !== null,
        onDragStart: (e) => {
          e.dataTransfer.setData("text/column", c.key);
          e.dataTransfer.effectAllowed = "move";
          setDrag({ id: c.key });
        },
        columnDrag: !!drag,
        onColumnDragOver: (e) => dragOverColumn(e, c),
        onColumnDrop: (e) => {
          e.preventDefault();
          dropColumn();
        },
      };
    },
    onDragEnd: () => setDrag(undefined),
    boardEnd: byStage && !phone ? <AddColumn open={addOpen} onOpenChange={setAddOpen} onAdd={addColumn} /> : undefined,
    pillsEnd: byStage ? (
      <button
        onClick={() => setAddOpen((o) => !o)}
        aria-expanded={addOpen}
        className={cn(
          "min-h-9 shrink-0 rounded-full border border-dashed px-3 py-1.5 text-sm",
          addOpen ? "border-solid bg-primary text-primary-foreground" : "text-foreground",
        )}
      >
        + Column
      </button>
    ) : undefined,
    beforeBoard: byStage && phone ? <AddColumn phone open={addOpen} onOpenChange={setAddOpen} onAdd={addColumn} /> : undefined,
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
      escape: () => setAddOpen(false),
      shiftMove: filters.group === "stage"
        ? (todo, dir, column) => {
            const at = stageCols.findIndex((c) => c.key === column.key);
            const next = stageCols[at + dir];
            if (next?.stage) void run(todo.move_card({ stage_id: Number(next.stage.id), include_closed: lookups.showClosed }));
          }
        : undefined,
      // Same as clicking the card's check: the card stays (dimmed), keeps the focus, and D
      // again undoes it.
      done: (todo) => document.querySelector<HTMLButtonElement>(`[data-card-id="${todo.id}"] button[aria-label^="Mark as"]`)?.click(),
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
        show={showCol}
      />
      {editCol && (
        <EditColumnDialog
          open
          phone={phone}
          name={editCol.label}
          fold={editCol.fold}
          onClose={() => setEditing(undefined)}
          onSave={async (v: EditValues) => {
            const e = await saveColumn(editCol, { label: v.name, fold: v.fold });
            if (!e) setEditing(undefined);
            return e;
          }}
        />
      )}
      {deleteCol && (
        <DeleteColumnDialog
          open
          phone={phone}
          name={deleteCol.label}
          count={deleteCol.cards.length}
          to={deleteTo ? { name: stageName(deleteTo.column), first: deleteTo.first } : undefined}
          onClose={() => setDeleting(undefined)}
          onDelete={() => void deleteColumn(deleteCol)}
          onAddColumn={() => setAddOpen(true)}
        />
      )}
    </>
  );
});
