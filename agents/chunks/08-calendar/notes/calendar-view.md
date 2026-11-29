# The calendar view: scales, controls, what shows and in which colour

Studied 2026-11-29 at http://localhost:8070/odoo/to-do?view_type=calendar as Mitchell Admin
(`shots/01-month.png`, `05-week.png`, `06-week-events.png`, `08-year.png`, `09-year-nov.png`,
`10-year-popover.png`, `12-day.png`). Read-only display: no scenario (moves and creates are in
`quick-create.md`, `move.md`).

## What Vantage already does

- The to-dos: the API entity `todos` (table `todo`) already filters `date_deadline` with
  `gte` / `lt` and every board filter (`lib/filters.ts:toWhere`); its row rule keeps them to my
  to-dos. **No new table or query table**: one live window per shown range.
- My column per to-do (the colour): `my_assignments` where `user_id = me` (`stage_id`), as the
  board reads it (`lib/useBoardData.ts`).
- Live updates: the `todos` collection follows NOTIFY on `project_task`; a deadline changed in
  Odoo or on the board moves the to-do on the calendar without reload.
- Unusual days (Q-K4: yes): one small query table, below.
- Wireframe: `mockups/calendar.html` (month, week, year, toolbar, mini calendar, holiday
  hover, popover, drag feedback).

## What the user sees

- **Switcher**: the calendar icon, 3rd of four (kanban, list, calendar, activity). The search
  bar stays (Open facet by default).
- **Toolbar**: ← → arrows, the scale dropdown ("Month ▾": Day, Week, Month ✓, Year, then a
  separator and "Show weekends" ✓), "Today", the period title: "November 2026" (month),
  "November - December 2026" + a "Week 49" chip (week), "29 November 2026" (day), "2026"
  (year). On the right a button that hides or shows the side panel.
- **Side panel** (right, ~260 px): a mini month calendar with its own ‹ › and "Nov 2026"; today
  in a red circle, the shown day or week highlighted (grey disc); clicking a day goes to it in
  the current scale. Nothing else in the panel (no filters: no `filters=` field in the arch).
- **Month** (default, opens on today's month): Sunday-first columns SUN..SAT (the locale's first
  day), ISO week numbers in the left margin (45..49), today's number in a red circle, days of the
  next/previous month with grey numbers, weekend columns shaded. To-dos as one-line coloured bars
  with the title only (no time), cut with an ellipsis; at most 5 a day, then "+N more" (a popover
  listing them).
- **Week**: 7 day columns with "SUN 29" headers (today red), an empty all-day row, an hour grid
  (6am visible at the top on open, scrolls to 0:00 and 23:00), to-dos as one-hour blocks at the
  deadline time with the title (wrapped), no time text. A to-do at 00:00 sits at the very top.
- **Day**: the same grid for one day ("Sunday 29").
- **Year**: twelve small months two per row (Jan..Dec), weekends and holidays shaded, each day
  with to-dos tinted in that to-do's colour (the first one's when several). Clicking a day opens a
  popover "December 2, 2026" listing "00:00 Analyst4: wizard to-do", "11:00 Analyst8: week slot"
  and "+ Create"; clicking a line opens the to-do (Odoo: the form dialog), "+ Create" opens quick
  create for that day.
- **Colours**: by my personal stage of the to-do (`personal_stage_type_id`). Odoo's colour number
  is the stage's id: class `((id - 1) % 55) + 1`, so Mitchell's Inbox (5) is mauve, Today (6)
  salmon, Later (9) pink, Cancelled (11) lavender; Marc's stages (12..18) get other colours. The
  bar uses the light shade, its left border / the popover header the strong one (table below).
- **Past**: a to-do whose deadline + 1 hour is past is drawn faded (grey text): Nov 16, Nov 28.
- **Unusual days**: weekends, plus the company's public holidays from its working-time calendar
  (Feb 13 "Public Time Off", Dec 25 "Christmas Day" shaded in the year view).
- **Empty**: no to-dos with a deadline in the period → an empty grid (no message).

### Odoo's calendar palette (observed CSS, `--o-event-bg` strong / `--fc-event-bg-color` light)

| n | strong | light | n | strong | light | n | strong | light |
|---|---|---|---|---|---|---|---|---|
| 0 | #a2a2a2 | #d5d5d5 | 19 | #173e43 | #97a8aa | 38 | #8cff00 | #cbff8c |
| 1 | #ee2d2d | #f7a1a1 | 20 | #348F50 | #a4cdb0 | 39 | #00f2ff | #8cf9ff |
| 2 | #dc8534 | #efc8a4 | 21 | #AA3A38 | #d9a6a5 | 40 | #004ab3 | #8caedd |
| 3 | #e8bb1d | #f5e099 | 22 | #795548 | #c3b3ad | 41 | #ff00d0 | #ff8cea |
| 4 | #5794dd | #b3cff0 | 23 | #5e0231 | #b78da2 | 42 | #ffa600 | #ffd78c |
| 5 | #9f628f | #d4b8cd | 24 | #6be585 | #bcf3c8 | 43 | #3acc00 | #a6e88c |
| 6 | #db8865 | #efc9ba | 25 | #999966 | #d1d1ba | 44 | #00b6bf | #8cdee2 |
| 7 | #41a9a2 | #aad8d5 | 26 | #e9d362 | #f5ebb8 | 45 | #0048ff | #8cadff |
| 8 | #304be0 | #a2aef1 | 27 | #b56969 | #debcbc | 46 | #bf7c00 | #e2c48c |
| 9 | #ee2f8a | #f7a1ca | 28 | #bdc3c7 | #e1e4e6 | 47 | #04ff00 | #8eff8c |
| 10 | #61c36e | #b8e4be | 29 | #649173 | #b9cec0 | 48 | #00d0ff | #8ceaff |
| 11 | #9872e6 | #d1c0f4 | 30 | #ea00ff | #f68cff | 49 | #0036bf | #8ca5e2 |
| 12 | #aa4b6b | #d9aebc | 31 | #ff0026 | #ff8c9d | 50 | #ff008c | #ff8ccb |
| 13 | #30C381 | #a2e4c6 | 32 | #8bcc00 | #cbe88c | 51 | #00bf49 | #8ce2ad |
| 14 | #97743a | #d0c0a6 | 33 | #00bfaf | #8ce2db | 52 | #0092b3 | #8ccedd |
| 15 | #F7CD1F | #fbe99a | 34 | #006aff | #8cbcff | 53 | #0004ff | #8c8eff |
| 16 | #4285F4 | #aac8fa | 35 | #af00bf | #db8ce2 | 54 | #b20062 | #dc8cb8 |
| 17 | #8E24AA | #cc9cd9 | 36 | #bf001d | #e28c99 | 55 | #649173 | #b9cec0 |
| 18 | #D6145F | #ed95b7 | 37 | #bf6300 | #e2b98c | | | |

A to-do with no personal stage of mine (can't happen for a to-do I see, but guard it) uses 0.

## What the original's code does

- `project_todo/views/project_task_views.xml:project_task_view_todo_calendar`: the arch above;
  `project_task_action_todo` lists `calendar` 4th in `view_mode` (kanban, form, list, calendar,
  activity) with the domain `user_ids in [uid]`, no project, no parent, not a template.
- `web/.../calendar_arch_parser.js`: `mode="month"` default scale, `scales`, `hide_time`,
  `event_open_popup`, `quick_create`, `show_unusual_days`, `event_limit` default 5.
- `calendar_model.js:normalizeRecord`: start = `date_deadline` in the user's zone; no
  `date_stop` → end = start + 1 h; `isAllDay` false (a datetime field without `all_day`);
  `colorIndex` = the stage id. `load` reads the records whose deadline falls in the shown range
  (`date_deadline` between the range's first and last instant) plus the search domain.
- `colors.js:getColor`: a number key → `((key - 1) % 55) + 1`.
- `calendar_common_renderer.js:eventClassNames`: `o_past_event` when now ≥ end; event limit;
  `getDayCellClassNames` shades unusual days.
- `project/models/project_task.py:get_unusual_days(date_from, date_to)`: the **company's**
  `resource_calendar_id` → `_get_unusual_days`: every day of the range with no working hours in
  that calendar (weekends) or covered by a global leave (`resource_calendar_leaves` with no
  `resource_id`, for that calendar or none, of that company).
- The week starts on the language's first day (`res_lang.week_start`, 7 = Sunday for en_US,
  the only active language); the week number is ISO. Ours: Sunday first (FullCalendar
  `firstDay: 0`), from the same column if a second language is ever activated.

## What the database shows

Read-only: the to-dos with a deadline for Mitchell (9 rows: 78, 206, 72, 71, 205, 140, 142, 76
open; 73 archived and done, not shown). Stage colours match: 205/206/140 Inbox (5) mauve,
71/72/142 Today (6) salmon, 76 Later (9), 78 Cancelled (11, state still in progress so "Open"
shows it). Company 1's calendar is 5 ("40 hours/week"); global leaves for company 1: ids 25
(Feb 13, calendar 1), 32-44 (US holidays, calendar NULL).

## Anti-patterns

- **The colour is the stage's database id**, so the same column name has a different colour
  for each person and colours jump around with ids, not meaning. We keep it anyway (the user
  chose "close to Odoo's colours", and the same to-do looks the same in both apps); listed
  under "Not asked" in questions.md, in case the user wants a meaning instead (by column order).
- **No time anywhere on month events** even though every to-do has one: kept (familiar); the
  popover shows the date only too. Our week / day blocks show the time in the block's
  `title` tooltip only.
- **The scale lives in the action**, a reload of a deep link comes back on Month. Ours keeps
  `scale` and `date` in the URL.

## Our design

- **Route** `/calendar` (React, `web/todo/src/pages/CalendarPage.tsx`, lazy-loaded like
  `ActivityPage`), `View` type gains `"calendar"`; the switcher gets a `CalendarDays` icon
  between List and Activity (`Shell.tsx`), and `closePanel` returns to `/calendar`. URL:
  the board's filter query plus `scale=day|week|month|year` (default month) and `date=YYYY-MM-DD`
  (default today), written with `replace`.
- **Library**: FullCalendar 6 (`@fullcalendar/react`, `/daygrid`, `/timegrid`, `/interaction`,
  `/multimonth` for the year), all MIT, the same engine Odoo draws with, so week numbers,
  "+N more", drag and drop, slot clicks and touch come for free; styled with Tailwind to our
  shadcn look through its CSS variables. ~60 kB gzipped, loaded only on `/calendar`. Writing
  the week grid by hand (overlaps, drag on touch, scrolling) is not worth it. Add with
  `web_run npm install @fullcalendar/react @fullcalendar/core @fullcalendar/daygrid
  @fullcalendar/timegrid @fullcalendar/interaction @fullcalendar/multimonth`.
- **Reading**: `useCollection(db.todos.where([...toWhere(filters), ["date_deadline","gte",
  rangeStart], ["date_deadline","lt", rangeEnd]]).sort("date_deadline","asc"))`, where the range
  is FullCalendar's visible range (`datesSet`), in the browser's zone like the board's deadline
  labels (`lib/format.ts`). When the Deadline period filter is also on, both apply (AND).
  Colours from `db.my_assignments.where({ user_id: uid })` → `stage_id` → palette above, in
  `web/todo/src/lib/calendar.ts` (`stageColor(stageId) → { strong, light }`, `rangeFor(scale,
  date)`, `eventsFrom(todos, stageOf)`), unit-tested.
- **Components** (`web/todo/src/components/calendar/`): `CalendarToolbar` (arrows, scale menu
  with "Show weekends", Today, title, "Week N" chip, panel toggle), `MiniMonth` (side panel; a
  small hand-written month grid, no library), `CalendarEvent` (bar or block: title, faded when
  past), `YearDayPopover` ("HH:MM title" lines, "+ Create"), plus `TodoPopover`
  (`popover.md`) and `QuickCreateDialog` (`quick-create.md`). Gallery section `/gallery#calendar`
  with sample to-dos: empty month, a busy day (7 to-dos → "+2 more"), past ones, a long title,
  week with a 00:00 and a 23:00 to-do, the year with tints, phone width.
- **Show weekends**: a toggle in the scale menu, remembered in local storage (`calendar.weekends`).
- **Unusual days** (the user, Q-K4, 2026-11-29: shade holidays, name on hover): query table `unusual_day` (postgres `rhai:`,
  read-only): `day` (date, id), `name`: the company's global leaves (`resource_calendar_leaves`,
  `resource_id IS NULL`, `company_id` = my company (`res_users.company_id` of `session.uid`;
  the session has no company field), `calendar_id` NULL or the company's
  `resource_calendar_id`) expanded per day with `generate_series` in the company calendar's
  time zone (`resource_calendar.tz`), args `from`, `to`. Weekends come from the calendar's
  working days (`resource_calendar_attendance`); to keep it small, Saturday and Sunday are
  enough (every calendar here is Mon-Fri). API entity `unusual_days` (read, filter `day`).
  Shading only; the holiday name as the day's tooltip (ours).
- **Phone**: `phone.md`.

## How it is checked

Display, no scenario: side by side with Odoo's month, week and year on Mitchell's demo to-dos
(the 8 open ones above) at 1440×900; colours compared per stage; a deadline changed in Odoo
moves in ours without reload; gallery states reviewed; the Performance pass: one `todos`
window per range change, no refetch on hover or popover.
