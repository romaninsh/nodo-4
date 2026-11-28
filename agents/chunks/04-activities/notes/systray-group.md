# The Activities menu's "To-Do" group (systray) and our header menu

Studied 2026-11-28 16:35 as Mitchell Admin (`shots/02-systray.png`, `shots/03-systray-todo-group-opens.png`)
and in `project_todo/models/res_users.py:_get_activity_groups`,
`mail/models/res_users.py:_get_activity_groups`, `_divide_activities_in_groups`,
`_format_activity_group`, `mail/static/src/core/web/activity_menu.xml`, `activity_menu.js`.
Read-only display: no scenario.

## What Vantage already does

- The counts: a query table over `mail_activity`, live through its NOTIFY trigger; nothing is
  stored.
- "My" is the session: the query table's row rule reads `session.uid`.

## What the user sees

- Top bar: a clock icon with a green badge, here **28** (= my activities due today or overdue
  in every app, one per record).
- Click: a dropdown with one row per app/model: icon, name, and three links "N Late", "N Today",
  "N Future" (a link when N > 0, grey otherwise). The **To-Do** row (project_todo's icon): "0
  Late, 1 Today, 1 Future" in the demo. Then "View all activities"; "N To Assign" for role
  activities. Empty: "Congratulations, you're done with your activities."
- Click the To-Do row: the to-do **list** view, grouped by personal stage, with the facets "My
  Activities" and "Late Activities or Today Activities" (here 1 record, "Review and reply to
  emails"). "N Late" → only "Late Activities"; "N Today" → "Today Activities"; "N Future" →
  "Future Activities". The list keeps the board's other views (kanban, list, calendar,
  activity, from `get_todo_views_id`).
- "Add a To-Do" is not in this dropdown: it is the command next to it (`add-a-todo-wizard.md`).

## What the original's code does

- `mail/models/res_users.py:_get_activity_groups`: my activities (`user_id = me`, active), newest
  first, at most `mail.activity.systray.limit` (1000); `_divide_activities_in_groups`: per model,
  per record only the **most urgent** activity (earliest deadline, then id); records I can't read
  go to "Other Activities".
- `project_todo/models/res_users.py:_get_activity_groups`: splits `project.task` into "To-Do"
  (`project_id` empty) and "Task" (with a project); To-Do's domain `[("active","in",[True,False]),
  ("project_id","=",False)]`.
- `_format_activity_group`: `overdue_count`, `today_count`, `planned_count` from each kept
  activity's `state` (judged in that activity's `user_tz`); `total_count` = overdue + today.
- `activity_menu.js:openActivityGroup(group, filter)`: context `search_default_filter_activities_my`
  plus `activities_overdue` and `activities_today` ("all"), or one of them, or
  `activities_upcoming_all`; the filters are on `my_activity_date_deadline` (my earliest
  deadline on the record) `<`, `=`, `>` today (`project_task_view_todo_search`).
- The badge: `store.activityCounter`, all models; updated by the bus `mail.activity/updated`.

## Anti-patterns

- **A global counter mixing every app** in a To-do tool: the 28 are mostly HR, CRM and
  accounting. Ours shows the To-Do number only (Q-A8, answered: badge = my late + today to-do
  activities, menu with Late / Today / Future and "Add a To-Do").
- **Two different counts for "today"**: the badge counts today + overdue, the row shows them
  apart. Kept, it's useful: the badge = what needs doing now.
- **A to-do I only follow counts** (Odoo: any to-do I can read, so following is enough). Ours:
  to-dos I am on, the board's rule. With Q-A1 (only assignees get activities) the two agree for
  everything nodo-4 writes; an Odoo-written activity for a non-assignee shows in Odoo only.

## Our design

- Query table `my_todo_activity` (postgres `rhai:`, read-only): one row per to-do I am on with
  at least one active activity **assigned to me**: `id` (task id), `state` of my most urgent one
  ('overdue' | 'today' | 'planned', today in that activity's `user_tz`), `deadline` (my earliest
  deadline). Row rule: `id` in my `project_task_user_rel` rows; `project_id IS NULL`; activities
  `user_id = session.uid` (read in the query from `session.uid`). `listen: [mail_activity]`.
- API entity `my_activities` over it (filter `state`).
- Web header (wireframe `mockups/activities-menu.html`): `ActivitiesMenu`, a clock button with a badge = late +
  today (hidden at 0); dropdown: "To-Do" with "N Late", "N Today", "N Future" (links when > 0),
  an **Add a To-Do** button (opens `AddTodoDialog`) with its shortcut shown, and the empty
  state "Congratulations, you're done with your activities." when all three are 0.
- Clicking "To-Do" or a count opens the list view (`/list`) with a new quick filter "My
  activities: Late / Today / Future" (chips like Odoo's facets), applied on the client from
  `my_activities` ids, and grouped by column as Odoo does. The same filter is offered in the
  board's filter menu (Odoo has it hidden; ours visible, as "My activities").
- Live: the badge changes when an activity is scheduled, done or moved, in either app.

## How it is checked

Side by side: Odoo's To-Do row and our menu on the same data (0/1/1 in the demo; after
scheduling an overdue Call for myself on 205: 1/1/1), and the list each one opens. `/gallery`
states: zero (congratulations), only future, all three, large numbers.
