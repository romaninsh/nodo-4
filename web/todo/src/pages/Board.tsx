import { useEffect, useRef, useState, type DragEvent } from "react";
import { plainError } from "@/lib/errors";
import { observer } from "@vantage-ui/client/react";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Person } from "@/lib/keywords";
import { DEFAULT } from "@/lib/filters";
import { useBoardData, type Column } from "@/lib/useBoardData";
import { TodoCard, openCardColours, type Lookups } from "@/components/TodoCard";
import { QuickAdd } from "@/components/QuickAdd";
import { useToast } from "@/components/Toast";
import { useMedia } from "@/lib/useMedia";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog, type EditValues } from "@/components/columns/ColumnDialogs";
import { deletedToast, dropAfter, isFolded, loadFolds, neighbour, saveFolds, setFold, stageName, stepAfter, type Folds } from "@/lib/columns";
import type { Todos } from "../vantage.gen";
import { useDb } from "../db";
import type { PageProps } from "./Shell";

type Segment = "planned" | "today" | "overdue" | "other";
const SEGMENTS: { key: Segment; label: string; colour: string }[] = [
  { key: "planned", label: "Planned", colour: "bg-green-500" },
  { key: "today", label: "Today", colour: "bg-amber-400" },
  { key: "overdue", label: "Overdue", colour: "bg-red-500" },
  { key: "other", label: "Other", colour: "bg-muted-foreground/30" },
];

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

export const Board = observer(({ uid, filters, searchRef, onError, onHelp, newSignal, onOpen, onOrder }: PageProps) => {
  const db = useDb();
  const data = useBoardData(uid, filters, onError);
  const { columns, lookups, loading } = data;
  const toast = useToast();
  const phone = useMedia("(max-width: 767px)");
  // Q-C5: folds remembered in this browser, over each column's saved Fold by default.
  const [folds, setFolds] = useState<Folds>(() => loadFolds(uid));
  const foldColumn = (c: Column, folded: boolean) =>
    setFolds((f) => {
      const next = setFold(f, c.key, folded, c.fold);
      saveFolds(uid, next);
      return next;
    });
  const byStage = filters.group === "stage"; // the column actions exist only on my columns
  const stageCols = columns.filter((c) => c.stage);
  const stageIds = stageCols.map((c) => c.key);
  const [editing, setEditing] = useState<string | undefined>(); // column id in the Edit dialog
  const [deleting, setDeleting] = useState<string | undefined>(); // column id being confirmed
  const [addOpen, setAddOpen] = useState(false); // "+ Add column" (desktop) / "+ Column" (phone)
  const [drag, setDrag] = useState<{ id: string; gap?: number } | undefined>(); // a header being dragged
  const [current, setCurrent] = useState<string | undefined>(); // the column shown on a phone
  const [adding, setAdding] = useState<string | undefined>(); // column key with the quick add open
  const [focused, setFocused] = useState<string | undefined>();
  const [addToken, setAddToken] = useState(0); // N / New on an open quick add focuses its title
  const ensured = useRef(false);

  // Q12: a person who reaches the board with no columns gets Odoo's seven.
  const stagesDone = data.stages.loadState === "complete";
  useEffect(() => {
    if (stagesDone && data.stages.items.length === 0 && !ensured.current) {
      ensured.current = true;
      void db.run.ensure_my_columns.start({}).done;
    }
  }, [stagesDone, data.stages.items.length, db]);

  const isOpen = (c: Column) => (c.stage ? !isFolded(folds, c.key, c.fold) : !c.fold);
  const shown = current && columns.some((c) => c.key === current) ? current : (columns.find((c) => !c.fold) ?? columns[0])?.key;
  // The cards the keys walk over, column by column, as drawn.
  const grid = columns.filter(isOpen).map((c) => ({ key: c.key, ids: c.cards.map((t) => t.id) }));

  // The form's pager walks the cards in this order (columns left to right, top to bottom).
  const order = grid.flatMap((c) => c.ids).join(",");
  useEffect(() => onOrder(order ? order.split(",") : []), [order, onOrder]);

  useEffect(() => {
    if (focused) document.querySelector<HTMLElement>(`[data-card-id="${focused}"]`)?.focus();
  }, [focused]);

  // Keyboard (notes/keyboard-and-phone.md): single keys only when not typing.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e: KeyboardEvent) => {
    if (document.querySelector("[role=dialog]")) return;
    if (e.key === "Escape") {
      setAdding(undefined);
      setAddOpen(false);
      return;
    }
    if (e.altKey && (e.key === "c" || e.key === "C" || e.code === "KeyC")) {
      e.preventDefault();
      openAdd();
      return;
    }
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const pos = locate(focused);
    const todo = focused ? findTodo(focused) : undefined;
    const k = e.key;
    if (k === "/") {
      e.preventDefault();
      searchRef.current?.focus();
    } else if (k === "?") {
      onHelp();
    } else if (k === "n" || k === "N") {
      e.preventDefault();
      openAdd();
    } else if (k.startsWith("Arrow") && !e.shiftKey) {
      e.preventDefault();
      moveFocus(k, pos);
    } else if (k.startsWith("Arrow") && e.shiftKey && todo && pos && filters.group === "stage") {
      e.preventDefault();
      const stageCols = columns.filter((c) => c.stage);
      const at = stageCols.findIndex((c) => c.key === grid[pos.col]?.key);
      const next = stageCols[at + (k === "ArrowLeft" ? -1 : 1)];
      if (next?.stage) void run(todo.move_card({ stage_id: Number(next.stage.id), include_closed: lookups.showClosed }));
    } else if (k === "Enter" && todo) {
      onOpen(todo.id);
    } else if ((k === "d" || k === "D") && todo) {
      // Same as clicking the card's check: the card stays (dimmed), keeps the focus, and D
      // again undoes it.
      document.querySelector<HTMLButtonElement>(`[data-card-id="${todo.id}"] button[aria-label^="Mark as"]`)?.click();
    } else if (["0", "1", "2", "3"].includes(k) && todo) {
      void run(todo.set_priority({ priority: k, exact: true }));
    } else if ((k === "c" || k === "C") && todo) {
      // Chunk 10: the card's menu opens with the focus on its current colour.
      e.preventDefault();
      openCardColours(todo.id);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  function locate(id?: string) {
    if (!id) return undefined;
    for (let col = 0; col < grid.length; col++) {
      const row = grid[col]!.ids.indexOf(id);
      if (row >= 0) return { col, row };
    }
    return undefined;
  }
  function findTodo(id: string): Todos | undefined {
    for (const c of columns) for (const t of c.cards) if (t.id === id) return t;
    return undefined;
  }
  function moveFocus(k: string, pos?: { col: number; row: number }) {
    if (!pos) {
      const first = grid.find((c) => c.ids.length);
      if (first) setFocused(first.ids[0]);
      return;
    }
    const col = grid[pos.col]!;
    if (k === "ArrowUp") {
      if (pos.row === 0) searchRef.current?.focus();
      else setFocused(col.ids[pos.row - 1]);
    } else if (k === "ArrowDown") {
      if (pos.row < col.ids.length - 1) setFocused(col.ids[pos.row + 1]);
    } else {
      const step = k === "ArrowLeft" ? -1 : 1;
      for (let c = pos.col + step; c >= 0 && c < grid.length; c += step) {
        const ids = grid[c]!.ids;
        if (ids.length) {
          setFocused(ids[Math.min(pos.row, ids.length - 1)]);
          setCurrent(grid[c]!.key);
          return;
        }
      }
    }
  }
  function openAdd() {
    const pos = locate(focused);
    const key = pos ? grid[pos.col]!.key : (columns.find((c) => !c.fold && c.stage) ?? columns.find((c) => c.stage))?.key;
    if (!key) return;
    setCurrent(key);
    setAdding(key);
    setAddToken((n) => n + 1);
  }
  // The toolbar's "New" (Shell) opens the quick add like N.
  const lastNew = useRef(newSignal);
  useEffect(() => {
    if (newSignal !== lastNew.current) {
      lastNew.current = newSignal;
      openAdd();
    }
  });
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
      setCurrent(String(id));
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
  // Header drag (mockups section 7): the gap the pointer is nearest, among my columns.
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

  // Phone: swipe left/right on the board goes to the next/previous column (ours).
  const touch = useRef<{ x: number; y: number } | undefined>(undefined);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.target as HTMLElement;
    touch.current = t.closest("button,input,a") ? undefined : { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = undefined;
    if (!s) return;
    const dx = e.changedTouches[0]!.clientX - s.x;
    const dy = e.changedTouches[0]!.clientY - s.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy)) return;
    const i = columns.findIndex((c) => c.key === shown);
    const next = columns[i + (dx < 0 ? 1 : -1)];
    if (next) setCurrent(next.key);
  };
  useEffect(() => {
    if (shown) document.getElementById(`pill-${shown}`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [shown]);

  const noTodos = !loading && data.todos.items.length === 0;
  const pristine = JSON.stringify(filters) === JSON.stringify(DEFAULT);

  return (
    <>
      {/* Phone: one column at a time, picked from this strip or by swiping. */}
      <nav className="flex gap-1 overflow-x-auto border-b px-2 py-2 md:hidden" aria-label="Columns">
        {columns.map((c) => (
          <button
            key={c.key}
            id={`pill-${c.key}`}
            onClick={() => setCurrent(c.key)}
            aria-current={c.key === shown ? "true" : undefined}
            className={cn(
              "min-h-9 shrink-0 rounded-full px-3 py-1.5 text-sm",
              c.key === shown ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
            )}
          >
            {c.label} <span className="opacity-70">{c.cards.length}</span>
          </button>
        ))}
        {byStage && (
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
        )}
      </nav>
      {byStage && phone && <AddColumn phone open={addOpen} onOpenChange={setAddOpen} onAdd={addColumn} />}

      {loading ? (
        <p className="p-6 text-muted-foreground">Loading…</p>
      ) : columns.length === 0 && filters.group === "stage" ? (
        <p className="p-6 text-muted-foreground">Setting up your columns…</p>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <main className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-3" onDragEnd={() => setDrag(undefined)}>
            {columns.map((c) => (
              <ColumnView
                key={c.key}
                column={c}
                group={filters.group}
                folded={!isOpen(c) && !phone /* a phone shows one column at a time, open */}
                onUnfold={() => foldColumn(c, false)}
                onFold={() => foldColumn(c, true)}
                columnTools={
                  byStage && c.stage
                    ? {
                        phone,
                        index: stageIds.indexOf(c.key),
                        count: stageIds.length,
                        dragging: drag?.id === c.key,
                        dropBefore: !!drag && drag.gap === stageIds.indexOf(c.key) && dropAfter(stageIds, drag.id, drag.gap) !== null,
                        dropAfterLast: !!drag && drag.gap === stageIds.length && stageIds.indexOf(c.key) === stageIds.length - 1 && dropAfter(stageIds, drag.id, drag.gap) !== null,
                        onRename: (name) => saveColumn(c, { label: name }),
                        onEdit: () => setEditing(c.key),
                        onLeft: () => void moveColumn(c, stepAfter(stageIds, c.key, -1)),
                        onRight: () => void moveColumn(c, stepAfter(stageIds, c.key, 1)),
                        onDelete: () => setDeleting(c.key),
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
                      }
                    : undefined
                }
                phoneHidden={c.key !== shown}
                lookups={lookups}
                people={data.people}
                tagNames={data.tagNames}
                adding={adding === c.key}
                setAdding={(on) => setAdding(on ? c.key : undefined)}
                addToken={addToken}
                onAdded={(id) => data.addFresh(c.key, id)}
                focused={focused}
                setFocused={setFocused}
                onOpen={onOpen}
              />
            ))}
            {byStage && !phone && <AddColumn open={addOpen} onOpenChange={setAddOpen} onAdd={addColumn} />}
          </main>
          {noTodos && pristine && (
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
          )}
        </div>
      )}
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

type ColumnTools = {
  phone: boolean;
  index: number;
  count: number;
  dragging: boolean;
  dropBefore: boolean;
  dropAfterLast: boolean;
  onRename: (name: string) => Promise<string | undefined>;
  onEdit: () => void;
  onLeft: () => void;
  onRight: () => void;
  onDelete: () => void;
  onDragStart: (e: DragEvent) => void;
  columnDrag: boolean;
  onColumnDragOver: (e: DragEvent) => void;
  onColumnDrop: (e: DragEvent) => void;
};

// The thick bar that marks where a dragged header will land.
const DropBar = ({ side }: { side: "left" | "right" }) => (
  <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 w-1 rounded bg-primary", side === "left" ? "-left-2" : "-right-2")} />
);

const ColumnView = observer(
  ({
    column,
    group,
    folded,
    onUnfold,
    onFold,
    columnTools: tools,
    phoneHidden,
    lookups,
    people,
    tagNames,
    adding,
    setAdding,
    addToken,
    onAdded,
    focused,
    setFocused,
    onOpen,
  }: {
    addToken: number;
    onAdded: (id: string) => void;
    column: Column;
    group: string;
    folded: boolean;
    onUnfold: () => void;
    onFold: () => void;
    columnTools?: ColumnTools; // my columns only (grouped by stage)
    phoneHidden: boolean;
    lookups: Lookups;
    people: Person[];
    tagNames: string[];
    adding: boolean;
    setAdding: (on: boolean) => void;
    focused?: string;
    setFocused: (id: string) => void;
    onOpen: (id: string, opts?: { focus?: boolean }) => void;
  }) => {
    const db = useDb();
    const [over, setOver] = useState(false);
    const [segment, setSegment] = useState<Segment | undefined>();
    const cards = column.cards;
    // Drops: onto my columns (move_card) or a priority column (set_priority, exact). Cards
    // can't move between deadline or tag columns (Odoo's rule); no reorder there either.
    const droppable = !!column.stage || column.priority !== undefined;

    const segOf = (t: Todos): Segment => (lookups.activityById.get(t.id)?.state as Segment | undefined) ?? "other";
    const counts: Record<Segment, number> = { planned: 0, today: 0, overdue: 0, other: 0 };
    cards.forEach((t) => counts[segOf(t)]++);
    const visible = segment ? cards.filter((t) => segOf(t) === segment) : cards;

    async function drop(taskId: string, afterId?: string) {
      setOver(false);
      const t = db.todos.ref(taskId).value;
      if (!t) return;
      const after = afterId ? Number(afterId) : undefined;
      const out = column.stage
        ? await t.move_card({ stage_id: Number(column.stage.id), after_id: after, include_closed: lookups.showClosed })
        : await t.set_priority({ priority: column.priority!, exact: true, after_id: after, include_closed: lookups.showClosed });
      if (!out.ok) lookups.onError(plainError(out.error.message));
    }
    // A drop on the column itself puts the card last; on a card, just below it. While a header
    // is dragged, the columns take column drops instead.
    const dnd = tools?.columnDrag
      ? { onDragOver: tools.onColumnDragOver, onDrop: tools.onColumnDrop }
      : droppable
      ? {
          onDragOver: (e: DragEvent) => {
            e.preventDefault();
            setOver(true);
          },
          onDragLeave: () => setOver(false),
          onDrop: (e: DragEvent) => {
            e.preventDefault();
            const dragged = e.dataTransfer.getData("text/todo");
            const last = cards.filter((c) => c.id !== dragged).at(-1)?.id;
            void drop(dragged, folded ? undefined : last);
          },
        }
      : {};

    if (folded) {
      return (
        <div className={cn("relative hidden shrink-0 md:flex", tools?.dragging && "opacity-40")}>
          {tools?.dropBefore && <DropBar side="left" />}
          <button
            {...dnd}
            draggable={!!tools}
            onDragStart={tools?.onDragStart}
            onClick={onUnfold}
            className={cn("flex w-10 flex-col items-center gap-2 rounded-lg bg-muted py-3 text-sm", over && "ring-2 ring-ring", tools && "cursor-move")}
            title={`Show ${column.label}`}
          >
            <ChevronRight className="size-4" />
            <span className="[writing-mode:vertical-rl]">
              {column.label}
              {cards.length > 0 && ` (${cards.length})`}
            </span>
          </button>
          {tools?.dropAfterLast && <DropBar side="right" />}
        </div>
      );
    }

    const total = cards.length;
    const canAdd = !!column.stage;
    return (
      <section
        {...dnd}
        aria-label={column.label}
        className={cn(
          "relative flex w-full shrink-0 flex-col rounded-lg bg-muted/60 md:w-72",
          phoneHidden && "hidden md:flex",
          over && "ring-2 ring-ring",
          tools?.dragging && "opacity-40",
        )}
      >
        {tools?.dropBefore && <DropBar side="left" />}
        {tools?.dropAfterLast && <DropBar side="right" />}
        <div
          className={cn("px-3 pt-2 pb-1", tools && !tools.phone && "cursor-move")}
          draggable={!!tools && !tools.phone}
          onDragStart={(e) => {
            // Only a drag that starts on the header itself, not on its buttons or the rename input.
            if (!tools || (e.target as HTMLElement).closest("button,input")) return;
            tools.onDragStart(e);
          }}
        >
          <div className="flex items-center gap-1">
            {tools ? (
              <ColumnTitle name={column.label} canRename phone={tools.phone} onRename={tools.onRename} />
            ) : (
              <h2 className="font-semibold">{column.label}</h2>
            )}
            {canAdd && (
              <Button variant="ghost" size="icon" className="ml-auto size-11 md:size-9" aria-label={`Add a to-do in ${column.label}`} onClick={() => setAdding(true)}>
                <Plus className="size-5" />
              </Button>
            )}
            {tools && (
              <ColumnMenu
                name={column.label}
                phone={tools.phone}
                canLeft={tools.index > 0}
                canRight={tools.index < tools.count - 1}
                onFold={onFold}
                onEdit={tools.onEdit}
                onLeft={tools.onLeft}
                onRight={tools.onRight}
                onDelete={tools.onDelete}
              />
            )}
          </div>
          <div className={cn("flex h-6 items-center gap-2", total === 0 && "opacity-40")}>
            <div className="flex h-2 w-3/4 overflow-hidden rounded-full bg-muted">
              {total > 0 &&
                SEGMENTS.filter((s) => counts[s.key] > 0).map((s) => (
                  <button
                    key={s.key}
                    title={`${counts[s.key]} ${s.label}`}
                    aria-label={`${counts[s.key]} ${s.label}`}
                    aria-pressed={segment === s.key}
                    onClick={() => setSegment((cur) => (cur === s.key ? undefined : s.key))}
                    style={{ width: `${Math.max(5, (counts[s.key] / total) * 100)}%` }}
                    className={cn(
                      "h-full",
                      s.colour,
                      segment === s.key && "bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgba(255,255,255,.45)_4px,rgba(255,255,255,.45)_8px)]",
                    )}
                  />
                ))}
            </div>
            <span className="text-sm text-muted-foreground">{segment ? counts[segment] : total}</span>
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3">
          {adding && column.stage && (
            <QuickAdd
              stageId={column.stage.id}
              people={people}
              tagNames={tagNames}
              onClose={() => setAdding(false)}
              onError={lookups.onError}
              focusToken={addToken}
              onAdded={onAdded}
              onEdit={(id) => onOpen(id, { focus: true })}
              onArrowDown={() => cards[0] && setFocused(cards[0].id)}
            />
          )}
          {visible.map((t) => (
            <TodoCard
              key={`${column.key}-${t.id}`}
              todo={t}
              stageId={group === "stage" ? column.stage?.id : undefined}
              lookups={lookups}
              onDropAfter={droppable ? (d, after) => void drop(d, after) : undefined}
              focused={focused === t.id}
              onFocusCard={() => setFocused(t.id)}
              onOpen={() => onOpen(t.id)}
            />
          ))}
          {cards.length === 0 && !adding && canAdd && (
            <button className="min-h-11 rounded-md border border-dashed py-6 text-sm text-muted-foreground" onClick={() => setAdding(true)}>
              Add a to-do
            </button>
          )}
        </div>
      </section>
    );
  },
);
