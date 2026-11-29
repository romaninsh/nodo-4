# Chunk 08: calendar, features

Odoo 20 To-do's calendar view (3rd in the switcher): `project_todo/views/project_task_views.xml:project_task_view_todo_calendar`
on the plain web calendar (no `js_class`: it is not the Project app's task calendar):

```
<calendar date_start="date_deadline" mode="month" color="personal_stage_type_id" hide_time="true"
          event_open_popup="true" quick_create="1" show_unusual_days="True" scales="day,week,month,year">
  name, priority (stars), tag_ids (tags, recolour on click, hidden when none),
  personal_stage_id ("Personal Stage", hidden when none)
```

Studied 2026-11-29 03:19-03:26 as Mitchell Admin (Europe/London, GMT+00:00 in winter) at
http://localhost:8070/odoo/to-do?view_type=calendar, code in `web/static/src/views/calendar/*`;
screenshots `shots/01` to `shots/14` (git-ignored). Test to-dos 221 and 222, both deleted again.

Facts that shape every row below:
- **One field places a to-do: `date_deadline`, a UTC timestamp.** There is no end field and no
  all-day field, so every to-do is a one-hour "timed" event at its deadline
  (`calendar_model.js:normalizeRecord`: no `date_stop` → end = start + 1 h). `hide_time` hides
  the time on the event and in the popover (the date only); the week and day grids still place
  the to-do at its time, and the year popover lists "11:00 Analyst8: week slot".
- **No side-panel filters.** No calendar field has `filters=`/`avatar_field`, so the side panel
  holds only the mini calendar. Nothing to schedule from the panel either (`schedule` unset).
- **The search bar is the board's** (Open filter by default, Closed, Closed On, Deadline,
  title and tag search). To-dos without a deadline, archived ones, and (with "Open") done or
  cancelled ones don't show. Group by does nothing in a calendar.
- **Quick create is a plain `create` with `name` and `date_deadline`**: no keyword parsing
  ("#tag" stays in the title), the to-do lands in my first column (Inbox), me as the only
  assignee and follower, "Task Created": exactly what `quick_add` writes with `parse: false`.
  Ours (Q-K5) calls `quick_add` with parsing, so "#tag @user !" work as on the board; a plain
  title writes the same rows as Odoo.
- **Moving writes only `date_deadline`**, with the usual Deadline tracking message, exactly
  what `set_deadline` writes.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Calendar icon in the view switcher (3rd of four: kanban, list, calendar, activity); `/calendar` keeps the search | control panel, view buttons | project_task_views.xml:project_task_action_todo `view_mode` | | built | | notes/calendar-view.md |
| To-dos placed by Deadline (`date_deadline`), one-hour event at the deadline time; time hidden on the event | every scale | calendar_model.js:normalizeRecord, `hide_time` | project_task.date_deadline | built | (display) | notes/calendar-view.md |
| Scales Day, Week, Month (default), Year from a dropdown; "Show weekends" toggle in it | toolbar "Month ▾" | calendar_arch_parser.js `scales`, `mode`; calendar_controller.xml | | built | (display) | notes/calendar-view.md |
| Prev / next arrows, Today, the period title ("November 2026", "Week 49", "29 November 2026", "2026") | toolbar | calendar_controller.js | | built | (display) | notes/calendar-view.md |
| Side panel: mini calendar (month pager, today red, the shown period highlighted, click a day to go there), hide/show button | right panel, ▮ button | calendar_side_panel/*, calendar_date_picker | | built | (display) | notes/calendar-view.md |
| Side panel filters by assignee or tag | | (none: no `filters=` field in the arch) | | won't apply | | Odoo To-do has none; the search bar filters |
| Month: week numbers, today's date in a red circle, days outside the month dimmed, up to 5 to-dos a day then "+N more" | month grid | calendar_common_renderer.js (`event_limit` 5) | | built | (display) | notes/calendar-view.md |
| Week / day: hour grid scrolled to 6am, empty all-day row, to-do as a one-hour block at its time | week, day | calendar_common_renderer.js | | built | (display) | notes/calendar-view.md |
| Year: twelve small months, days with to-dos tinted in the to-do's colour; click a day → list "HH:MM title" and "+ Create"; a title opens the to-do | year | calendar_year/* | | built | (display) | notes/calendar-view.md |
| Colour by my personal stage (column), Odoo's 55-colour calendar palette by stage id | events, year tint, popover header | `color="personal_stage_type_id"`; colors.js:getColor | project_task_user_rel.stage_id | built | (display) | notes/calendar-view.md (palette table) |
| Past to-dos faded (deadline + 1 h is past) | events | calendar_common_renderer.js `o_past_event` | | built | (display) | notes/calendar-view.md |
| Weekends and the company's public holidays shaded ("unusual days") | month, week, year | project_task.py:get_unusual_days → resource calendar | resource_calendar_leaves | built | (display) | notes/calendar-view.md; the user Q-K4: shade them, name on hover (query table `unusual_day`) |
| Filters shared with the board (Open / Closed / Closed On / Deadline / title / tag); no deadline, archived and (by default) done to-dos not shown | search bar | project_task_view_todo_search | | built | (display) | notes/calendar-view.md; reuses lib/filters.ts:toWhere |
| Quick create: click a day (month) or a slot (week, day) → "New Event" dialog, Name, Create / Edit / Cancel, Enter creates, Esc closes; empty name refused | dialog | quick_create/calendar_quick_create.js; calendar_model.js:createRecord, buildRawRecord | project_task, project_task_user_rel, mail_followers, mail_message | built | calendar.yaml#quick-create | notes/quick-create.md; mockup needed |
| Quick create writes: deadline = the slot time (week/day) or **19:00** that day (month/year, Q-K1), my first column, "Task Created"; Odoo keeps the title as typed, ours understands #tag @user ! like the board's quick add (Q-K5) | | calendar_model.js:buildRawRecord, getAllDayDates | (same, plus tags, co-assignees, notices) | built | calendar.yaml#quick-create | notes/quick-create.md; `quick_add` with parsing, keywords preview line |
| Quick create "Edit": the full form with that deadline | dialog Edit | calendar_controller.js:editRecordInCreation | | built | | notes/quick-create.md; ours: as the board's quick add, Edit adds it and opens its panel |
| Closing quick create with a typed title asks Save / Discard / Keep editing | dialog | (Odoo closes and loses it) | | built | | notes/quick-create.md; the "forms save explicitly" rule |
| Drag a to-do to another day (month) or time (week, day): writes the deadline, Deadline tracking message | drag | calendar_common_renderer.js:onEventDrop → calendar_model.js:updateRecord | project_task.date_deadline, write_uid/date; mail_message (tracking, subtype 2) | built | calendar.yaml#move | notes/move.md |
| Odoo's month drag adds an hour on each move (19:00 → 20:00 → 21:00) | | fcEventToRecord / buildRawRecord with no `date_stop` | | won't apply | calendar.yaml#move | notes/move.md: an Odoo bug; ours keeps the time of day |
| Resize a to-do in week / day | drag the block's edge | onEventResize (no `date_stop`: only a top-edge resize moves the deadline) | | won't | | the user, Q-K6 (2026-11-29): no resizing, only dragging moves a to-do |
| Popover on click: header title in the to-do's colour, date (no time), Title, Priority stars, Tags (when any), Personal Stage (when any); Edit, Delete; × | event click | calendar_common_popover.*; arch fields | | built | calendar.yaml#edit-in-place | notes/popover.md; ours (the user, on the wireframe): opens straight in edit mode, a compact form (done tick, title, deadline date + time, stars, tags, column) with **OK** = one `save_todo`, Cancel, More…, Delete; changes on close ask Save / Discard / Keep editing |
| Popover priority stars set the priority at once (tracking message) | popover stars | priority widget, autosave | project_task.priority; mail_message | built | calendar.yaml#edit-in-place | notes/popover.md; ours: the stars are part of the form, saved by OK |
| Popover tags: click a tag to recolour it | popover tags | `on_tag_click: edit_color` | project_tags.color | built (action) | tags.yaml (set_tag_color) | notes/popover.md; chunk 06's colour picker |
| Popover Edit: the to-do's form in a dialog (no chatter) | Edit | `event_open_popup` → FormViewDialog | | built | | notes/popover.md; ours: **More…** opens the to-do panel (`/todo/:id`) with its chatter |
| Popover Delete: "Bye-bye, record!" confirmation, then deleted with its chatter | Delete | calendar_controller.js:deleteRecord | project_task and its messages, followers, user rows | built (action) | board.yaml (delete_todo) | notes/popover.md; `delete_todo` exists; ours: our own wording |
| Mark done from the calendar (done tick in the edit form, saved by OK; "Undo" toast) | edit form | (none in Odoo's popover) | project_task.state; mail_message | built | calendar.yaml#edit-in-place | notes/popover.md; ours, the user Q-K3 |
| Live: a to-do changed elsewhere moves on the calendar without reload | | (Odoo reloads on its own writes only) | | built | | ours: the `todos` collection is live (NOTIFY on project_task) |
| Phone: month grid with 7 narrow columns, titles wrapped, swipe for prev/next, the view switcher as one icon, side panel folded | 390 px | calendar_renderer_mobile.scss, calendar_controller_mobile | | built | (display) | notes/phone.md; ours, the user Q-K2: a day list (week strip, big rows, "+ Add") |
| Calendar scale and date in the URL (reload and back keep them) | | (Odoo keeps the scale in the action, not the URL) | | built | | ours: `?scale=week&date=2026-12-02` beside the filters |

Status: 29 rows. 24 `built` (2026-11-29, from the approved wireframes mockups/calendar.html,
quick-create.html, phone.html), 2 `built (action)` (tag colour, delete: the calendar only calls
them), 1 `won't` (resize, Q-K6), 2 `won't apply` (Odoo has no panel filters; its month-drag
+1 h bug). Ours among the built: the compact edit form on click with OK (one `save_todo`),
keywords in quick create (Q-K5), the unsaved-changes prompts, the done tick (Q-K3), holidays
named on hover (Q-K4), live moves, scale and date in the URL, the phone day list (Q-K2).

Built as: route `/calendar` (`web/todo/src/pages/CalendarPage.tsx`, lazy, FullCalendar 6 for
month/week/day only; year, mini calendar and phone screens hand-written), components in
`web/todo/src/components/calendar/`, logic in `web/todo/src/lib/calendar.ts` (unit-tested),
gallery section `/gallery#calendar`. Server: query table `unusual_day` + API entity
`unusual_days` (holidays in the company's time zone, `res_company.tz`: Odoo 20's
resource_calendar has no tz column), quick_add's deadline check. Checked in the browser as
Mitchell on to-do 223 (quick create with "#Home !" on Dec 8 → 19:00, tag Home, priority 1;
month drag → Dec 9 19:00; edit OK → one Title/Priority/State note; week drag; deleted from the
form): the rows match Odoo's. Small differences: the phone's Month and Year are tap-to-open
(no drag on a phone, as specced); the board's "My activities" filter (act=) isn't applied on
the calendar.
