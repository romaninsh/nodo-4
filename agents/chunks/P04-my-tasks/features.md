# P04 My Tasks and All Tasks: features

Studied 2026-12-02 in Odoo 20 (an isolated tab of my own, as Mitchell Admin, closed after),
`refs/odoo-source/odoo/addons/project` (+ `project_todo`), and the database (to-do 257, tasks
258 and 259; agents/README.md "Test records"). Notes in `notes/`, wireframes in `mockups/`,
scenarios in `tests/scenarios/my_tasks.yaml` (skipped until built; green). Screenshots in
`shots/` (git-ignored).

Statuses: `specced` = note (and scenario where there is a write) written; `not yet` = belongs to
the later part named; `postponed` = waiting on a question or a standing rule; `won't` = the
user's call (none yet).

## My Tasks (`/project/my-tasks`)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Menu Tasks › My Tasks in the Project area, project users only | Project nav | `action_view_my_task` | | specced | | my-tasks-board.md, shared-pieces.md #1 |
| My personal columns with my to-dos and project tasks (and sub-tasks) together | kanban by `personal_stage_type_id` | domain `user_ids in uid`, `my_tasks` shows sub-tasks | project_task, project_task_user_rel | specced | | my-tasks-board.md; new table `work_card` |
| One card order for both kinds: priority, sequence, state, deadline, id | `default_order` | | | specced | | `my_rank` |
| Kind label on every card: project name, or lock + "To-do"; sub-task's parent | lock icon, project line, "↳ parent" | | | specced | | ours (Q-P4): Odoo only shows a lock; KindLine |
| Chips Project tasks / To-dos | (Private Tasks filter) | | | specced | | ours (Q-P4) |
| Task card lines: customer, milestone, deadline, remaining hours, tags, sub-task n/m, rating | `view_task_card` | | | specced | | P01's TaskCard as is |
| To-do card as on the To-do board (deadline, tags, activity, "New · shared by") | `view_task_card` (private) | | | specced | | To-do's TodoCard as is |
| Progress bar by state, counts of open cards | `progressbar field="state"` | | | specced | | P01's bar |
| Column tools: add, rename, fold, move, delete (same columns as To-do) | gear, add column | `canCreateGroup` personal stage | project_task_type | specced | | To-do 07, shared (`useMyColumns`) |
| Move a card to another of my columns (drag, Shift+arrows, Move to) | drag | `personal_stage_type_id` write | project_task_user_rel, project_task stamps | specced | my_tasks.yaml#move-task-to-my-column | move-in-my-columns.md; new `move_my_card` |
| Reorder inside a column | drag | `web_resequence` (both kinds, project order) | project_task.sequence | postponed | | Q-M1 |
| Done check on a to-do, state menu on a task | `project_task_state_selection` | | | specced | (board.yaml, project_board.yaml) | existing toggle_done / set_task_state |
| Priority stars, colour, per kind | priority widget, colour picker | | | specced | (existing) | existing actions |
| Quick add per column: to-do, or a task in a chosen project | `quick_create_task_form` (Title, Project "Private", Assignees) | `create` with `default_personal_stage_type_ids` | project_task, rel, followers, messages | specced | my_tasks.yaml#quick-add-task-in-my-column | quick-add-my-tasks.md; `quick_add_task` gains `personal_stage_id` |
| New button = quick add in the first column; New ▾ "on its own page" | New | | | specced | | P02's New menu |
| Open a task card in the task side panel, a to-do in the to-do panel | form | | | specced | | Q-P5; routes `/project/my-tasks/task/:id`, `/todo/:id` |
| Search, Open (default) / Closed, Deadline, Priority, Favourite projects | search panel | `view_task_search_form` | | specced | | |
| Group by My columns / Project / Priority / Deadline (no drag outside My columns) | group by menu | | | specced | | Assignees, Unassigned, "My Tasks" left out (meaningless here) |
| List view grouped by my column | list | `open_view_my_tasks_list_view` | | specced | | To-do's list columns + Project, Stage |
| Calendar and activity views | calendar, activity | `view_task_all_calendar` | | postponed | | Q-M3 (recommended: P13) |
| Pivot and graph | pivot, graph | | | not yet | | P16 reporting |
| Keyboard and phone layout | | | | specced | | ours, the shared Board's |
| Live updates | | | | specced | | NOTIFY (ours) |
| Empty states | help text | action help | | specced | | |

## All Tasks (`/project/tasks`)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Menu Tasks › All Tasks: every task I may read and my own to-dos | list | `action_view_all_task` | project_task | specced | | all-tasks.md; `work_card` rule |
| List: Title, Project, Assignees, Deadline, Priority, Next activity, Tags, State, Stage; optional columns | list | `view_task_tree2` | | specced | | Time spent / progress optional (Timesheets) |
| Server paging, header sort, groups with counts | pager 80 | | | specced | | |
| Board grouped by project (default), stage, assignee, priority, deadline | kanban by `project_id` | | | specced | | |
| Quick add in a project column | `+` | quick create | | specced | (project_board.yaml quick-add) | existing quick_add_task |
| Drag between columns on the board | drag (changes project) | | | postponed | | Q-M2 (recommended: no drag) |
| Add a column = create a project | add column | | project_project | won't apply | | P06 creates projects with its form |
| Filters: Mine, Unassigned, Open / Closed, Deadline, Priority, Favourite projects, Show sub-tasks, chips | search | | | specced | | |
| Filter Followed | | | mail_followers | specced | | ours |
| Open a row: task full page; to-do panel | list click | | | specced | | Q-P5 |
| Multi-select and multi-edit | `multi_edit="1"` | | | postponed | | Q-M3 (recommended: P13) |
| Clicks: stars, state / done check | list widgets | | | specced | (existing) | existing actions |

## Shared pieces due now (reviews' "later (P04)")

| feature | status | notes |
|---|---|---|
| One AppHeader with the Project nav | specced | shared-pieces.md #1 (P01 #15) |
| CardMenu, useOptimistic, Avatar / AvatarStack | specced | #2 (P01 #8) |
| One board-order sort with comparators | specced | #4 (P01 #14) |
| Two keys per link table: kept, delete_links shared | specced | #5 (P02 #14) |
| Model id lookup instead of 2146 | not yet | #6 (P03 #9): P05, activities untouched here |
