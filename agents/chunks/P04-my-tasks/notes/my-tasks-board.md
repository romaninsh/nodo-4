# My Tasks: my personal columns with to-dos and project tasks together

Decisions it builds on: Q-P4 (one board in my personal columns, cards labelled with their
project or "To-do", chips Project tasks / To-dos; the To-do board stays to-dos only), Q-P5 (from
a board a task opens in the task side panel, a to-do in the to-do panel), Q-P3 (the shared
`Board`). Mockup: `mockups/my-tasks-board.html`.

## What Vantage already does

- Live rows: one API entity over a read-only table, refreshed by Postgres NOTIFY (`postgres:
  listen:`); nothing per board.
- Order, filters and paging on the server: the entity's `filter:` whitelist and one sortable
  key column; the web never sorts or filters rows itself.
- Who reads which card: a table rule (`invariants:`), reached through a relation to the table
  that already holds the rule (as `board_task` reaches `task` through `row`).
- Card actions: row actions over the API, refusals as the action's `fail(...)` text.
- Personal columns, their tools (add, rename, fold, move, delete) and "make sure I have my seven
  columns": all built in To-do 07 (`personal_stage`, `stages` entity, `ensure_my_columns`,
  `save_column`, `move_column`, `delete_column` with its project-task exception). Nothing new.
- The shared `components/board/Board.tsx` with `BoardSource`, `CardShell`, `TodoCard`,
  `TaskCard`, `ProgressBar`, `TodoPanel`, `TaskPanel` (P01, To-do 01-10). Nothing new in them
  beyond the review items in `shared-pieces.md`.

## What Odoo does (studied 2026-12-02 as Mitchell, `/odoo/my-tasks`)

- Menu Project › Tasks › My Tasks (`project/views/project_menus.xml`), action
  `action_view_my_task` (`project_task_views.xml:1080`): domain `user_ids in uid`, not under a
  template; context `search_default_open_tasks` (the Open filter), `my_tasks` (sub-tasks are
  always shown: `project_task_model_mixin.js`), `default_user_ids [(4, uid)]`.
- Views: kanban (default, `view_task_kanban_inherit_my_task`: grouped by
  `personal_stage_type_id`), list (grouped by personal stage), calendar (colour by project),
  activity, pivot, graph.
- Kanban order is the **project** order `priority desc, sequence, state, date_deadline asc, id
  desc` (`view_task_kanban`), not To-do's `state, priority desc, date_deadline, sequence, id
  desc`. One order for both kinds of card in a column.
- Column header: name, count of the open cards, `+` quick add, gear (fold, edit, delete: the
  personal column tools, `project_task_kanban_renderer.js canCreateGroup` allows adding
  personal columns); folded Done (7) and Cancelled (2) as To-do.
- Progress bar per column: by **state** (In Progress grey, Changes Requested orange, Approved
  green, Waiting blue, Done, Cancelled), the project board's bar, for every card in it (To-do's
  board shows activities instead).
- Card (`view_task_card`): to-do: lock icon + title, deadline, tags, activity clock, stars,
  avatars, a round done check (`project_task_state_selection.js:134`: toggle mode when there is
  no project). Project task: title, project line (`assignment_turned_in` icon), customer,
  milestone, deadline, remaining hours, tags, activity, sub-task counter, stars, avatars, the
  state menu; a sub-task shows its parent above the title ("↳ Parent").
- Search: Open (default), Closed, Closed On, Deadline (Future, Overdue), Priority, Private Tasks
  (= to-dos), Unassigned, My Tasks, Favorite Projects, Rotting, Unread Messages; group by
  Assignees, Project, Priority, Deadline, Stage, custom.
- Mitchell's numbers (open): Inbox 33, Today 6, This Week 4 (5 after my test), This Month 4,
  Later 6; across both kinds 33 to-dos and 45 project tasks incl. 2 sub-tasks.

## Anti-patterns left behind

- Odoo hides "this card is a to-do" behind a small lock and shows nothing for a project task
  but a project line in grey: we label every card (project name, or "To-do" with the lock), and
  give the two kinds chips, so a mixed column scans at a glance (Q-P4).
- Odoo's filter menu offers "Unassigned" and "My Tasks" on a page that only holds my tasks
  (always empty / always all): left out.
- Group by "Assignees" on My Tasks repeats every shared card under each person: left out.

## Our design

### Screen `/project/my-tasks` (`pages/MyTasksBoard.tsx`)

- In the Project area, nav "Projects · My Tasks · All Tasks" (`shared-pieces.md`, the
  `AppHeader`). `New` = quick add in the first open column (Odoo's).
- `Board` + `useMyTasksBoard()` (the source) + a card switch: `kind == "todo"` → `TodoCard`,
  else `TaskCard`, both with the kind label line (below).
- Columns: my active personal columns (`stages` entity, To-do's `useBoardData` columns part),
  To-do's column title, menu and "+ Add column" (chunk 07, shared, the same rows as the To-do
  board: folding Inbox here folds it there too, as in Odoo).
- Progress bar: state segments (P01's project bar), counts of the open cards.
- **Kind label**, the first muted line of every card: project task → folder icon + project
  name (sub-task: "↳ Parent" above the title, as Odoo); to-do → lock + "To-do".
- Toolbar under the header: search box; chips **Project tasks** and **To-dos** (both on by
  default; turning one off hides that kind; never both off: the last one stays on); Filters
  (Open default, Closed, Deadline: Overdue / Future, Priority, Favourite projects); Group by
  (My columns default, Project, Priority, Deadline). Grouped by anything but My columns, cards
  can't be dragged between groups (no write means "change the project" here, Q-M2 for All
  Tasks), only opened and clicked.
- Views: **Board** and **List** (`/project/my-tasks/list`, grouped by my column, To-do's list
  columns plus Project and Stage). Calendar and Activity: Q-M3.
- Opening: a task card → the task side panel (P01 `TaskPanel`, route
  `/project/my-tasks/task/:id`, "Open full page" → `/project/task/:id`); a to-do card → the to-do
  panel (`TodoPanel`, route `/project/my-tasks/todo/:id`). Closing returns to My Tasks with the
  filters kept; the pager walks the board order across both kinds.
- Card clicks, each through the kind's own action (all exist):

  | click | to-do | project task |
  |---|---|---|
  | done | round check: `toggle_done` (todos) | state menu: `set_task_state` (board_tasks) |
  | stars, keys 0-3 | `set_priority` | `set_task_priority` |
  | colour (menu, key C) | `set_color` | `set_task_color` |
  | drag, Shift+arrows between my columns | `move_my_card` (new, move-in-my-columns.md) | the same |
  | ⋮ menu | To-do's card menu (colour, duplicate, archive, delete, convert to task) | the task card menu (colour, Open full page) |

- Keyboard and phone: the shared Board's (arrows, Enter, Shift+arrows, D, 0-3, C, N, /, ?;
  phone pills, swipe, "Move to"). D on a task card opens its state menu at Done (a task's Done
  is a state choice, not a toggle).
- Empty states: "No task found. Let's create one!" + "Organise your to-dos and tasks across your
  columns." with the default filters; filtered: empty columns and "Clear filters".
- Live: a change in Odoo or another tab moves the card without reload (NOTIFY on
  project_task and project_task_user_rel).

### Data: table `work_card` (new), entity `work_cards`

One read-only key over `project_task` for a card of either kind, used by My Tasks and All Tasks
(all-tasks.md). Its own key because `todo` and `board_task` each carry one kind's rule.

- Rule: a to-do I am an assignee of (To-do's rule), or a project task Odoo's task rules let me
  read (`task`'s rule). Written once by relation if Vantage can OR two relation closures, else
  in the raw-SQL form `todo_detail` already uses (minus to-do followers: a followed to-do is
  never on a board, chunk 05). Not under a template, `active`.
- Columns: board_task's card columns (keep-in-step note on all three: `task`, `board_task`,
  `work_card`), plus
  - `kind`: `"todo"` when `project_id IS NULL AND parent_id IS NULL`, else `"task"`;
  - `project_name`, `parent_name`;
  - `my_stage_id`: my personal column (`project_task_user_rel.stage_id` where `user_id =
    session.uid`), NULL when I'm not an assignee;
  - `is_mine` (as board_task), `my_rank`: the project order as one key (board_task's
    `board_rank` SQL, so both kinds sort together), `activity_state` for the clock icon;
  - `stage_name` (All Tasks' Stage column).
- Entity filters: `kind, is_mine, my_stage_id, state, active, name, priority, date_deadline,
  project_id, display_in_project, is_favorite_project, closed`; default sort `my_rank`.
- Row actions on `work_cards`: `move_my_card`. The other clicks run on the kind's own entity by
  id (`todos.<action>`, `board_tasks.<action>`); the implementer checks that this costs no extra
  get per click (P01 counted one on `tasks.ref(id).load()`); if it does, list thin
  `work_card` row actions that call the same lib functions (no copied bodies).

## How it is checked

- Rules: access cases in `tests/access/work_card.yaml` (Mitchell reads his to-dos and every
  project task; Marc reads his to-dos and the tasks of projects he may read, never Mitchell's
  to-dos; Monica gets no Project area). Display: web tests with a mixed sample in the gallery
  (`/gallery#my-tasks`: both kinds, chips, a sub-task, folded columns, empty, filtered, phone).
- Writes: `tests/scenarios/my_tasks.yaml` (move, quick add). The clicks reuse actions whose
  scenarios already exist (board.yaml, project_board.yaml).
