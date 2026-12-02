# After the conversion: where you land, and what nodo-4 refuses

Applies to a conversion made in nodo-4 and to one made in Odoo (anyone can still convert
there).

## What Vantage already does

- The `todo` row rule (`project_id IS NULL AND parent_id IS NULL …`) drops the row from every
  to-do read once `project_id` is set: board, list, calendar, activities, search. The `todos`
  collection is live (NOTIFY on `project_task`), so the card leaves every open board without a
  reload.
- The `todo`, `todo_user` and `todo_tag` hooks refuse every write to a row with a project: a
  stale card, an open to-do panel or a client holding the id can't change the task through the
  to-do actions (scenario `converted-in-odoo`, green). `convert_to_task` is the only action that
  turns a to-do row into a task.

## What Odoo does

The person who converts lands on the task's form in Project; for everyone else the to-do is gone
from To-do at their next reload, and the task shows in Project (My Tasks keeps each assignee's
personal stage).

## What nodo-4 does today (checked 2026-11-29 on 224)

`/todo/224` shows "This to-do isn't on your board. It may have been deleted, or you are no
longer assigned to it." with "Back to the board" (`shots/09-nodo-converted-224.png`).

## Our design

- **After converting in nodo-4** (the user, Q-V5: always land on the new entity): the dialog
  and the to-do panel close and the browser goes to **`/task/:id`** (`task-screen.md`), with a
  toast "Converted to a task in <project>." plus the email outcome ("Email sent to <customer>." /
  a warning "The email to <customer> wasn't sent: <reason>."). Back returns to the board,
  without the card. No Undo (it would rewrite the task).
- **A converted to-do's old link** (`/todo/:id` where the row now has a project): if the `task`
  table shows me the task, nodo-4 redirects to `/task/:id` with a one-line note "This to-do was
  converted into a task in <project>."; if not (no access), the current "isn't on your board"
  message stays.
- **An open to-do panel whose to-do is converted elsewhere**: the panel shows "This to-do was
  converted into a task in <project> by <name>." with "Open the task"; Save is disabled
  ("Your changes can't be saved: it is a project task now"); Discard closes. Nothing written.
  Detected by the live row leaving `todos` while the panel is open, then reading it from `task`.

## Scenario

`project_tasks.yaml#converted-in-odoo` (green; was convert.yaml): toggle_done, move_card, rename, save_todo and
delete_todo refuse a converted to-do, its rows untouched. Navigation and messages are display
(checked in the browser).
