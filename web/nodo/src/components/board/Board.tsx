import { useEffect, useRef, useState } from "react";
import { observer } from "@vantage-ui/client/react";
import { cn } from "@/lib/utils";
import { useMedia } from "@/lib/useMedia";
import { isFolded, loadFolds, saveFolds, setFold, type Folds } from "@/lib/columns";
import { BoardColumn } from "./BoardColumn";
import type { BoardCard, BoardColumn as Column, BoardSource } from "./types";

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

export type BoardProps<C extends BoardCard> = {
  source: BoardSource<C>;
  searchRef: React.RefObject<HTMLInputElement | null>;
  onError: (m: string) => void;
  onHelp: () => void;
  newSignal: number; // bumped by the toolbar's "New"
  onOpen: (id: string, opts?: { focus?: boolean }) => void;
  onOrder: (ids: string[]) => void; // the cards in the order shown, for the panel's pager
  onAdded?: (column: Column<C>, id: string) => void; // a quick add's new card (shown on top)
  show?: string; // a column to show on a phone (To-do: the column just added)
};

// The shared board (P01, shared-board.md): the columns strip, phone pills and swipe, folds
// remembered per browser, card drag and drop, the keyboard walk (arrows, Enter, N, /, ?, and
// the source's own keys), the quick add per column and the empty-board slot. It knows nothing
// about to-dos or tasks: the source does.
function BoardView<C extends BoardCard>({ source, searchRef, onError, onHelp, newSignal, onOpen, onOrder, onAdded, show }: BoardProps<C>) {
  const { columns, loading } = source;
  const phone = useMedia("(max-width: 767px)");
  // Folds remembered in this browser, over each column's fold by default (To-do's Q-C5).
  const [folds, setFolds] = useState<Folds>(() => loadFolds(source.foldKey));
  const foldColumn = (c: Column<C>, folded: boolean) =>
    setFolds((f) => {
      const next = setFold(f, c.key, folded, c.fold);
      saveFolds(source.foldKey, next);
      return next;
    });
  const [current, setCurrent] = useState<string | undefined>(); // the column shown on a phone
  const [adding, setAdding] = useState<string | undefined>(); // column key with the quick add open
  const [focused, setFocused] = useState<string | undefined>();
  const [addToken, setAddToken] = useState(0); // N / New on an open quick add focuses its title
  useEffect(() => {
    if (show) setCurrent(show);
  }, [show]);

  const isOpen = (c: Column<C>) => (c.remember ? !isFolded(folds, c.key, c.fold) : !c.fold);
  const shown = current && columns.some((c) => c.key === current) ? current : (columns.find((c) => !c.fold) ?? columns[0])?.key;
  // The cards the keys walk over, column by column, as drawn.
  const grid = columns.filter(isOpen).map((c) => ({ key: c.key, ids: c.cards.map((t) => t.id) }));

  // The panel's pager walks the cards in this order (columns left to right, top to bottom).
  const order = grid.flatMap((c) => c.ids).join(",");
  useEffect(() => onOrder(order ? order.split(",") : []), [order, onOrder]);

  useEffect(() => {
    if (focused) document.querySelector<HTMLElement>(`[data-card-id="${focused}"]`)?.focus();
  }, [focused]);

  // Keyboard: single keys only when not typing.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e: KeyboardEvent) => {
    // An open menu (the area switcher, a card's menu) has the keys: arrows and Enter are its.
    if (document.querySelector("[role=dialog], [role=menu]")) return;
    // Enter on a button or link presses it, not the focused card.
    if (e.key === "Enter" && e.target instanceof Element && e.target.closest("button, a")) return;
    if (e.key === "Escape") {
      setAdding(undefined);
      source.keys.escape?.();
      return;
    }
    if (e.altKey && (e.key === "c" || e.key === "C" || e.code === "KeyC")) {
      e.preventDefault();
      openAdd();
      return;
    }
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const pos = locate(focused);
    const card = focused ? source.findCard(focused) : undefined;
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
    } else if (k.startsWith("Arrow") && e.shiftKey && card && pos && source.keys.shiftMove) {
      e.preventDefault();
      const col = columns.find((c) => c.key === grid[pos.col]?.key);
      if (col && (k === "ArrowLeft" || k === "ArrowRight")) source.keys.shiftMove(card, k === "ArrowLeft" ? -1 : 1, col);
    } else if (k === "Enter" && card) {
      onOpen(card.id);
    } else if ((k === "d" || k === "D") && card && source.keys.done) {
      source.keys.done(card);
    } else if (["0", "1", "2", "3"].includes(k) && card && source.keys.priority) {
      source.keys.priority(card, k);
    } else if ((k === "c" || k === "C") && card && source.keys.colour) {
      e.preventDefault();
      source.keys.colour(card);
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
    const key = pos ? grid[pos.col]!.key : (columns.find((c) => !c.fold && c.canAdd) ?? columns.find((c) => c.canAdd))?.key;
    if (!key || !columns.find((c) => c.key === key)?.canAdd) return;
    setCurrent(key);
    setAdding(key);
    setAddToken((n) => n + 1);
  }
  // The toolbar's "New" opens the quick add like N.
  const lastNew = useRef(newSignal);
  useEffect(() => {
    if (newSignal !== lastNew.current) {
      lastNew.current = newSignal;
      openAdd();
    }
  });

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
        {source.pillsEnd}
      </nav>
      {source.beforeBoard}

      {loading ? (
        <p className="p-6 text-muted-foreground">Loading…</p>
      ) : columns.length === 0 && source.noColumns ? (
        source.noColumns
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <main className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-3" onDragEnd={() => source.onDragEnd?.()}>
            {columns.map((c) => (
              <BoardColumn
                key={c.key}
                source={source}
                column={c}
                folded={!isOpen(c) && !phone /* a phone shows one column at a time, open */}
                onUnfold={() => foldColumn(c, false)}
                onFold={() => foldColumn(c, true)}
                phoneHidden={c.key !== shown}
                adding={adding === c.key}
                setAdding={(on) => setAdding(on ? c.key : undefined)}
                addToken={addToken}
                onAdded={(id) => onAdded?.(c, id)}
                focused={focused}
                setFocused={setFocused}
                onOpen={onOpen}
                onError={onError}
              />
            ))}
            {source.boardEnd}
          </main>
          {source.empty?.(openAdd)}
        </div>
      )}
    </>
  );
}

export const Board = observer(BoardView) as typeof BoardView;
