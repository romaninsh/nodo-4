# One shared board for To-do, each project and (P04) My Tasks

Decision (the user, Q-P3, 2026-12-02): one board component; a project's board groups by the
project's stages, not personal columns; its cards add customer, milestone and sub-task count.
To-do must look and work exactly as it does now.

## What Vantage already does

- Live rows: `useCollection` over an API entity, refreshed by Postgres NOTIFY
  (`postgres: listen:` on the table); nothing to build per board.
- Server-side order and filters: the entity's `filter:` / `sortable:` whitelists and one
  sortable key column (`board_rank` on `todo`); the web never sorts or filters rows itself.
- Writes: row actions over the API (`record.move_card(...)`); refusals come back as the
  action's `fail(...)` text (`lib/errors.ts plainError`).
- Nothing else here is Vantage's: the board is our React component in `web/nodo/`.

## What exists (web/nodo/src)

`pages/Board.tsx` (637 lines) is the To-do board and holds everything in one file: columns
from `useBoardData` (personal stages, or priority / deadline / tag groups), fold memory per
browser, phone strip and swipe, keyboard (arrows, Shift+arrows move, Enter, D, 0-3, C, N, /, ?),
the activity progress bar (Planned / Today / Overdue / Other) with segment filter, drag and drop
of cards (`move_card` / `set_priority`), quick add per column, the column tools of chunk 07
(rename, Edit, move, delete, header drag, Add column), and the "No to-do found" empty state.
`components/TodoCard.tsx` is the card.

## Our design: split mechanics from content

New folder `web/nodo/src/components/board/`:

| file | what it is |
|---|---|
| `Board.tsx` | `Board<C>`: the columns strip, phone pills + swipe, fold/unfold, card drag and drop with drop-after, keyboard focus walk, `N` / toolbar New → quick add, the empty-board slot. Knows nothing about to-dos or tasks |
| `BoardColumn.tsx` | one column: header (title slot, count, `+`, menu slot), progress bar (segments from the source, click filters the column), the card list, the "Add a …" empty slot, folded rendering |
| `ProgressBar.tsx` | the segmented bar, from `Segment[]` (key, label, colour, count); today's inline bar moves here |
| `CardShell.tsx` | the parts every card shares: focus ring, drag source, drop-after line, colour line, title, dimming of closed cards, the "fresh" highlight, tag chips, deadline line, priority stars, assignee avatars, a footer slot. `TodoCard` and `TaskCard` are thin wrappers that fill its slots |
| `types.ts` | `BoardSource` (below) |

```ts
// web/nodo/src/components/board/types.ts (names binding)
export type BoardCard = { id: string; name: string | null };
export type BoardColumn<C extends BoardCard> = {
  key: string; label: string; fold: boolean; cards: C[];
  canAdd: boolean;          // "+" and the empty "Add a …" button
  droppable: boolean;       // cards may be dropped here (stage or priority columns)
};
export type BoardSource<C extends BoardCard> = {
  columns: BoardColumn<C>[];
  loading: boolean;
  noun: string;                                   // "to-do" | "task": "Add a to-do", "No task found"
  segments(cards: C[]): Segment[];                // the column's progress bar
  move(card: C, column: BoardColumn<C>, afterId?: string): Promise<Result>;
  renderCard(card: C, ctx: CardContext): ReactNode;
  renderQuickAdd(column: BoardColumn<C>, ctx: QuickAddContext): ReactNode;
  columnTitle?(column: BoardColumn<C>): ReactNode; // To-do: the renamable title (chunk 07)
  columnMenu?(column: BoardColumn<C>): ReactNode;  // To-do: ColumnMenu; Project: none in P01 (P07)
  boardEnd?: ReactNode;                            // To-do: "+ Add column"
  keys: { priority?(card: C, p: string): void; done?(card: C): void; colour?(card: C): void; shiftMove: boolean };
  empty?: ReactNode;                               // the empty-board message
  foldKey: string;                                 // localStorage key for folds: "todo:<uid>" / "project:<id>:<uid>"
};
```

- `pages/TodoBoard.tsx` = `Board` + `useTodoBoard()` (today's `useBoardData`, unchanged rows)
  + `TodoCard` + today's column tools. `pages/Board.tsx` is deleted once nothing imports it.
- `pages/ProjectBoard.tsx` = `Board` + `useProjectBoard(projectId)` + `TaskCard`
  (project-board.md).
- P04 My Tasks = `Board` + a source over my personal columns with to-dos and tasks together.

## To-do must not change

- Same DOM text, labels, aria labels, keys, phone behaviour and colours. The refactor is a move,
  not a redesign: today's web tests (vitest, ~141) and every scenario stay green unchanged, and
  the gallery's board sections look the same.
- Checked by: the web tests; a side-by-side screenshot of `/todo` before and after at 1440×900
  and 390×844 (same records); keyboard walk (arrows, Shift+→, D, 1, C, N); drag between columns
  and inside one; fold memory survives a reload; Add/rename/move/delete column.

## The board's states (mockups/board-states.html)

| state | To-do | Project |
|---|---|---|
| loading | "Loading…" | same |
| no columns | "Setting up your columns…" (creates the seven) | "This project has no stages yet." + (managers) "Stages come with P07" note; no quick add |
| empty, default filters | "No to-do found. Let's create one!" + text + New to-do | "No task found. Let's create one!" + "Add a task in New" button |
| empty, filtered | columns with nothing in them, no message | same, plus "Clear filters" in the search bar |
| column empty | dashed "Add a to-do" | dashed "Add a task" (when the column allows adding) |
| folded column | vertical title with count | same; Odoo folds Cancelled by default |
| a move refused | red alert bar with the refusal, card back in place | same |
| drag over a column | ring; drop line under the hovered card | same |
| a card just added | top of its column, highlighted | same |

## How it is checked

Display only: web unit tests for `Board` with two sources (to-do sample, task sample) in the
gallery (`/gallery#board`), every state above; no scenario (no business rule).
