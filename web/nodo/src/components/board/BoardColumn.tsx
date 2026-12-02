import { useState, type DragEvent, type ReactNode } from "react";
import { observer } from "@vantage-ui/client/react";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plainError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { ProgressBar } from "./ProgressBar";
import { CARD_DRAG } from "./CardShell";
import type { BoardCard, BoardColumn as Column, BoardSource, HeaderDrag } from "./types";

// The thick bar that marks where a dragged header will land.
const DropBar = ({ side }: { side: "left" | "right" }) => (
  <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 w-1 rounded bg-primary", side === "left" ? "-left-2" : "-right-2")} />
);

type Props<C extends BoardCard> = {
  source: BoardSource<C>;
  column: Column<C>;
  folded: boolean;
  onUnfold: () => void;
  onFold: () => void;
  phoneHidden: boolean;
  adding: boolean;
  setAdding: (on: boolean) => void;
  addToken: number;
  onAdded: (id: string) => void;
  focused?: string;
  setFocused: (id: string) => void;
  onOpen: (id: string, opts?: { focus?: boolean }) => void;
  onError: (m: string) => void;
};

// One column of the shared board: its header (title, count, "+", menu), the progress bar
// whose segments filter it, the quick add, the cards and the empty "Add a …" slot; folded, a
// vertical strip. Drops: on the column (last) or on a card (just below it), through
// `source.move`.
function BoardColumnView<C extends BoardCard>({
  source,
  column,
  folded,
  onUnfold,
  onFold,
  phoneHidden,
  adding,
  setAdding,
  addToken,
  onAdded,
  focused,
  setFocused,
  onOpen,
  onError,
}: Props<C>) {
  const [over, setOver] = useState(false);
  const [segment, setSegment] = useState<string | undefined>();
  const tools: HeaderDrag | undefined = source.headerDrag?.(column);
  const cards = column.cards;
  const bar = source.segments(column);
  const visible = segment ? cards.filter((t) => bar.of(t) === segment) : cards;

  async function drop(cardId: string, afterId?: string) {
    setOver(false);
    const card = source.findCard(cardId);
    if (!card) return;
    const out = await source.move(card, column, afterId);
    if (!out.ok) onError(plainError(out.error?.message));
  }
  // A drop on the column itself puts the card last; on a card, just below it. While a header
  // is dragged, the columns take column drops instead.
  const dnd = tools?.columnDrag
    ? { onDragOver: tools.onColumnDragOver, onDrop: tools.onColumnDrop }
    : column.droppable
    ? {
        onDragOver: (e: DragEvent) => {
          e.preventDefault();
          setOver(true);
        },
        onDragLeave: () => setOver(false),
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          const dragged = e.dataTransfer.getData(CARD_DRAG);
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

  const title: ReactNode = source.columnTitle?.(column) ?? <h2 className="font-semibold">{column.label}</h2>;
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
          {title}
          {source.columnBadge?.(column)}
          {column.canAdd && (
            <Button variant="ghost" size="icon" className="ml-auto size-11 md:size-9" aria-label={`Add a ${source.noun} in ${column.label}`} onClick={() => setAdding(true)}>
              <Plus className="size-5" />
            </Button>
          )}
          {source.columnMenu?.(column, onFold)}
        </div>
        <ProgressBar segments={bar.all} total={cards.length} active={segment} onPick={setSegment} />
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3">
        {adding &&
          column.canAdd &&
          source.renderQuickAdd(column, {
            close: () => setAdding(false),
            focusToken: addToken,
            onAdded,
            onEdit: (id) => onOpen(id, { focus: true }),
            onArrowDown: () => cards[0] && setFocused(cards[0].id),
          })}
        {visible.map((t) => (
          <CardSlot key={`${column.key}-${t.id}`}>
            {source.renderCard(t, {
              column,
              focused: focused === t.id,
              onFocusCard: () => setFocused(t.id),
              onOpen: () => onOpen(t.id),
              onDropAfter: column.droppable ? (d, after) => void drop(d, after) : undefined,
            })}
          </CardSlot>
        ))}
        {cards.length === 0 && !adding && column.canAdd && (
          <button className="min-h-11 rounded-md border border-dashed py-6 text-sm text-muted-foreground" onClick={() => setAdding(true)}>
            Add a {source.noun}
          </button>
        )}
      </div>
    </section>
  );
}

// A keyed fragment: the column keys each card by column and id.
const CardSlot = ({ children }: { children: ReactNode }) => <>{children}</>;

export const BoardColumn = observer(BoardColumnView) as typeof BoardColumnView;
