# 01 board: features

Odoo screen: http://localhost:8070/odoo/to-do (action `project_todo.project_task_action_todo`,
menu "To-do"). Views on the action: kanban (default), list, calendar (chunk 08), activity
(chunk 04); form is chunk 02.

## What the main screen shows (for the prototype)

**Which rows**: to-dos where I am an assignee: `project_task` with `project_id IS NULL`,
`parent_id IS NULL`, `is_template = false`, `active = true`, and a row in
`project_task_user_rel` with `user_id = me`. Default filter "Open": `state NOT IN ('1_done',
'1_canceled')`.

**Columns (kanban) = my personal stages**: `project_task_type` rows with `user_id = me`, ordered
`sequence, id`, names from jsonb `name->>'en_US'`. A to-do sits in the column given by
`project_task_user_rel.stage_id` of MY row (each assignee has their own column for the same
to-do). Empty columns still show (group_expand). Folded columns (`fold = true`: Done,
Cancelled) show as a narrow vertical strip with the name and, when not empty, the count "(2)";
click to unfold. `fold` is NULL (= not folded) for some users' stages in the demo data.
After the last column: an "Add column" button (column admin is chunk 07).

**Column header**: name, a "+" quick add button, and a progress bar by activity state of the
cards in it (green planned, orange today, red overdue, grey none) with the card count; clicking
a colour filters the column to those cards (activities are chunk 04, but the bar needs only
`mail_activity.date_deadline` vs today).

**Card order**: `state, priority desc, date_deadline asc, sequence, id desc`.

**Card** (top to bottom):
- title (bold, larger);
- deadline as a relative date ("Today", "In 5 days", "In 2 months", "Yesterday"...), only when
  set; tooltip the full date (`date_deadline` is a timestamp in UTC; shown in the user's tz);
- tag chips with the tag's colour (`project_tags.color` 0-11; 0 = no colour);
- cover image if `displayed_image_id` (chunk 10);
- bottom row left: priority as 3 stars (`priority` '0'..'3'; click a star sets it, click the
  lit one again clears it), activity icon (clock, or the next activity type's icon; chunk 04);
- bottom row right: assignee avatars, shown only when there is more than one assignee; the
  "Mark as done" check-circle button.
- done or cancelled cards (`state` in `1_done`, `1_canceled`) are drawn at 50 % opacity (seen
  when the Closed filter is on).
- optional card colour stripe (`color`, chunk 10).
- card "..." menu: Set Cover Image (chunk 10), Delete, colour picker (chunk 10).

**Quick actions on the board**: drag a card to another column (writes my
`project_task_user_rel.stage_id`); drag within a column (writes `sequence`); click the check
circle to toggle done; click stars; "+" in a column or "New" in the toolbar opens the quick
create card in that column (or the first one) with "To-do Title" (placeholder "e.g. Send
Invitations") and Deadline, buttons Add / Edit (opens the full form, chunk 02) / discard.

**Control panel**: "New", title "To-dos", gear/actions menu, search box with the "Open" chip,
the filter dropdown, view switcher (kanban, list, calendar, activity).
- Search: by Title (`name ilike`), by Tags.
- Filters: Open / Closed (one group, OR), Closed On (date of `date_last_stage_update`, period
  picker), separator, Deadline (period picker on `date_deadline`); Custom Filter (around the
  request).
- Group by: Priority, Deadline (by month/week/day...), Tags. Default grouping is my personal
  stage.
- Empty state: "No to-do found. Let's create one!" + "Keep your work organized by using memos
  and to-do lists. Your to-do items are private by default, but you can choose to share them
  with others by adding them as assignees."

**List view** (same rows and filters): grouped by my personal stage; editable inline at the
bottom; multi-edit; columns: done check (20px, no label), Title, Assignees (optional, hidden),
Priority stars (shown), Deadline relative (shown), Activities (optional, hidden), Tags (optional,
hidden), Stage (optional, hidden). Row click opens the form. Selection action menu: Export,
Archive, Unarchive, Duplicate, Delete.

## Inventory

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Sign in as an Odoo user (login + password) | Vantage sign-in | res.users password check | res_users.login, password (pbkdf2-sha512), active, share | built | (access tests) | Vantage `session:`; internal users only; sessions in data/sessions.db |
| Only internal regular users get the app | menu groups | menu `groups=base.group_user_regular` | res_groups_users_rel, res_groups_implied_rel | built | (access check at sign-in) | notes/first-sign-in-columns.md (round 2; was partly: active + not portal built); recursive implied-group check; Monica Light is internal but not regular (Q11) |
| Default personal stages created on first use | board columns | project/models/res_users.py:_onboard_users_into_project, project_task.py:_populate_missing_personal_stages | project_task_type (user_id) | built | board.yaml#first-sign-in, #assignee-without-columns | notes/first-sign-in-columns.md (round 2; was partly: new assignee built); new action ensure_my_columns at sign-in (Q12) |
| Board grouped by my personal stage | kanban | project_task.py:_read_group_personal_stage_type_ids | project_task_user_rel.stage_id | built | | |
| Only my to-dos (assignee) | kanban/list | action domain, ir.access.csv task_edition_rule_internal | project_task_user_rel | built | tests/access/todo.yaml | row rule; 34 access cases green |
| Empty columns shown, folded columns as strips with count | kanban | group_expand, fold | project_task_type.fold | built | (display) | |
| Column header: quick add + activity progress bar + count | kanban header | progressbar activity_state | mail_activity | built | (display) | notes/card-details.md; query table todo_activity |
| Card: title, relative deadline, tags, priority, activity icon, avatars (>1), done check | kanban card | project_task_views.xml todo kanban | project_task, tags rel, user rel | partly (avatars are initials, not Odoo's partner photos; side by side 2026-11-28) | (display) | notes/card-details.md |
| Card order state, priority desc, deadline, sequence, id desc | kanban | view default_order | | built | board.yaml#move-and-priority | notes/move-and-priority.md; no deadline sorts last; Q5 |
| Done/cancelled cards dimmed | kanban | card template | project_task.state | built | (display) | notes/card-details.md |
| Mark as done / undo from the card or list | check circle | todo_done_checkmark.js:onDoneToggled | state, date_last_stage_update, mail_message | built | board.yaml#toggle-done | notes/toggle-done.md; "previous state" lives only in the browser; Q4, Q6 |
| Set priority with stars | card/list | priority widget | priority, mail_message | built | board.yaml#move-and-priority | notes/move-and-priority.md |
| Drag card to another of my columns | kanban | personal_stage_type_id inverse | project_task_user_rel.stage_id | built | board.yaml#move-and-priority | notes/move-and-priority.md; Done column doesn't set done (Q6) |
| Reorder cards within a column | kanban | utils.js:resequence, models.py:web_resequence | project_task.sequence | built | board.yaml#move-and-priority | notes/move-and-priority.md; Q5 |
| Quick add in a column (title, deadline) | quick create card | project_task_view_todo_quick_create_form | project_task + rel | partly | board.yaml#quick-add | notes/create-side-effects.md; title required; gap (ux-review round 2): save takes ~0.8 s and text typed meanwhile is lost (Odoo ~0.1 s); performance pass |
| Quick add title keywords: #tag, @user, !, !!, !!! | quick create | project_task.py:_inverse_display_name, _extract_tags_and_users, _extract_priority | project_tags, tags rel, user rel | built | board.yaml#keywords | notes/quick-add-keywords.md; Q3 |
| Creator is always an assignee | create | project_task.py:create (adds env.user) | project_task_user_rel | built | board.yaml#quick-add | notes/create-side-effects.md |
| Untitled to-do / title from description's first line | create | project_todo/models/project_task.py:create | name | not yet | | "Untitled to-do"; 100-char cut with "..." |
| Create writes Odoo's side effects: followers, "Task Created" message, assignment notice | create | mail.thread create, _task_message_auto_subscribe_notify | mail_followers, mail_followers_mail_message_subtype_rel, mail_message, mail_notification | built | board.yaml#quick-add | notes/create-side-effects.md; Q1, Q2 |
| Tracked changes post a tracking message (priority, state, assignees, deadline, name) | write | mail tracking (Odoo 20: message_type 'tracking', values rendered in body) | mail_message | partly | board.yaml#list-edits | state, priority, Title and Deadline built (deadline in the author's time zone via table deadline_label); assignees with chunk 05 |
| Search by title and tag | search box | project_task_view_todo_search | name, tags rel | partly | (display) | notes/search-filters-groupby.md; gap: one Title and one Tags term (the API ANDs conditions, Odoo ORs terms of one facet) |
| Filters Open / Closed / Closed On / Deadline | filter menu | project_task_view_todo_search, project_task.py:_search_is_closed | state, date_last_stage_update, date_deadline | built | (display) | notes/search-filters-groupby.md; period list and ‹ ›; Archived filter ours (Q7); Q8 |
| Group by Priority / Deadline / Tags | filter menu | project_task_view_todo_search, kanban_renderer.js:canMoveRecords | priority, sequence | built | board.yaml#move-and-priority | notes/search-filters-groupby.md; drop in a priority column = set_priority exact + after_id |
| Empty state text | kanban/list | project_task_action_todo help | | built | (display) | notes/search-filters-groupby.md; shown with the default filters and no to-do, with a "New to-do" button |
| List view grouped by stage, optional columns | list | project_task_view_todo_tree | | built | (display) | notes/list-view.md; optional columns remembered per browser; header sort is one column at a time |
| Inline edit at the bottom and multi-edit in the list | list | editable="bottom" multi_edit | name, date_deadline, priority, mail_message | partly | board.yaml#list-edits | gap (ux-review round 2): a deadline can't be cleared by keyboard (emptying + Enter keeps it silently) and the × shows on mouse hover only; notes/list-view.md; new actions rename, set_deadline, multi_edit (atomic, all or none: Q9 answered); quick_add parse/assign_date |
| Archive / unarchive / duplicate / delete (list selection, card menu) | actions menu | todo_list_controller.js actionMenuItems, project_task.py:copy_data/copy, mail_thread.py:unlink, models.py:Base.unlink | active; copies; cascades | partly | board.yaml#archive-duplicate-delete | notes/archive-duplicate-delete.md; actions archive, unarchive, duplicate, delete_todo built (card ⋮ menu, list Actions); gap: delete refuses a to-do with attachments until chunk 03; the list runs bulk actions row by row (each atomic); Unarchive shows no toast (ux-review round 2) |
| Open a card or row: the form | kanban/list | | | partly | | form is chunk 02; Enter / View / double-click open a read-only drawer until then |
| Live updates when someone else changes a to-do | board | (ours) | NOTIFY triggers allowed | built | | ours, accepted; tests/notify.sql on 6 tables; checked: a star set in Odoo showed live |
| Phone layout: one column at a time, big touch targets | board | (ours) | | built | (web tests) | ours, accepted; notes/keyboard-and-phone.md; strip, swipe, "Move to" menu, quick add pinned at the bottom; long-press select not built (selection is list-only) |
| Keyboard-first: N new, arrows, Enter open, D done, / search | board | (ours) | | built | (web tests) | ours, accepted; notes/keyboard-and-phone.md; N/Alt+C, arrows, Enter, D, 0-3, Shift+←/→, /, Esc, ? on the board; arrows, Space, Enter, D, 0-3 on the list; Playwright tests not written yet |
| Admin desktop pages over every table used | desktop | | | built | | Vantage binder pages |
