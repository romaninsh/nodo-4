# Delete a project column, or archive it with its tasks

## What Vantage already does
- `atomic: true`: the stage, its link rows and the archived tasks land together.
- The confirmation is To-do's `DeleteColumnDialog` (Cancel focused, Enter never deletes); the
  Undo toast is the shared `Toast` with an action (P02's archive Undo).
- `archive_task`'s writes (`active` false and the stamps, no message) are already Odoo's
  archive; `archive_stage` writes the same per task.

## What the user sees (Odoo)
Column ⋮ → Delete (managers) opens the wizard "Delete Stage":
- **No task in the stage** (counting archived tasks and other projects' tasks): "Are you sure
  you want to delete these stages?" Delete / Discard (shots/07-odoo-delete-empty.png).
- **Tasks in it**: "You cannot delete stages containing tasks. You can either archive them or
  first delete all of their tasks." **Archive Stages** / Discard
  (shots/08-odoo-delete-with-tasks.png). When the stage is used by more than one project, a
  second dialog: "This will archive the stages and all the tasks they contain from the following
  projects: <list> Are you sure you want to continue?" Confirm / Discard.
- An archived stage disappears from the board. It comes back only from Configuration › Task
  Stages (Archived filter) → Unarchive, which asks "Would you like to unarchive all of the tasks
  contained in these stages as well?" Confirm / Discard (shots/09, 10).

## What the original's code does
- `project_task_kanban_model.js:_unlinkGroups` → `project.task.type:unlink_wizard`: the
  wizard's `project_ids` = the stage's projects plus every project with a task in it.
- `project_task_type_delete.py`: `tasks_count` = all tasks with this stage
  (`active_test=False`); `action_unlink` → `unlink()` (link rows go by cascade;
  `project_task.stage_id` is `ondelete='restrict'`); `action_archive` → `action_confirm`
  directly for one project, else the confirmation; `action_confirm`: **every task of the stage,
  any project, archived or not**, `active` false, then the stage `active` false.
- `project_task_type.py:action_unarchive`: when the stage has archived tasks, the unarchive
  wizard; `action_unarchive_task` unarchives **every** archived task of the stage (also those
  archived on their own before).
- Access: the wizard model is managers only (`ir.access.csv`).

## What the database shows
Project 20 (15:55): "AP7 Waiting" (53, empty) → Delete: stage 53 and link (20, 53) gone; other
stages untouched. "Tests" (51) with tasks 266 "AP7 task one" and 267 "AP7 task two" → Archive
Stages: stage 51 `active f`, tasks 266 and 267 `active f`, all three with one `write_date`
(15:55:19); the link row (20, 51) **stays**; no message, no activity change, `stage_id` of the
tasks unchanged. Unarchive from the stage form + Confirm (15:56): stage and both tasks active
again.

## Anti-patterns
- **One board archives other projects' work.** "Archive Stages" on Office Design's "In Progress"
  would archive 18 active tasks of 5 other projects (of the 11 that use it); the list of
  projects is the only warning, with no counts. Ours names how many tasks of other projects would go (Q-P7-2).
- **The way back is somewhere else.** The archived column vanishes and only a configuration list
  can restore it. Ours: Undo in the toast right after (Q-P7-3); the full list of archived
  columns comes with P17.
- **"Delete" that can't delete.** The menu says Delete, the dialog says you can't. Ours: the
  dialog's title and button say what will happen ("Archive column "Tests"?" / "Archive column
  and 2 tasks").

## Our design
Menu item **Delete…** opens one of three dialogs (mockups/project-columns.html §3), using
`project_column.task_count`, `archived_task_count`, `other_task_count`, `other_projects`:
1. **Empty everywhere** (no task of any project, archived included): "Delete column "AP7
   Waiting"?" "It has no tasks." Cancel / **Delete** → `delete_stage`.
2. **Holds tasks** (recommended Q-P7-2 B, "this project only"): "Archive column "Tests"?" "Its 2
   tasks will be archived too (and 1 already archived stays archived). You can bring them back
   with Undo." When shared: "Other projects keep the column and their tasks: Research &
   Development, Renovations and 9 others." Cancel / **Archive column and 2 tasks** →
   `archive_stage`.
   Under Q-P7-2 A (as Odoo) the shared variant says instead "This also archives 18 tasks in 5
   other projects: …" and the button "Archive column and 33 tasks".
3. **The last column of the board**: allowed (Odoo allows a project with no stages); the
   board then shows the empty state with "+ Add column".

Actions:
- **`delete_stage`** (row action on `project_column`, `atomic: true`, no params): manager
  check; refuses when any task (any project, archived too) has this stage: "This column still
  holds tasks; archive it instead" (the dialog never offers it then); when the stage is linked
  to other projects (recommended B): delete only this project's link row ("removed from this
  board"; the stage stays for the others); else delete the link rows and the stage. Returns
  `#{ deleted: bool, unlinked: true }`.
- **`archive_stage`** (row action on `project_column`, `atomic: true`, no params): manager
  check. **B (recommended)**: patch `active: false` on this project's ACTIVE tasks with this
  stage (sub-tasks of this project in it too); when the stage has no other project: stage
  `active: false` (link row kept, as Odoo); when shared: delete this project's link row instead
  (the stage stays active for the others; this project's archived tasks keep `stage_id`, as
  Odoo's archived tasks do). **A (as Odoo)**: every active task of the stage in every project,
  then the stage `active: false`. Returns `#{ stage_id, task_ids, archived_stage: bool,
  unlinked: bool }` for Undo.
- **`unarchive_stage`** (top level, `atomic: true`; params `project_id`, `stage_id`,
  `task_ids: array`, `unlinked: bool`): manager check; puts the link row back if it was removed,
  the stage `active: true` if it was archived, and `active: true` on exactly those `task_ids`
  that are still archived with that stage (Q-P7-3: not "every archived task of the stage" as
  Odoo's wizard does, so tasks archived on their own stay archived). Returns `#{ stage_id }`.

Note for B: Odoo's own rows stay valid: an archived task whose stage is no longer linked to its
project is what Odoo shows when you unarchive it (`_read_group_stage_ids` adds stages that hold
tasks of the project), so the task reappears in a column of its own in Odoo; our board shows
the column again only after Undo. Checked in the database: today no active task sits in a stage
not linked to its project.

## How it is checked
- Scenarios: project_columns.yaml `delete-empty-column`, `delete-refused-with-tasks`,
  `archive-column-with-tasks`, `archive-shared-column`, `undo-archive`, `archive-not-manager`.
- After building: archive a column of the throwaway project in nodo, open the project in Odoo
  (column gone, tasks in the Archived filter), Undo, Odoo shows them again.
