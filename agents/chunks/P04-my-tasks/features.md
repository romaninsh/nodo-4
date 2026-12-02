# P04 My Tasks and All Tasks: features

Studied 2026-12-02 in Odoo 20 (an isolated tab of my own, as Mitchell Admin, closed after),
`refs/odoo-source/odoo/addons/project` (+ `project_todo`), and the database (to-do 257, tasks
258 and 259; agents/README.md "Test records"). Notes in `notes/`, wireframes in `mockups/`,
scenarios in `tests/scenarios/my_tasks.yaml` (green). Screenshots in `shots/` (git-ignored).
Built 2026-12-02 by the implementer (routes `/project/my-tasks`, `/project/tasks`; `/project/my`
and `/project/all` redirect there).

Statuses: `built` = in the app and checked; `partly` = built with the gap named; `not yet` =
belongs to the later part named; `postponed` = waiting on a question or a standing rule;
`won't` = the user's call.

## My Tasks (`/project/my-tasks`)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Menu Tasks › My Tasks in the Project area, project users only | Project nav (AppHeader) | `action_view_my_task` | | built | | ProjectNav; `ProjectOnly` guard |
| My personal columns with my to-dos and project tasks (and sub-tasks) together | kanban by `personal_stage_type_id` | domain `user_ids in uid`, `my_tasks` shows sub-tasks | project_task, project_task_user_rel | built | | table `work_card`, entity `work_cards` (is_mine) |
| One card order for both kinds: priority, sequence, state, deadline, id | `default_order` | | | built | | `my_rank` = board_rank's SQL; lib/board/order.rhai `task_cmp` |
| Kind label on every card: project name, or lock + "To-do"; sub-task's parent | lock icon, project line, "↳ parent" | | | built | | KindLine (ours, Q-P4) |
| Chips Project tasks / To-dos with counts | (Private Tasks filter) | | | built | | ours (Q-P4); the last chip on stays on |
| Task card lines: customer, milestone, deadline, remaining hours, tags, sub-task n/m, rating | `view_task_card` | | | built | | P01's TaskCard + kind line, ⋮ "Open full page" |
| To-do card as on the To-do board (deadline, tags, activity, "New · shared by") | `view_task_card` (private) | | | built | | To-do's TodoCard + kind line |
| Progress bar by state, counts of open cards | `progressbar field="state"` | | | built | | P01's bar |
| Column tools: add, rename, fold, move, delete (same columns as To-do) | gear, add column | `canCreateGroup` personal stage | project_task_type | built | (columns.yaml) | lib/useMyColumns.tsx shared with the To-do board; folds share the To-do board's key |
| Move a card to another of my columns (drag, Shift+arrows, Move to) | drag | `personal_stage_type_id` write | project_task_user_rel, project_task stamps | built | my_tasks.yaml#move-task-to-my-column, move-todo-to-my-column, move-my-card-refusals | `move_my_card`; checked live on 260/261 |
| Reorder inside a column | drag | `web_resequence` (both kinds, project order) | project_task.sequence | built | my_tasks.yaml#reorder-in-my-column | Q-M1 (c): to-dos renumber among themselves, a task snaps back (checked live: 103 unchanged) |
| Done check on a to-do, state menu on a task | `project_task_state_selection` | | | built | (board.yaml, project_board.yaml) | lib/cardActions.ts routes to toggle_done / set_task_state |
| Priority stars, colour, per kind | priority widget, colour picker | | | built | (existing) | one get of the kind's row at a card's first click (FEEDBACK.md) |
| Quick add per column: to-do, or a task in a chosen project | `quick_create_task_form` (Title, Project "Private", Assignees) | `create` with `default_personal_stage_type_ids` | project_task, rel, followers, messages | built | my_tasks.yaml#quick-add-task-in-my-column | TaskQuickAdd + ProjectPicker; to-do with date_assign as Odoo's 257 |
| New button = quick add in the first column; New ▾ "on its own page" | New | | | built | | blank task page in the last project used here |
| Open a task card in the task side panel, a to-do in the to-do panel | form | | | built | | `/project/my-tasks/task/:id`, `/project/my-tasks/todo/:id`; the pager walks both kinds |
| Search, Open (default) / Closed, Deadline, Priority, Favourite projects | search panel | `view_task_search_form` | | built | | WorkToolbar; title search |
| Group by My columns / Project / Priority / Deadline (no drag outside My columns) | group by menu | | | built | | |
| List view grouped by my column | list | `open_view_my_tasks_list_view` | | built | | WorkList (header sort, optional columns) |
| Calendar and activity views | calendar, activity | `view_task_all_calendar` | | not yet | | Q-M3: P13 |
| Pivot and graph | pivot, graph | | | not yet | | P16 reporting |
| Keyboard and phone layout | | | | built | | the shared Board's; D opens a task's state menu, ticks a to-do |
| Live updates | | | | built | | NOTIFY on project_task, project_task_user_rel, tags rel, rating |
| Empty states | help text | action help | | built | | "No task found. Let's create one!" + "Organise your to-dos and tasks across your columns." |

## All Tasks (`/project/tasks`)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Menu Tasks › All Tasks: every task I may read and my own to-dos | list | `action_view_all_task` | project_task | built | | `work_card` rule (access cases tests/access/work_card.yaml) |
| List: Title, Project, Assignees, Deadline, Priority, Next activity, Tags, State, Stage; optional columns | list | `view_task_tree2` | | built | | optional Customer, Milestone, Time remaining, My column |
| Server paging, header sort, groups with counts | pager 80 | | | partly | | 80 a page + Load more, server sort; group counts are of the loaded rows, the total shows once the server knows it exactly |
| Board grouped by project (default), stage, assignee, priority, deadline | kanban by `project_id` | | | built | | one window of up to 500 cards |
| Quick add in a project column | `+` | quick create | | built | (project_board.yaml quick-add) | `quick_add_task` without stage (first stage) |
| Drag between columns on the board | drag (changes project) | | | won't | | Q-M2 (the user): no drag on All Tasks |
| Add a column = create a project | add column | | project_project | won't apply | | P06 creates projects with its form |
| Filters: Mine, Unassigned, Open / Closed, Deadline, Priority, Favourite projects, Show sub-tasks, chips | search | | | built | | Show sub-tasks kept per browser |
| Search over title, project, assignee, tag | search | | | built | | `search_text` |
| Filter Followed | | | mail_followers | built | | ours |
| Open a row: task full page; to-do panel | list click | | | built | | Q-P5; board cards open the side panel |
| Multi-select and multi-edit | `multi_edit="1"` | | | not yet | | Q-M3: P13 |
| Clicks: stars, state / done check | list widgets | | | built | (existing) | |

## Shared pieces due now (reviews' "later (P04)")

| feature | status | notes |
|---|---|---|
| One AppHeader with the Project nav | built | components/AppHeader.tsx (+ ProjectNav); Shell and ProjectShell use it; App.tsx `project(el)` helper |
| CardMenu, useOptimistic, Avatar / AvatarStack | built | components/board/CardMenu.tsx (entries as ActionMenu's MenuEntry), lib/useOptimistic.ts, components/Avatar.tsx (the chatter, activities, assignee cell, chips and project overview circles use it) |
| One board-order sort with comparators | built | lib/board/order.rhai; board.rhai and task/stage.rhai delegate |
| Two keys per link table: kept, delete_links shared | built | lib/mail/records.rhai `delete_links` in delete_todo and delete_task |
| useMyColumns, useCardLookups, cardActions | built | shared by the To-do board and My Tasks (and All Tasks) |
| Model id lookup instead of 2146 | not yet | P05, activities untouched here |
