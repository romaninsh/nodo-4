import { useState, type DragEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useMedia } from "@/lib/useMedia";
import { ColumnTitle } from "@/components/columns/ColumnTitle";
import { ColumnMenu } from "@/components/columns/ColumnMenu";
import { AddColumn } from "@/components/columns/AddColumn";
import { dropAfter, stepAfter } from "@/lib/columns";
import type { HeaderDrag } from "@/components/board/types";

// A board column the tools can work on: its key (the stage id) and its shown name.
export type ToolColumn = { key: string; label: string };

// What a board does with its columns (To-do's my columns, a project's stages). Each returns
// the refusal in words, or undefined. `move`'s after: undefined = first.
export type ColumnOps = {
  add(name: string): Promise<{ error?: string; id?: string }>;
  rename(key: string, name: string): Promise<string | undefined>;
  move(key: string, after: string | undefined): Promise<void>;
  edit(key: string): void; // opens the board's own Edit dialog
  remove(key: string): void; // opens the board's own Delete dialog
};

// The column tools of a board, one place (To-do chunk 07, reused by P07's project board): the
// renamable title, the ⋯ menu, header drag, Move left / right, "+ Add column" (desktop tile,
// phone pill and sheet). `columns`: the board's own columns in order (the only ones with
// tools); `on`: the board is grouped by them; `manage`: this person may change them (otherwise
// the menu holds Fold only, the title is plain and there is no add or drag). The board keeps
// its own dialogs (ops.edit / ops.remove open them).
export function useColumnTools(columns: readonly ToolColumn[], on: boolean, manage: boolean, ops: ColumnOps) {
  const phone = useMedia("(max-width: 767px)");
  const ids = columns.map((c) => c.key);
  const [addOpen, setAddOpen] = useState(false); // "+ Add column" (desktop) / "+ Column" (phone)
  const [drag, setDrag] = useState<{ id: string; gap?: number } | undefined>(); // a header being dragged
  const [showCol, setShowCol] = useState<string | undefined>(); // a column just added, on a phone
  const find = (key: string) => (on ? columns.find((c) => c.key === key) : undefined);
  const tools = on && manage;

  async function add(name: string): Promise<string | undefined> {
    const out = await ops.add(name);
    if (out.error) return out.error;
    if (phone && out.id !== undefined) {
      setShowCol(out.id);
      setAddOpen(false);
    }
    return undefined;
  }
  function move(key: string, after: string | undefined | null) {
    if (after !== null) void ops.move(key, after);
  }
  // Header drag (chunk 07 mockups section 7): the gap the pointer is nearest, among the columns.
  function dragOverColumn(e: DragEvent, c: ToolColumn) {
    if (!drag) return;
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const i = ids.indexOf(c.key);
    const gap = e.clientX > r.left + r.width / 2 ? i + 1 : i;
    if (gap !== drag.gap) setDrag({ ...drag, gap });
  }
  function dropColumn() {
    const d = drag;
    setDrag(undefined);
    if (!d || d.gap === undefined) return;
    move(d.id, dropAfter(ids, d.id, d.gap));
  }

  const parts = {
    columnTitle: (key: string): ReactNode | undefined => {
      const c = find(key);
      return tools && c ? <ColumnTitle name={c.label} canRename phone={phone} onRename={(name) => ops.rename(c.key, name)} /> : undefined;
    },
    columnMenu: (key: string, onFold: () => void): ReactNode => {
      const c = find(key);
      if (!c || (!manage && phone)) return null; // a phone has no Fold, so a reader's menu would be empty
      const index = ids.indexOf(c.key);
      return (
        <ColumnMenu
          name={c.label}
          phone={phone}
          manage={manage}
          canLeft={index > 0}
          canRight={index < ids.length - 1}
          onFold={onFold}
          onEdit={() => ops.edit(c.key)}
          onLeft={() => move(c.key, stepAfter(ids, c.key, -1))}
          onRight={() => move(c.key, stepAfter(ids, c.key, 1))}
          onDelete={() => ops.remove(c.key)}
        />
      );
    },
    headerDrag: (key: string): HeaderDrag | undefined => {
      const c = find(key);
      if (!tools || !c) return undefined;
      const i = ids.indexOf(c.key);
      return {
        phone,
        dragging: drag?.id === c.key,
        dropBefore: !!drag && drag.gap === i && dropAfter(ids, drag.id, drag.gap) !== null,
        dropAfterLast: !!drag && drag.gap === ids.length && i === ids.length - 1 && dropAfter(ids, drag.id, drag.gap) !== null,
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
    boardEnd: tools && !phone ? <AddColumn open={addOpen} onOpenChange={setAddOpen} onAdd={add} /> : undefined,
    pillsEnd: tools ? (
      <button
        onClick={() => setAddOpen((o) => !o)}
        aria-expanded={addOpen}
        className={cn("min-h-9 shrink-0 rounded-full border border-dashed px-3 py-1.5 text-sm", addOpen ? "border-solid bg-primary text-primary-foreground" : "text-foreground")}
      >
        + Column
      </button>
    ) : undefined,
    beforeBoard: tools && phone ? <AddColumn phone open={addOpen} onOpenChange={setAddOpen} onAdd={add} /> : undefined,
    escape: () => setAddOpen(false),
  };

  return { parts, phone, addOpen, setAddOpen, add, showCol };
}
