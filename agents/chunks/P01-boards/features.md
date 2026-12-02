# P01 Projects and a project's board: features

Studied 2026-12-02 in Odoo 20 (tab of my own, as Mitchell Admin), `refs/odoo-source/odoo/addons/project`
(+ `hr_timesheet`, `mail`), and the database (tasks 232, 233, project 15; agents/README.md
"Test records"). Notes in `notes/`, wireframes in `mockups/`, scenarios in
`tests/scenarios/project_board.yaml` (all built and green, 2026-12-02).

Built 2026-12-02 (implementer): events live in nodo's SQLite (`outbox` in data/sessions.db, Q-B1), every notice
emits one `notify` event from lib/mail/notify.rhai (Q-B2), To-do's too, by each person's
preference; "New · shared by" works for email readers through nodo's events (email_notice,
notice_seen); "Pending emails" is the desktop page "Pending events".

Statuses: `specced` = note and scenario written; `not yet` = belongs to the later part named;
`postponed` = waiting on a question or a standing rule.

## Projects overview (`/project`)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Project area in the web app: switcher To-do / Project, project users only, `/` = last area | header | session flags (PR D) | | built | | project-area.md |
| Overview rows: name, customer, tags, favourites first, Odoo's order | /odoo/project kanban + list | `open_view_project_all` domain (hr_timesheet: not internal, not template) | project_project | built | | projects-overview.md, Q-B5 |
| Status pill from the last update (word + colour), its title, author, age | card status dot | `last_update_status` | project_update | built | | read-only; editing is P12 |
| Progress: closed of all tasks (Odoo's `task_completion_percentage`) | (not on Odoo's card) | `__compute_task_count` | project_task | built | | ours |
| Open tasks count with the project's own label ("3 Services") | "20 Tasks" | `open_task_count`, `label_tasks` | project_task | built | | |
| Late and "mine" counts on the row | | | project_task, project_task_user_rel | built | | ours |
| Milestones reached / all, next one, late in red | "⚑ 1/3" | `milestone_count_reached` | project_milestone | built | | display only; editing P09 |
| Planned dates, "ends in N days" / overdue | "Sep 26 → Dec 11" | `date_start`, `date` | project_project | built | | |
| Team: manager + assignees of open tasks | manager avatar | `user_id` | | built | | ours (team) |
| Rating average | "☺ 3.7/5" | `rating_avg` | rating_rating | built | | display only; requests P03 |
| Time remaining (timesheets on) | "⏱ -184h 30m" | hr_timesheet `remaining_hours` | account_analytic_line | built | | read-only, Timesheets area |
| Favourite star (toggle; writes the rel row and the project's write stamps) | ★ on card | `is_favorite` inverse | project_favorite_user_rel, project_project | built | favourite-toggle | |
| Search and filter chips (My projects, Favourites, Followed, Late) | search panel | | | built | | |
| Expandable row with room for smart buttons | | | | built | | ours; filled by P03, P09, P12, P14, Sales, Timesheets |
| Status dot click to post a status (managers) | status widget | creates project.update | project_update | not yet | | P12 |
| Card ⋮: Milestones, Reporting, colour, Share, Settings | card menu | | | not yet | | P09, P16, P06, P14 |
| New project | New | | | not yet | | P06 |
| Projects list view (Name, Customer, Company, Manager, Status) | list | | | won't | | Q-B5: the user chose the rows only |
| Group projects by stage ("Project Stages" setting) | | | project_project_stage | not yet | | around the request (setting off) |

## A project's board (`/project/:projectId`)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Shared board component (To-do unchanged) | | | | built | | shared-board.md |
| Columns = the project's stages, Odoo's order, Cancelled folded, folds remembered | kanban groups | `project_task_type_rel` | project_task_type(_rel) | built | | project-board.md |
| Header strip: customer, status, dates, manager, favourite, smart-button row | (Odoo: none on the board) | | | built | | ours |
| Default filter Open; My Tasks, Unassigned, Starred, Late, Closed | search panel | `view_task_search_form` | | built | | |
| Group by Stage / Priority / Deadline | group by | | | built | | Assignees and Milestone with P04 / P09 |
| Search by title | search | | | built | | |
| Column count and state progress bar; click filters | progressbar `state` | | | built | | |
| Card order: priority, sequence, state, deadline, id desc | | `default_order` | | built | | `board_rank` |
| Card: title, customer, milestone (late red), deadline (hidden when closed), time remaining, tags, assignees, colour line, dimmed when closed | `view_task_card` | | | built | | card anatomy in mockups/project-board.html |
| Card: sub-task counter n/m | `subtask_counter` | | | built | | display; click opens sub-tasks in P08 |
| Card: rating smiley | | | rating_rating | not yet | | P03 |
| Card: activity badge | `kanban_activity` | | mail_activity | not yet | | slot in P01; P05 |
| Card: parent task link (sub-tasks) | | | | not yet | | P08 |
| Card: cover image | | | ir_attachment | postponed | | files rule (2026-11-28) |
| Drag to another stage: stage, `date_last_stage_update`, `date_end`, `duration_tracking`, state reset, one tracking message, notices to Stage Changed followers | drag | `write` :1347-1457 | project_task, mail_message, mail_notification | built | move-to-in-progress + 6 what-ifs | move-task.md |
| Drop order (Odoo's resequence of the column) | drag | `web_resequence` | project_task.sequence | built | reorder-in-column | |
| Into New: Request Acknowledgment email → an event | | `_track_template_parameters` | nodo_outbox | built | move-into-new-sends-template | events.md, Q-B1 |
| Into Done: rating request → an event | | `_send_task_rating_mail` | nodo_outbox | built | move-into-done-asks-rating, no-rating-without-customer | events.md; rating row by P03 |
| Personal stages untouched by a stage move | | | project_task_user_rel | built | move-to-in-progress | checked on 233 |
| State button and menu (5 states), Waiting when blocked | `project_task_state_selection` | `write` :1439 | project_task, mail_message | built | set-state-from-card, set-state-refusals | card-actions.md |
| Closing a task with waiting dependants or a recurring task | | `_compute_state`, `_inverse_state` | task_dependencies_rel, project_task_recurrence | built | close-frees-waiting, close-repeating-creates-next + 3 what-ifs | Q-B3, Q-R1 (no spare recurrence row), Q-R2 (message "Done. The next one is due …", the card appears in the first column); recurrence-next.md |
| Priority stars from the card | `priority` | tracking | | built | set-priority-from-card | |
| Card colour (⋮) | `kanban_color_picker` | `set_task_color` | project_task.color | built | set-colour-from-card | Q-B4 |
| Card ⋮ Duplicate | | `copy` | | not yet | | P02 |
| Card ⋮ Share Task | | | | not yet | | P14 |
| Quick add per column: title with keywords, assignees, Add / Edit; Task Created, project followers, assignee rows and notices, token, customer, sales line | quick create | `create` | project_task, project_task_user_rel, mail_* | built | quick-add-in-new + 3 what-ifs | quick-add-task.md, Q-B2 |
| New button opens the quick add in the first column | New | | | built | | |
| Keyboard: To-do's keys; S state menu; Shift+←/→ stage | | | | built | | Q-B8 |
| Phone: one column at a time, pills, swipe, bottom sheets | | | | built | | |
| Live updates (another person's move shows without reload) | | NOTIFY | triggers on stage tables | built | | ours (To-do's) |
| Column gear: edit / fold / delete stage, add a column (managers) | gear | | project_task_type | not yet | | P07 |
| Views list, calendar, activity, pivot, graph | switcher | | | not yet | | P13 (pivot/graph: P16) |
| Top ⋮: Configure Project, Convert to Template, Import, Export | ⋮ | | | not yet | | P06, P15, around the request |

## The side panel (from a board)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Panel over the board, route `/project/:projectId/task/:taskId`, pager in board order | | | | built | | task-panel.md |
| Stage bar (clickable) and state menu, saved with Save | form statusbar | `write` | | built | panel-saves-stage | |
| Title, priority, assignees, tags, deadline; customer read-only | form | `save_task` | | built | (save_task scenarios of chunk 09) | |
| Description: first lines + "Edit on full page" | Description tab | | | built | | Q-B7 |
| Chatter (send, log note, followers) | chatter | chunk 03/09 actions | | built | | as on the task page |
| Open full page `/project/task/:id` | | | | built | | |
| Explicit Save / Discard, Save prompt on close | | | | built | | binding rule |
| Read-only for readers who can't write | | `task.can_edit` | | built | | |

## Events (shared, P03 consumes)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Outbox table and `lib/outbox.rhai emit` | | | nodo_outbox | built | in the move and quick add scenarios | events.md, Q-B1 |
| Desktop page "Pending emails" (managers) | | | | built | | |
| The processor that renders and sends | | | | not yet | | P03 |
