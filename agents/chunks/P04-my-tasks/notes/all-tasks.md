# All Tasks: every task I may read, across projects

Mockup: `mockups/all-tasks.html`.

## What Vantage already does

- Server-side paging, sorting and filtering of an entity (`filter:` whitelist, `sortable:`,
  windows); the list never loads all rows.
- Who reads which row: `work_card`'s rule (my-tasks-board.md): my to-dos plus the project
  tasks Odoo's task rules let me read. A project manager reads every project task, Marc only
  those of projects he may read; nothing to write per screen.
- Live updates by NOTIFY. Card clicks are the existing actions.

## What Odoo does (2026-12-02 as Mitchell, `/odoo/all-tasks`)

- Action `action_view_all_task` (`project_task_views.xml:1136`): domain not under a template;
  context Open filter, `default_user_ids [(4, uid)]`. Views: **list** (default), kanban
  (grouped by **project**), calendar, activity, pivot, graph. Sub-tasks hidden unless the
  "Show sub-tasks" switch is on (`display_in_project`, kept per browser).
- Mitchell sees 107 open rows (80 per page): his 31 open to-dos, shown as "🔒 Private" in the
  Project column, and all 76 open project tasks (he is a project manager).
- List columns: Title, Project ("Private" for to-dos), Assignees, Time Spent, Progress,
  Priority (stars, clickable), Next Activity, Tags, state circle, Stage; optional My Deadline,
  Rating, Personal Stage. Multi-edit (`multi_edit="1"`). Row order: priority desc, sequence,
  deadline, id desc.
- Kanban grouped by project: "None (31)" (the to-dos) then each project with its count and a
  `+` quick add (not on None); a project manager can add a column, which creates a project.
  Dragging a card to another project's column changes its project (Odoo's kanban writes the
  group field).
- Search as My Tasks plus Unassigned, My Tasks, Private Tasks; group by Assignees, Project,
  Priority, Deadline, Stage.

## Anti-patterns left behind

- A drag between project columns moves a task to another project, with its notices and
  customer emails, by accident too easily: Q-M2 recommends no drag between groups here.
- "Add a column" on a board grouped by project creates a project with nothing but a name:
  creating projects is P06's form (Q-V4); not offered here.
- Odoo's list puts "Time Spent" and "Progress" (Timesheets) in the default columns even when
  the project has no timesheets: optional and off by default here.

## Our design

### Screen `/project/tasks` (`pages/AllTasks.tsx`)

- Nav "All Tasks". Views: **List** (default) and **Board** (`/project/tasks/board`).
- Toolbar: search (title, project, assignee, tag); chips **Project tasks** / **To-dos** (as My
  Tasks); filters **Mine**, **Unassigned**, **Followed** (ours: tasks I follow), Open (default)
  / Closed, Deadline Overdue / Future, Priority, **Favourite projects**, **Show sub-tasks**;
  group by **Project** (Board default), **Stage**, **Assignee**, **Priority**, **Deadline**,
  none (List default).
- List columns: ☐, Title (the kind label as on cards: lock + "To-do", or the project), Project,
  Assignees (avatars), Deadline, Priority (stars, clickable), Next activity, Tags, State (the
  state button; the to-do's done check), Stage; optional Customer, Milestone, Time remaining,
  My column. Header sort one column at a time (server). Groups fold, with counts. 80 rows a
  page with "Load more" (To-do's list behaviour).
- Board: the shared Board grouped by the chosen field; cards as on My Tasks; `+` quick add in
  each project column (`quick_add_task`, the project's first stage, no assignee, as on the
  project board); no column add; drags only within a column and only when grouped by stage
  of one project, else none (Q-M2).
- Opening: a task row opens its **full page** `/project/task/:id` (Q-P5: lists open the full
  page); a card on the Board opens the task side panel over it (`/project/tasks/task/:id`); a
  to-do opens the to-do panel in both (it has no full page).
- Multi-select and bulk edits (Odoo's multi-edit): Q-M3.
- Empty: "No task found. Let's create one!"; with filters: "No task matches these filters" +
  Clear filters.

### Data

`work_cards` with `is_mine` off. New filter columns on `work_card`: `unassigned`, `is_followed`
(I follow it: `mail_followers` of my partner), `is_favorite_project`, `assignee_ids` for group
by assignee (a card with two assignees appears under each, as Odoo), `stage_name` for group by
stage across projects (grouped by the stage's name, as Odoo shows "In Progress" once). No write
actions of its own.

## How it is checked

Display and rules only: access cases on `work_card` (my-tasks-board.md); web tests on the list
and board with a sample of both kinds, grouped and paged. No scenario (no new write).
