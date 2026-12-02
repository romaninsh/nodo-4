# A project's board (`/project/:projectId`)

Odoo: Projects › a project › Tasks (`project.act_project_project_2_project_task_all`), kanban
grouped by `stage_id`. Shots: `shots/02-odoo-office-design-board.png`,
`shots/07-odoo-board-filters.png`.

## What Vantage already does

- Row rules: `table/task.yaml`'s rule (Odoo's task rules, PR D's session facts) decides which
  cards a person gets; nothing to filter in the web.
- Live updates: `task` listens to `project_task`; new tables listen to theirs (below).
- Search: the entity's `filter:` list (`name` like) and the board's search bar (To-do's).
- Live sort key: an `expr:` column the API sorts by (as `todo.board_rank`).

## What Odoo shows

- **Domain**: `project_id = <id>`, `has_template_ancestor = false`, and (web side)
  `display_in_project = true` (sub-tasks of a task in the same project are hidden; the
  sub-task counter opens them, P08). Default filter **Open** (`state` not done/cancelled).
- **Columns**: the project's stages (`project_task_type_rel`), by `sequence, id`; Cancelled is
  folded (`fold`). Each column: title, `+` (quick add), the gear (managers: P07), a progress bar
  by **state** (green `1_done`, red `1_canceled`, green `03_approved`, orange
  `02_changes_requested`, blue `04_waiting_normal`, grey `01_in_progress`) with the count;
  clicking a segment filters the column.
- **Card order**: `priority desc, sequence, state, date_deadline asc, id desc` (not To-do's
  order, which puts state first).
- **Card** (`project.view_task_card`), top to bottom:
  1. parent task link (sub-tasks only; P08);
  2. title (bold); a lock for a private task (never on a project board);
  3. cover image (files: postponed);
  4. customer (person icon) when set;
  5. milestone (flag icon) "Final Phase - 11/28/2028" when the project uses milestones; red when
     late and not reached and the task isn't closed;
  6. task properties (none used here; around the request);
  7. deadline, relative ("2 days ago" red, "In 2 days"), hidden on closed tasks;
  8. rating smiley "5/5" when the stage rates and the task has ratings (P03);
  9. remaining hours "⏱ -35h" (hr_timesheet; red when negative, read-only here);
  10. tags (colour chips; colour 0 hidden);
  11. footer: activity clock, sub-task counter "↳ 0/1" (P08), priority stars (0-3), rotting
      days (off here), assignee avatars, the **state button** (circle: grey In Progress,
      orange ! Changes Requested, green ✓ Approved, red ✕ Cancelled, green ✔ Done, blue
      Waiting).
  12. Closed tasks are dimmed (opacity 50%).
- **Card ⋮ menu**: Set Cover Image (files: postponed), Share Task (portal projects; P14),
  Duplicate (P02), colour picker (Q-B4).
- **Search panel**: filters My Tasks, Unassigned, Priority (Urgent/High/Medium/Low), Deadline,
  Open, Rotting, Closed, Closed On, Creation Date, Templates; group by Assignees, Priority,
  Deadline, Milestone, Stage, Properties, custom.
- Header: New (opens the quick add in the first column), breadcrumb "… / Office Design / Tasks",
  ⋮ (Configure Project, Convert to Template, Import, Export), view switcher (kanban, list,
  calendar, activity, pivot, graph), search.

## Anti-patterns left behind

- The search panel's 60-entry custom group-by and "Custom Filter…" (around the request).
- The card's remaining hours shown to people who don't log time: we show it only when the
  project has timesheets on (`allow_timesheets`) and the task has allocated hours.
- Done is a column but not a state, so Odoo's Done column holds open tasks with no hint. We keep
  Odoo's rule (complement), but the card shows its state button clearly (grey ring = open), and
  the column header tooltip says "Moving here doesn't mark tasks done" (wording on the mockup).

## Our design

### Data

- **`table/task_stage.yaml`** (new): `project_task_type` where `user_id IS NULL` (project
  stages only; personal stages stay `personal_stage`). Columns: `id`, `name` (json, hidden),
  `label` (`name.en_US`), `name_local` (reader's language, as `personal_stage.name_local`),
  `sequence`, `fold`, `active`, `mail_template_id`, `rating_template_id`, `rating_active`,
  `rating_status`, `auto_validation_state`. Read-only in P01 (`allow: { actions: [] }`; P07
  writes). Rule: everyone reads (Odoo: stages readable by all internal users).
- **`table/project_stage.yaml`** (new): `project_task_type_rel` (`project_id` → `project`,
  `type_id` → `task_stage`), id `"<project_id>:<type_id>"` as `task_tag` does. Read-only.
- **`table/project_column.yaml`** (new query table, Postgres): one row per stage of a project,
  for the board's columns: `id` (`"<project>:<stage>"`), `project_id`, `stage_id`, `label`,
  `name_local`, `sequence`, `fold`, `has_template` (`mail_template_id IS NOT NULL`),
  `rates` (`rating_active AND rating_status = 'stage' AND rating_template_id IS NOT NULL`),
  ordered `sequence, id`. `postgres: listen: [project_task_type, project_task_type_rel]`.
  API entity `project_columns` (filter `project_id`, `load: instant`).
- **`table/task.yaml`** gains the card's columns (all `expr:` except `color`, `milestone_id`,
  `display_in_project`, `has_template_ancestor`, `date_end`, `allocated_hours`,
  `remaining_hours`, which are stored): `color` (stored; PR B noted it was missing),
  `milestone_name`, `milestone_deadline`, `milestone_late` (deadline < today AND not reached),
  `allow_milestones` (project's), `subtask_count`, `closed_subtask_count`, `is_blocked`
  (an open task in `task_dependencies_rel` blocks it; for set_task_state), `allow_timesheets`,
  `board_rank` (one sortable key: `priority desc, sequence, state, date_deadline nulls last, id
  desc`, built as `todo.board_rank` is). The rule is unchanged.
- **API entity `board_tasks`** (new; `observe: task`, list allowed, unlike `tasks`):
  columns `name, priority, state, active, sequence, color, stage_id, project_id, partner_id,
  partner_name, milestone_name, milestone_deadline, milestone_late, allow_milestones,
  date_deadline, subtask_count, closed_subtask_count, remaining_hours, allocated_hours,
  allow_timesheets, tag_ids, assignee_ids, parent_id, display_in_project, board_rank`;
  filter `project_id, stage_id, state, active, name, display_in_project, assignee_ids,
  priority, date_deadline, has_template_ancestor`; `default_sort: board_rank`; row actions
  `move_task, set_task_state, set_task_priority` (+ `set_task_color` if Q-B4 says yes).
  The existing `tasks` entity (by id, the task page) stays as it is.
- NOTIFY triggers (tests/notify.sql, consent of 2026-11-28 covers "the tables we show"):
  add `project_task_type`, `project_task_type_rel`, `project_favorite_user_rel`,
  `project_update`, `project_milestone`. No tables or columns.

### Screen (`web/nodo/src/pages/ProjectBoard.tsx`, mockups/project-board.html)

- **Project header strip** (ours; room for later chunks): breadcrumb `Projects / Office Design`,
  the favourite star, customer, the status pill (last update, read-only until P12), dates,
  manager avatar, and a **smart-button row** reserved on the right: P01 fills only "Tasks 22"
  (open count, current) ; later chunks add Milestones 1/3 (P09), Updates (P12), Timesheets
  (Timesheets area), Rating (P03), Sales Order (Sales), Customer view (P14). The strip
  collapses to one line on a phone.
- **Toolbar**: New (quick add in the first unfolded column, like To-do's), the search bar with
  facets, filter chips **Open** (default on), My Tasks, Unassigned, Starred (priority ≥ 1,
  Odoo's "Priority" filter), Late (deadline before today), Closed; group by **Stage** (default)
  / Priority / Deadline (To-do's groupings; Assignees and Milestone with P09/P04). The view
  switcher shows Kanban only until P13 adds List / Calendar / Activity.
- **Columns**: the project's stages via `project_columns`; folds remembered per project in this
  browser (To-do's rule, Q-C5), starting from Odoo's `fold`. Column `+` quick add (all project
  users). Header icon on a stage that writes to the customer: a small envelope with tooltip
  "Moving a task here emails the customer (template: Request Acknowledgment)" / "…asks the
  customer for a rating" — so nobody is surprised (Q-B6).
- **Progress bar**: segments by state with Odoo's colours (above); click filters the column.
- **Card**: `TaskCard` on `CardShell` (shared-board.md) in Odoo's order of lines: title;
  customer; milestone (red when late); deadline (relative; hidden when closed); remaining hours
  (only with timesheets and allocated hours); tags; footer: activity badge (P05 brings task
  activities; the slot is there), sub-task counter `↳ 0/1` (shown; click opens the side panel's
  sub-task list in P08), priority stars, assignee avatars (2 then +N), state button. Colour
  line on the left edge (To-do's chunk 10 look). Closed state → dimmed.
- **Opening a card**: the side panel (task-panel.md); `Open full page` → `/project/task/:id`.
- **Keyboard**: To-do's keys; Shift+←/→ moves between stages; `D` is not "done" here (Odoo's
  Done is a stage): `D` opens the state menu instead (Q-B8 asks, recommendation: yes).
- **Phone**: one column at a time with the pill strip and swipe (To-do's), header strip on one
  line, card ⋮ as a bottom sheet.

### Routes (`web/nodo/src/lib/routes.ts`)

`/project` (overview), `/project/:projectId` (board), `/project/:projectId/task/:taskId` (board
with the side panel open), `/project/task/:id` (full page, chunk 09; the static `task` segment
outranks `:projectId`). `projectPath(id)`, `projectTaskPanelPath(projectId, taskId)`.

## How it is checked

Reads and display: `run_data_script` on `task` (card columns for project 1) and
`project_column` (4 rows for project 1, 1 for project 8), `preview_query` for `board_rank`;
access as Marc (`tests/access/task.yaml` already covers which tasks he reads; add a row for
`project_column`/`task_stage`: everyone reads). Perf: one query per collection on open
(`project_columns`, `board_tasks`, tags, people), none per card. No scenario (no rule).
