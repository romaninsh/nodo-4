# One-click actions on a task card: state, priority, colour

Scenario: `project_board.yaml` `set-state-from-card`, `set-state-refusals`,
`set-priority-from-card`. One-click actions on the board stay immediate (README, "forms save
explicitly"; board clicks are not forms).

## What Vantage already does

- Row actions on the `board_tasks` entity, `fail(...)` refusals, `atomic` writes; the task hook
  stamps `write_uid` / `write_date`. Nothing to build.

## What Odoo does

- **State button** (`project_task_state_selection`, `is_toggle_mode: false`): a menu of In
  Progress, Changes Requested, Approved, Cancelled, Done (shot 05). Writing `state`
  (project_task.py:1439): `date_last_stage_update` = now; if the project allows dependencies
  and the task is still blocked by an open task and the new state is open → `04_waiting_normal`
  instead; tracking message, `message_type` tracking, subtype of the new state (In Progress 31,
  Changes Requested 32, Approved 33, Cancelled 34, Done 35, Waiting 36), one line
  `In Progress → <b>Changes Requested</b> <i>(State)</i>`, posted under the newest message,
  company and signature (message 5340, 01:15:10). Stage untouched.
  Side effects of closing: the next occurrence of a **recurring** task (`_inverse_state`,
  P11), and **dependants** waiting on it go back to In Progress (stored compute `_compute_state`,
  P10). Office Design has 2 recurring tasks (38, 39) and 22 dependency links in the database.
- **Priority stars** (`priority` widget, 3 stars on a task): the same field and tracking as a
  to-do's (`Low priority → <b>Medium priority</b> <i>(Priority)</i>` logged as a note,
  subtype 2), chunk 01's `set_priority` rules (a click on the lit top star clears it).
- **Colour** (card ⋮): `color` only, plus write stamps, no message (chunk 10's study on a
  to-do; the same model).

## Our design

- `action/set_task_state.yaml`: `table: task`, `atomic: true`, param `state` (one of the five
  menu states, else "Pick In Progress, Changes Requested, Approved, Cancelled or Done").
  `acc::require_task_write`; no change → nothing written. `b::apply_state` is generalised to
  any target state (`lib/task/fields.rhai` `apply_state_to(row, next, at)`, To-do's
  `apply_state(row, done, at)` calls it). When the target is open and `is_blocked` → writes
  `04_waiting_normal` (Odoo :1443). Closing a task with dependants waiting or a recurring task:
  **Q-B3** (recommended: refuse with words until P10 / P11 build the follow-up). Notifications
  of the state subtype's followers as move-task.md (inbox / `notify_email`).
- `action/set_task_priority.yaml`: `table: task`; the body of To-do's `set_priority` with
  `acc::require_task_write` instead of the to-do guard (share the body through
  `lib/task/fields.rhai`, not a copy).
- `action/set_task_color.yaml` (if Q-B4 = yes): To-do's `set_color` with the task guard; the
  colour range check moves to `table/task.yaml`'s hook (as `todo.yaml`'s).
- Web: `TaskCard`'s footer `TaskStateButton` (`components/board/TaskStateButton.tsx`): the
  circle with Odoo's icon per state, a dropdown on a computer, a bottom sheet on a phone; the
  card's optimistic state as To-do's done tick (`stateOverride`); keyboard `S` (or `D`, Q-B8)
  opens it on the focused card; `0`-`3` set priority (To-do's keys).

## How it is checked

The three scenarios; after building, one state change on a throwaway task compared with 232's
message 5340 in Odoo.
