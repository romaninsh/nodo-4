# The activity view (the board's 4th view) and the list's Activities column

Studied 2026-11-28 at http://localhost:8070/odoo/to-do?view_type=activity as Mitchell Admin
(`shots/04-activity-view.png`), with the code in `mail/static/src/views/web/activity/*` and
`mail/models/mail_activity.py:get_activity_data`. Read-only display: no scenario.

## What Vantage already does

- The grid's numbers: a query table (`vantage-queries`, query tables), one query for the whole
  view, live through `postgres: { listen: [mail_activity, project_task] }`.
- Rows narrowed to my to-dos: the same row rule as `todo_activity`.
- Schedule / edit / done from a cell: the actions of `schedule-edit-cancel.md` and
  `mark-done.md`; nothing new.

## What the user sees

- View switcher: the clock icon, 4th after board, list, calendar. The search bar (Open filter
  and the rest) applies: it narrows the to-dos.
- A table: first column the to-do (title, then the assignees' avatars on the right; click opens
  the to-do); then one column per activity type offered on to-dos: To-Do, Email, Call, Meeting,
  Document (by sequence); a last narrow column with a "tune" button listing the types with
  checkboxes to hide/show columns (remembered in the browser).
- Column header: the type's name, and when it has ongoing activities a progress bar planned
  (green) / today (amber) / overdue (red) with the count ("2/2" = shown / total). Clicking a
  segment keeps only the rows with an activity of that type in that state (others fade); again
  clears it. Types with email templates get a ⋮ menu to send an email (Email has none here).
- Rows: to-dos with ongoing activities, the most urgent (earliest deadline) first. Done
  activities are not shown (`fetch_done false`).
- A cell with activities of that type: background by the cell's state (the earliest deadline):
  red overdue, amber today, green planned; the summaries in bold (truncated, "N more"), the
  earliest deadline ("11/28/2026"), up to 2 assignee avatars and "+N", a count badge when more
  than one. Click: the same popover as the card (`schedule-edit-cancel.md`), limited to those
  activities, with "Schedule an activity".
- An empty cell: a "+" on hover ("Create"); click opens Schedule Activity for that to-do with
  that type preselected.
- Footer: "+ Schedule activity" opens "Search: To-dos" (a to-do picker), then the dialog.
- Empty state (no activity types): Odoo's no-content helper; with no activities the table shows
  only the footer.
- Demo data: 2 rows, "Review and reply to emails" (Email, amber, today) and "Review Finances"
  (Email, green, 12/18/2026); the Email header bar 1 green, 1 amber, "2/2".

## What the original's code does

- `get_activity_data(res_model, domain)`: activity types `res_model in (project.task, False)`
  (active only, by sequence); activities of the to-dos the domain finds, ongoing only; grouped
  by (to-do, type): `count_by_state`, `ids`, `reporting_date` (earliest deadline), `state` (of
  the earliest deadline, in the viewer's time zone), `user_assigned_ids` (by deadline),
  `summaries`; `activity_res_ids` ordered by earliest deadline.
- `activity_renderer.js:getGroupInfo`: per type the counts by state for the bar;
  `onSetProgressBarState`: the filter; `toggleDisplayColumn`: localStorage key
  `activity_columns,project.task,<view id>`.
- `project_todo/views/project_task_views.xml:project_task_view_todo_activity`: the row template
  (title with a tooltip, `user_ids` as avatars).
- List view (`project_task_view_todo_tree`): `activity_ids` optional hidden column with
  `widget="list_activity"`: the next activity's type icon coloured by state and its summary;
  click opens the same popover.

## Anti-patterns

- **One column per activity type even when empty** (Meeting and Document are always empty in
  To-do): ours hides columns with no activities by default, the column chooser still lists them.
- **Column choice stored per browser.** Ours: the same (local storage); fine for a view setting.
- Not anti-patterns, kept: the grid, colours, bars, click targets, the footer.

## Our design

- Query table `activity_cell` (postgres `rhai:`, read-only), one row per (to-do, type) with
  ongoing activities on my to-dos: `id` (text `"<task>:<type>"`), `task_id`, `activity_type_id`,
  `state` ('overdue' | 'today' | 'planned', of the earliest deadline, today taken in each
  activity's `user_tz` as `todo_activity` does, so the bar, the card and the cell agree),
  `count_overdue`, `count_today`, `count_planned`, `reporting_date` (min deadline),
  `summaries` (text, `string_agg` of summaries by deadline, ` · ` separated), `user_ids` (text,
  assignee ids by deadline, comma separated), `activity_ids` (text). Row rule: `task_id` in my
  `project_task_user_rel` rows, `project_id IS NULL`. `listen: [mail_activity]`.
- API entity `activity_cells` over it (read only; filter `task_id`, `activity_type_id`).
- The rows' order comes from the minimum `reporting_date` per to-do, computed on the client from
  the cells; to-do titles and assignees from the board's `todos` and `people`.
- Columns in ours: To-Do, Email, Call, Document (no Meeting, Q-A2; an Odoo-written Meeting
  activity on one of my to-dos still shows, in a "Meeting" column that appears only then).
- Web route `/activity` (wireframe `mockups/activity-view.html`): `ActivityView` with the four parts above;
  `ActivityTypeHeader` (name + the chunk 01 `ColumnProgress` bar reused + count), `ActivityCell`,
  the empty-cell "+", the footer with a to-do picker (search over `todos`), the column chooser.
  Cell click opens `ActivityPopover` filtered to that cell's `activity_ids`. Phone layout: one
  type at a time (a type tab bar), rows as cards.
- List view (chunk 01's `ListView`): add the optional "Activities" column: icon and next
  summary from `todo_activity` (`next_icon`, `next_title`), click opens `ActivityPopover`.

## How it is checked

Side by side with Odoo's activity view on the demo data and on to-do 205 with a planned Call
and To-Do (same rows, colours, counts, bar); `/gallery` states: no activities, one type,
overdue + today + planned in one cell, 3 assignees, a long summary.
