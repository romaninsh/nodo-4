# Reorder a project board's columns

## What Vantage already does
- `lib/board.rhai:resequence(cols, moved, after_id)` (Odoo's resequence, used by `move_card`
  and To-do's `move_column`): fits unchanged. `atomic: true` for the renumbered rows. Live
  updates. The header drag and Move left / right are To-do's (`headerDrag`, `ColumnMenu`).

## What the user sees (Odoo)
A manager drags a column header between two others; folded strips drag too. No message.

## What the original's code does
`kanban_renderer.js` groups draggable → `dynamic_group_list.js:resequence` →
`utils.js:resequence`: the moved range renumbered from its lowest sequence when the order is
strictly increasing, otherwise every column from `min || 0`; `web_resequence` writes
`sequence` row by row.

## What the database shows
Project 20 (15:54:57): "AP7 Waiting" (53, sequence 5) dragged before Specifications: Backlog 0,
AP7 Waiting 1, Specifications 2, Development 3, Tests 4, Delivered 5; **all six rows** got the
same new `write_date` (Backlog's sequence didn't change). No task, no message.

## Anti-patterns
- Writing unchanged rows. With shared stages Odoo's drag on Office Design rewrites New / In
  Progress / Done / Cancelled, which 11 other projects use: their order changes too (the
  sequences are the stage's, not the board's). That part can't be avoided while the stage is
  shared (one `sequence` per stage); ours writes only the rows whose sequence changes, and the
  shared note (Q-P7-1) covers it in the Edit dialog. Move left / right on a shared column: no
  extra prompt (an order change is easy to undo).

## Our design
- Action **`move_stage`** (row action on `project_column`, `atomic: true`; param
  `after_id: int` optional = the stage id after which it goes, none = first). Manager check;
  reads THIS project's active columns in `sequence, id` order (through `project_column`);
  `after_id` must be one of them ("That column isn't on this board"); `b::resequence`; patches
  only the stages whose sequence changes. Returns `#{ moved, sequences }`.
- Web: header drag with the drop marker (To-do's), Move left / right in the menu.

## How it is checked
Scenarios: project_columns.yaml `move-column` (Office Design: Cancelled before Done → only the
rows whose sequence changes are written), `move-not-on-board`.
