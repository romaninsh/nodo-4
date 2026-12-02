// The shared board (P01, agents/chunks/P01-boards/notes/shared-board.md): `Board` draws
// columns, phone pills, folds, drag and drop and the keyboard; a `BoardSource` says what the
// columns hold and what a card, a quick add and a move are. To-do and each project's board
// are two sources; P04's My Tasks will be a third.
import type { DragEvent, ReactNode } from "react";

export type BoardCard = { id: string; name: string | null };

// One segment of a column's progress bar (To-do: activities; Project: states).
export type Segment = { key: string; label: string; colour: string; count: number };

export type BoardColumn<C extends BoardCard> = {
  key: string;
  label: string;
  fold: boolean; // folded by default
  cards: C[];
  canAdd: boolean; // "+" and the empty "Add a …" button
  droppable: boolean; // cards may be dropped here
  remember: boolean; // folds of this column are remembered in this browser
};

export type Result = { ok: boolean; error?: { message: string } };

// What a column's header drag (To-do's chunk 07 column tools) needs; boards without it pass none.
export type HeaderDrag = {
  phone: boolean;
  dragging: boolean;
  dropBefore: boolean;
  dropAfterLast: boolean;
  onDragStart: (e: DragEvent) => void;
  columnDrag: boolean;
  onColumnDragOver: (e: DragEvent) => void;
  onColumnDrop: (e: DragEvent) => void;
};

export type CardContext<C extends BoardCard> = {
  column: BoardColumn<C>;
  focused: boolean;
  onFocusCard: () => void;
  onOpen: () => void;
  // A drop on this card (puts the dragged card just below it); undefined: no dropping here.
  onDropAfter?: (dragged: string, after: string) => void;
};

export type QuickAddContext = {
  close: () => void;
  focusToken: number;
  onAdded: (id: string) => void;
  onEdit: (id: string) => void;
  onArrowDown: () => void;
};

export type BoardSource<C extends BoardCard> = {
  columns: BoardColumn<C>[];
  loading: boolean;
  noun: string; // "to-do" | "task": "Add a to-do", "Add a task in New"
  foldKey: number | string; // localStorage key for folds: the uid (To-do) / "project.<id>.<uid>"
  segments(column: BoardColumn<C>): { all: Segment[]; of: (card: C) => string };
  move(card: C, column: BoardColumn<C>, afterId?: string): Promise<Result>;
  findCard(id: string): C | undefined;
  renderCard(card: C, ctx: CardContext<C>): ReactNode;
  renderQuickAdd(column: BoardColumn<C>, ctx: QuickAddContext): ReactNode;
  columnTitle?(column: BoardColumn<C>): ReactNode; // To-do: the renamable title (chunk 07)
  columnBadge?(column: BoardColumn<C>): ReactNode; // Project: the email / rating cue (Q-B6)
  columnMenu?(column: BoardColumn<C>, onFold: () => void): ReactNode; // To-do: ColumnMenu
  headerDrag?(column: BoardColumn<C>): HeaderDrag | undefined; // To-do: header drag
  boardEnd?: ReactNode; // To-do: "+ Add column"
  pillsEnd?: ReactNode; // To-do: "+ Column" on a phone
  beforeBoard?: ReactNode; // To-do: the phone's Add column sheet
  noColumns?: ReactNode; // To-do: "Setting up your columns…"; Project: "no stages yet"
  empty?: (openAdd: () => void) => ReactNode; // the empty-board message
  keys: {
    priority?(card: C, p: string): void;
    done?(card: C): void; // D
    colour?(card: C): void; // C
    shiftMove?(card: C, dir: -1 | 1, column: BoardColumn<C>): void; // Shift+←/→
    escape?(): void; // Esc also closes the source's own pop-ups (To-do: Add column)
  };
  onDragEnd?(): void; // a drag over the board ended (To-do: the header drag)
  addColumnKey?(focusedColumn?: string): string | undefined; // the column N opens the quick add in
};
