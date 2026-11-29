# Card details, column header, progress bar and counts

Studied 2026-11-28 on admin's board (http://localhost:8070/odoo/to-do), in
`project_todo/views/project_task_views.xml:project_task_view_todo_kanban` and the widgets it
uses. Read-only display: no scenario.

## What Vantage already does

- The rows: `api/todo.yaml` entities `todos`, `my_assignments`, `stages`, `tags`, `people`;
  nothing new except the activity summary below.
- Live counts: computed on the client from the loaded cards (as the prototype does).
- Per-card activity state: a query-sourced table (`vantage-queries`, "query tables"); one query
  for the whole board, never one per card.

## Card, top to bottom

Everything in the top block and the left half of the bottom row is at 50 % opacity when
`state` is `1_done` or `1_canceled`; so are the avatars.

1. **Title** (`name`), bold, larger (fs-5). No subtask count for to-dos.
2. **Deadline**, only when `date_deadline` is set (`web/static/src/views/fields/relative_date/relative_date_field.js:RelativeDateField`):
   - days = (deadline in the user's time zone, start of day) − (today, start of day);
   - text: Luxon `toRelativeCalendar`, capitalised, unit picked by distance: within 1 week →
     days ("Today", "Tomorrow", "Yesterday", "In 5 days", "3 days ago"); within 1 calendar month
     either side → weeks ("Next week", "In 3 weeks", "Last week"); within 1 year → months
     ("Next month", "In 2 months"); else years ("Next year", "In 3 years");
   - colour: days < 0 → red (danger) and bold; days = 0 → amber (warning) and bold; future →
     normal text. No colour on an archived to-do;
   - tooltip: the date in the user's numeric format ("11/28/2026").
3. **Tags** (`many2many_tags`, `color_field: color`): chips in tag-name order, each in the
   tag's colour 1-11 (Odoo's 12-colour palette). **Colour-0 tags ("Hide in Kanban") are left
   off cards entirely** (`kanban_many2many_tags_field.js`); the form and the list still show
   them as grey chips. Up to 8 chips; with more than 8, **7 chips and a grey "+N"** for the
   rest, which shows them all when clicked. Clicking a tag chip on a card opens the to-do; the
   colour picker exists only on the form and a list row being edited (corrected 2026-11-29,
   chunk 06 `notes/card-tags.md`, `notes/recolour.md`).
4. **Cover image** when `displayed_image_id` is set (chunk 10).
5. Bottom row, left: **priority** as 3 stars (yellow when lit; see `move-and-priority.md`),
   then the **activity button** (`mail/static/src/core/web/activity_button.js:ActivityButton`):
   - no activity: a "schedule" (clock) icon, muted, tooltip "Show activities";
   - with activities: the next activity's type icon (`mail_activity_type.icon`, e.g. envelope
     for Email) filled, or a "checklist" icon when the type has none; colour by the to-do's
     activity state: overdue red, today amber, planned green; tooltip = the next activity's
     summary, else its type name. Click opens the activity list (chunk 04).
6. Bottom row, right: **assignee avatars**, shown only when the to-do has more than one
   assignee (`o_todo_hide_avatar` hides a lone avatar), ordered by name; at most 2 shown, with
   more than 2 it shows 1 avatar and "+N". Then the **done check** (`toggle-done.md`).
7. Optional left colour stripe from `color` (chunk 10). Card menu (⋮ on hover): Set Cover
   Image, Delete, colour picker (chunks 10 / 02).

## Column header

- Name, then on hover a gear (column settings, chunk 07) and a "+" (quick add).
- **Progress bar** (`<progressbar field="activity_state" colors='{"planned": "success",
  "today": "warning", "overdue": "danger"}'/>`, `web/static/src/views/view_components/column_progress.xml`,
  `web/static/src/views/kanban/progress_bar_hook.js`): four segments in the order planned
  (green), today (amber), overdue (red), "Other" (grey, the cards with no activity). Width of
  each = its share of the column's cards, at least 5 % when non-zero; the bar is 75 % of the
  header width. Tooltip "<count> <Planned|Today|Overdue|Other>". Clicking a segment with cards
  filters the column to those cards (the segment turns striped and animated); clicking it again
  removes the filter. The whole counter is faded when the column is empty.
- **Count**, right of the bar: the number of cards in the column under the current filters, or,
  with a segment active, the number in that segment.
- A to-do's activity state = over its active activities (any user's): overdue if any deadline
  is before today, else today if any is today, else planned; "today" is in each activity's
  `user_tz` (`mail/models/mail_activity_mixin.py:_compute_sql_activity_state`).
- Folded column: a narrow strip with the name and "(N)" only when N > 0; no bar.

## What the database shows

`mail_activity` (`res_model 'project.task'`, `res_id`, `active`, `date_deadline` (date),
`user_tz`, `activity_type_id` → `mail_activity_type.icon`, `summary`). In the demo, 72 and 75
have an Email activity (today and planned): admin's Today bar is amber for 1 of 2, This Month
green for 1 of 3.

## Anti-patterns

- None worth changing. The bar counts all users' activities, not mine; we keep that (the same
  numbers in both apps).

## Our design

- Query table `todo_activity` (postgres, `rhai:`), one row per to-do with active activities:
  `id` (= task id), `activity_state` ('overdue' | 'today' | 'planned'), `next_icon`,
  `next_title` (summary or type name, of the earliest-deadline activity). Exposed in
  `api/todo.yaml` as entity `activities` (read only, narrowed to my to-dos by the same rule as
  `todos`). Cards without a row are "Other".
- Web `Card`: the order above. `relativeDeadline()` in `lib/format` rewritten to the unit rules
  above (and the bold/amber/red colours); tags sorted by label, colour 0 left out, all when 8 or fewer, else 7 + a clickable "+N"; avatars only when
  more than 1, max 2 (or 1 + "+N"); opacity for `1_done` and `1_canceled`.
- Web `ColumnHeader`: name, "+", the four-segment bar from `activities`, count; local state
  `activeBar` per column filters the cards; folded strip "(N)".

## How it is checked

On the web screen with the demo data, side by side with Odoo (same columns, same counts, same
bar colours, same deadline words), and in the `/gallery` states: no deadline, today, overdue,
far future, 0/1/3 assignees, 10 tags, done, cancelled.
