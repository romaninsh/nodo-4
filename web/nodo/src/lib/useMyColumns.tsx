import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useCollection } from "@vantage-ui/client/react";
import { plainError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { useMedia } from "@/lib/useMedia";
import { useToast } from "@/components/Toast";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { AddColumn } from "@/components/columns/AddColumn";
import { DeleteColumnDialog, EditColumnDialog, type EditValues } from "@/components/columns/ColumnDialogs";
import { deletedToast, dropAfter, neighbour, stageName, stepAfter } from "@/lib/columns";
import type { HeaderDrag } from "@/components/board/types";
import type { Stages } from "../vantage.gen";
import { useDb } from "../db";

// A column of my personal stages as a board draws it (To-do's board, My Tasks).
export type MyColumn = { key: string; label: string; fold: boolean; cards: readonly unknown[]; stage?: Stages };

// My personal columns and their tools, one place (P04, shared-pieces.md #7; To-do chunk 07):
// the columns themselves (`stages`, the same rows on the To-do board and My Tasks: folding
// Inbox here folds it there), "make sure I have my seven" (ensure_my_columns), add, rename /
// Edit, move (menu and header drag), delete with its dialog. `byStage`: the board is grouped by
// my columns (the tools exist only then). Returns the BoardSource parts and the dialogs.
export function useMyColumns(columns: readonly MyColumn[], byStage: boolean, onError: (m: string) => void) {
  const db = useDb();
  const toast = useToast();
  const phone = useMedia("(max-width: 767px)");
  const stages = useCollection(db.stages.sort("sequence", "asc"));
  const stageCols = columns.filter((c) => c.stage);
  const stageIds = stageCols.map((c) => c.key);
  const [editing, setEditing] = useState<string | undefined>(); // column id in the Edit dialog
  const [deleting, setDeleting] = useState<string | undefined>(); // column id being confirmed
  const [addOpen, setAddOpen] = useState(false); // "+ Add column" (desktop) / "+ Column" (phone)
  const [drag, setDrag] = useState<{ id: string; gap?: number } | undefined>(); // a header being dragged
  const [showCol, setShowCol] = useState<string | undefined>(); // a column just added, on a phone
  const ensured = useRef(false);

  // Q12: a person who reaches the board with no columns gets Odoo's seven.
  const stagesDone = stages.loadState === "complete";
  useEffect(() => {
    if (stagesDone && stages.items.length === 0 && !ensured.current) {
      ensured.current = true;
      void db.run.ensure_my_columns.start({}).done;
    }
  }, [stagesDone, stages.items.length, db]);

  async function run(p: Promise<{ ok: boolean; error?: { message: string } }>) {
    const out = await p;
    if (!out.ok) onError(plainError(out.error?.message, "That didn't work"));
  }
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
  async function saveColumn(c: MyColumn, v: { label: string; fold?: boolean }): Promise<string | undefined> {
    if (!c.stage) return undefined;
    const out = await c.stage.save_column(v);
    return out.ok ? undefined : plainError(out.error.message, "Could not save the column");
  }
  async function moveColumn(c: MyColumn, after: string | undefined | null) {
    if (!c.stage || after === null) return;
    await run(c.stage.move_column(after === undefined ? {} : { after_id: Number(after) }));
  }
  async function deleteColumn(c: MyColumn) {
    const s = c.stage;
    if (!s) return;
    const to = neighbour(stageCols.map((x) => x.stage!), c.key);
    const count = c.cards.length;
    const out = await s.delete_column();
    if (!out.ok) onError(plainError(out.error.message, "Could not delete the column"));
    else toast(deletedToast(c.label, count, stageName(to?.column)));
  }
  // Header drag (chunk 07 mockups section 7): the gap the pointer is nearest, among my columns.
  function dragOverColumn(e: DragEvent, c: MyColumn) {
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
  const find = (key: string) => columns.find((c) => c.key === key);

  const parts = {
    columnTitle: (key: string): ReactNode | undefined => {
      const c = find(key);
      return byStage && c?.stage ? <ColumnTitle name={c.label} canRename phone={phone} onRename={(name) => saveColumn(c, { label: name })} /> : undefined;
    },
    columnMenu: (key: string, onFold: () => void): ReactNode => {
      const c = find(key);
      if (!byStage || !c?.stage) return null;
      const index = stageIds.indexOf(c.key);
      return (
        <ColumnMenu
          name={c.label}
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
    headerDrag: (key: string): HeaderDrag | undefined => {
      const c = find(key);
      if (!byStage || !c?.stage) return undefined;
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
        className={cn("min-h-9 shrink-0 rounded-full border border-dashed px-3 py-1.5 text-sm", addOpen ? "border-solid bg-primary text-primary-foreground" : "text-foreground")}
      >
        + Column
      </button>
    ) : undefined,
    beforeBoard: byStage && phone ? <AddColumn phone open={addOpen} onOpenChange={setAddOpen} onAdd={addColumn} /> : undefined,
    escape: () => setAddOpen(false),
  };

  const dialogs = (
    <>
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

  return { stages, stageCols, parts, dialogs, showCol };
}
