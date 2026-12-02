import { useEffect, useRef, useState } from "react";
import { useCollection } from "@vantage-ui/client/react";
import { plainError } from "@/lib/errors";
import { useToast } from "@/components/Toast";
import { DeleteColumnDialog, EditColumnDialog, type EditValues } from "@/components/columns/ColumnDialogs";
import { deletedToast, neighbour, stageName } from "@/lib/columns";
import { useColumnTools } from "@/lib/useColumnTools";
import { resultText } from "@/lib/runResult";
import type { Stages } from "../vantage.gen";
import { useDb } from "../db";

// A column of my personal stages as a board draws it (To-do's board, My Tasks).
export type MyColumn = { key: string; label: string; fold: boolean; cards: readonly unknown[]; stage?: Stages };

// My personal columns and their tools, one place (P04, shared-pieces.md #7; To-do chunk 07):
// the columns themselves (`stages`, the same rows on the To-do board and My Tasks: folding
// Inbox here folds it there), "make sure I have my seven" (ensure_my_columns), add, rename /
// Edit, move (menu and header drag), delete with its dialog. `byStage`: the board is grouped by
// my columns (the tools exist only then). The header, menu, drag and add tiles are the shared
// lib/useColumnTools.tsx (P07 reuses them on a project board). Returns the BoardSource parts
// and the dialogs.
export function useMyColumns(columns: readonly MyColumn[], byStage: boolean, onError: (m: string) => void) {
  const db = useDb();
  const toast = useToast();
  const stages = useCollection(db.stages.sort("sequence", "asc"));
  const stageCols = columns.filter((c) => c.stage);
  const [editing, setEditing] = useState<string | undefined>(); // column id in the Edit dialog
  const [deleting, setDeleting] = useState<string | undefined>(); // column id being confirmed
  const ensured = useRef(false);

  // Q12: a person who reaches the board with no columns gets Odoo's seven.
  const stagesDone = stages.loadState === "complete";
  useEffect(() => {
    if (stagesDone && stages.items.length === 0 && !ensured.current) {
      ensured.current = true;
      void db.run.ensure_my_columns.start({}).done;
    }
  }, [stagesDone, stages.items.length, db]);

  const col = (key: string) => stageCols.find((c) => c.key === key);
  async function saveColumn(c: MyColumn | undefined, v: { label: string; fold?: boolean }): Promise<string | undefined> {
    if (!c?.stage) return undefined;
    const out = await c.stage.save_column(v);
    return out.ok ? undefined : plainError(out.error.message, "Could not save the column");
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

  const tools = useColumnTools(stageCols, byStage, true, {
    add: async (name) => {
      const r = db.run.add_column.start({ label: name });
      const out = await r.done;
      if (!out.ok) return { error: plainError(r.error?.message, "Could not add the column") };
      return { id: resultText(out.value, "id") };
    },
    rename: (key, name) => saveColumn(col(key), { label: name }),
    move: async (key, after) => {
      const s = col(key)?.stage;
      if (!s) return;
      const out = await s.move_column(after === undefined ? {} : { after_id: Number(after) });
      if (!out.ok) onError(plainError(out.error?.message, "That didn't work"));
    },
    edit: setEditing,
    remove: setDeleting,
  });

  const editCol = col(editing ?? "");
  const deleteCol = col(deleting ?? "");
  const deleteTo = deleteCol ? neighbour(stageCols.map((x) => x.stage!), deleteCol.key) : undefined;
  const phone = tools.phone;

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
          onAddColumn={() => tools.setAddOpen(true)}
        />
      )}
    </>
  );

  return { stages, stageCols, parts: tools.parts, dialogs, showCol: tools.showCol };
}
