# Add a column to a project board

## What Vantage already does
- The insert of the stage and its link row under the rules (`task_stage`, `project_column`),
  `atomic: true` so both land together, the write stamps (the tables' `normalise`), live updates.
- The web tile: To-do's `AddColumn` ("+ Add column", Enter adds and keeps the input open, Esc
  closes). Nothing new.

## What the user sees (Odoo)
After the last column of a project board (managers only), a "»" tile "Add column" ("Add Stage"
on a phone). Click → input "Stage..." with ✓ and ✗; Enter adds the column at the end and keeps
the input open (shots/03-odoo-add-column.png). On an empty board (no stages) the input is open
at once, with "No stage yet, let's create some! Lack of inspiration? See examples"
(shots/01-odoo-new-project-board.png, 02-odoo-stage-examples.png).

## What the original's code does
- `canCreateGroup`: managers, on a project's board grouped by stage.
- `name_create` on `project.task.type` with `default_project_id` in the context:
  `project_ids` = [this project] (`_get_default_project_ids`), `user_id` False
  (`_default_user_id` is False when `default_project_id` is set), `sequence` default 1, the
  rating defaults; `rating_request_deadline` = now + 30 days (`monthly`).
- Then the browser's `resequence` renumbers **every column of the board** from its lowest
  sequence (the new one's 1 breaks the order).
- "See examples" (`project_task_kanban_examples.js`): 12 sets; "Use This For My Project"
  creates each column the same way (`columns` open, `foldedColumns` with `fold` true) and
  renumbers 0..n.

## What the database shows
Project 20 (2026-12-02 15:53): "Use This For My Project" on Software Development → stages 48-52
Backlog, Specifications, Development, Tests, Delivered (`fold` true on Delivered only, NULL on
the others), sequences 0-4, `user_id` NULL, `rating_status` stage / monthly,
`rotting_threshold_days` 0, `auto_validation_state` f, `rating_request_deadline` now + 30 days
(seconds), link rows (20, 48..52). Then "AP7 Waiting" added → stage 53 `{"en_US": "AP7
Waiting"}`, sequence 5, `fold` NULL, link (20, 53), and **all six rows rewritten** (one shared
`write_date` 15:53:51). No message, no task.

## Anti-patterns
- Renumbering every column to add one. With shared stages this rewrites stages of 11 other
  projects (New / In Progress / Done) for no change of order. Ours: `max(sequence of this
  board) + 1`, nothing else written; Odoo shows the same order.

## Our design
- Action **`add_stage`** (`kind: script`, top level, `atomic: true`; params `project_id: int`,
  `label: string`). Refusals: not signed in; `session.is_project_manager` not true → "Only
  project managers can add columns"; the project not readable or archived → "You can't open
  this project" / "This project is archived"; empty label after trim → "Give the column a name".
  Writes `task_stage` from `lib/board/stage.rhai:new_stage(label, session.lang, (), top + 1, ())`
  (`fold` NULL, as Odoo's add; groundwork.md "One stage-defaults helper"), then the link row
  `project_column` `{ project_id, type_id }`. `top` = the highest `sequence` among this
  project's active columns (0 when none: the first column gets 1). Returns `#{ id, project_id }`.
  Duplicate names allowed (Odoo has no unique rule).
- Board: `boardEnd` = `AddColumn` for managers (labels "+ Add column" / "Column name"); the empty
  board (project made in Odoo with no stages) shows the same tile open, with "This project has
  no columns yet. Add the first one." (managers) or P01's "Ask a project manager to add them."
  (others). "See examples" is Q-P7-4 (recommended: leave out; nodo's own New project already
  gives four columns, Q-P6-1).

## How it is checked
- Scenarios: project_columns.yaml `add-column`, `add-empty`, `add-not-manager`.
- After building: add one in nodo on a throwaway project and open its board in Odoo (last, open,
  the others' sequences unchanged).
