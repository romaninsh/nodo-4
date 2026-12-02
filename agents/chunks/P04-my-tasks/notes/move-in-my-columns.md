# Moving a card between my columns on My Tasks (drag, Shift+arrows, "Move to")

Scenario: `tests/scenarios/my_tasks.yaml` `move-task-to-my-column` and its what-ifs. The
reorder inside a column waits for Q-M1.

## What Vantage already does

- `atomic: true` on a `kind: script` action: my link row, the task's stamps and any sequences
  land together or not at all.
- `hook: normalise` on `todo_user` / `task_user` stamps `write_uid` / `write_date` on the link
  row; `todo` / `task` stamp the task row.
- Row actions over the API; `fail("…")` reaches the web whole.
- Nothing else is Vantage's.

## What Odoo does (2026-12-02 11:26:50, task 259 Today → top of This Week, as Mitchell)

Rows before and after (psql), code `project_task.py` `personal_stage_type_id` (related to
`personal_stage_id.stage_id`, `readonly=False`, :220) and the kanban's `web_resequence`:

| row | what changed |
|---|---|
| my `project_task_user_rel` (255) | `stage_id` 6 → 7, `write_uid` 2, `write_date` now. Nobody else's row |
| the task (259) | `write_uid`, `write_date`; `stage_id`, `date_last_stage_update`, `duration_tracking`, `state` **unchanged** |
| messages, notifications, followers | none |
| the target column | Odoo's resequence: every **open** card in it, both kinds, in the project order (`priority desc, sequence, state, date_deadline, id desc`), renumbered from 0: 259=0, 139 (to-do)=1, 53 (R&D)=2, 103 (AGR)=3, 68 (to-do)=4; each written (`sequence`, write stamps). 127 (Done, hidden by Open) kept 10 |

So a project task's personal move is exactly To-do's `move_card` on a to-do (chunk 01:
move-and-priority.md), except that the column holds both kinds and is ordered the project way.

**The catch (Q-M1):** `project_task.sequence` is one column. The resequence renumbered tasks 53
and 103, which reorders them on the R&D and AGR boards for everyone, because I tidied my own
column. Odoo does this; it is also the shape of nodo's 2026-11-28 incident (README, Test
records), where To-do's move rewrote 13 project tasks' sequences.

## Anti-patterns left behind

- My personal planning silently reorders my team's project boards (above): Q-M1 recommends not
  carrying it over.

## Our design

### `action/move_my_card.yaml` (new)

`kind: script`, `label: Move to column`, `table: work_card`, `atomic: true`,
params `stage_id: int`, `after_id: int?`, `include_closed: bool?` (as `move_card`).

1. `target = personal_stage.get(stage_id)`; not mine → "That column is not one of yours".
2. My link row on this task: through `todo_user` for a to-do, `task_user` for a project task
   (the two keys of review P02 #14; see shared-pieces.md). None → "This task isn't in your
   columns". For a project task also `acc::require_task_write` (project users only, as Odoo's
   write rule).
3. Column changed → patch my link row's `stage_id`; patch the task row's `write_uid` (Odoo
   writes the task: only the audit columns change). Same column and no `after_id` → nothing.
4. Order, by Q-M1:
   - (a, Odoo's) the target column's open cards of both kinds through `lib/board/order.rhai`
     with the project comparator, `resequence`, patch each `sequence`;
   - (c, recommended) the same, but only the **to-dos** in the column are renumbered; a project
     task keeps its `sequence` and lands where the project order puts it.
5. Returns `#{ stage_id, sequence }`.

`lib/board/order.rhai` (review P01 #14): one insertion sort taking a comparator, plus
`todo_cmp` (from `lib/board.rhai cmp`) and `task_cmp` (from `lib/task/stage.rhai`); `move_card`,
`move_task` and `move_my_card` call it. `move_card` keeps the To-do board's own order and its
"to-dos only" column read (the To-do board shows no project tasks).

Rule exceptions: `move_my_card` is one line in `lib/access/body_checked_actions.yaml`, and the
`task_user` exceptions list (body checks above). The `todo_user` hook's project-task guard
accepts a patch of **my own** row that changes only `stage_id` between two of **my active**
columns (extend chunk 07's delete_column exception, which today requires the source column to
be archived).

## How it is checked

Scenario `move-task-to-my-column` (+ `move-todo-to-my-column`, `move-my-card-refusals`). The
reorder scenario is written after Q-M1. After building: one drag in nodo on a throwaway task,
compared with 259's rows, and Odoo's My Tasks shows it in the new column.
