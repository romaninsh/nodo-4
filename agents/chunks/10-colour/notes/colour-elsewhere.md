# Card colour elsewhere: list, form, calendar, the task screen, the Project app

From the views in `addons/project_todo/views/project_task_views.xml` and `addons/project/views/
project_task_views.xml`, checked in the browser 2026-11-29 as Mitchell.

## What Vantage already does

- Every screen reads the same `todos` collection; once `color` is one of its columns, any screen
  can draw it with no new read. Live through the existing NOTIFY on `project_task`.

## In Odoo

| place | colour shown? | colour picked? | source |
|---|---|---|---|
| To-do board (kanban) | meant as a left stripe; invisible in Odoo 20 (colour-picker.md) | yes, card menu | `project_task_view_todo_kanban` |
| To-do list | no (no `color` field in `project_task_view_todo_tree`) | no | |
| To-do form | no | no | `project_task_view_todo_form` has no `color` |
| To-do calendar | **no**: events are coloured by my column (`color="personal_stage_type_id"`), chunk 08 | no | `project_task_view_todo_calendar` |
| To-do activity view | no | no | |
| Project task board | meant as the same stripe (invisible too) | yes, the same picker in the card menu | `project/views/project_task_views.xml` ~701, `highlight_color="color"` ~779 |
| Project task form (nodo-4's `/task/:id`) | no (`<field name="color" invisible="1"/>` only in the sub-task lists) | no | ~136, ~166 |
| Project task calendar (one project) | **yes**: `view_task_calendar` has `color="color"`, events in the calendar palette by the colour value | no | ~906 |
| Project "All tasks" calendar | no: `view_task_all_calendar` overrides it with `color="project_id"` | no | ~935 |

So in To-do the colour lives only on the board card. Since the colour is the task's, a to-do
converted to a project task keeps it and the Project app's board (and one project's calendar)
use it: that belongs to the Project area, not to this chunk.

## nodo-4 today

- `/` board: TodoCard has no colour yet (this chunk).
- `/list` (TodoList.tsx): no row menu; rows carry the done tick, title, stars, deadline, tags.
- `/calendar`: events coloured by column with Odoo's 55-colour calendar palette (chunk 08,
  "Not asked", the user agreed).
- `/task/:id` (TaskPage.tsx, chunk 09): no colour, like Odoo's task form.

## Our design

- **Board**: the picker and the stripe (colour-picker.md).
- **List** (Q-L2): recommended, the same 4 px stripe at the row's left edge, so a colour picked on
  the board is seen in the list too; no picker in the list (it stays on the card, as in Odoo).
  If the user also wants picking there, the row's title cell gets a small ⋯ with the same
  `ColorGrid` (calls `set_color`).
- **To-do panel** (`/todo/:id`): no colour, as Odoo's form. Not asked: the panel saves
  explicitly (binding rule), and a one-click colour inside an explicit-save form would mix the
  two; the board and the key C cover it.
- **Calendar** (Q-L3): recommended, keep the column colours (chunk 08, same as Odoo); the card
  colour isn't drawn on events. Alternative: a small dot or left stripe in the card colour on
  each event, keeping the column fill.
- **Task screen** `/task/:id`: nothing, like Odoo's task form. When the Project area builds the
  Project board, its card menu reuses `ColorGrid` and `set_color`'s rules in a project action
  (the To-do action refuses project tasks). Noted for the Project area; not this chunk.
