# Quick create on a date or a time slot

Studied 2026-11-29 03:20-03:22 as Mitchell Admin (`shots/04-quick-create.png`,
`07-week-slot-click.png`). Test to-dos 221 (month, Dec 1) and 222 (week, Wed Dec 2 slot), both
deleted afterwards from the calendar's popover.

## What Vantage already does

- `quick_add` already writes every row Odoo's create writes for a to-do (the to-do, my
  `project_task_user_rel` row in the given column, me as follower with subtype 1, "Task
  Created"), parses "#tag @user !" by default (or keeps the title with `parse: false`), and
  already takes `date_deadline`. **No new action**; one small change: validate the deadline
  (below).
- The to-do panel (`/todo/:id`, chunk 02) for "Edit", as the board's quick add opens it.

## What the user sees

- **Month**: clicking a day's empty area (not a to-do) opens a small modal "New Event" with
  "Name:" (an underlined input, focused), and Create (primary), Edit, Cancel, ×. Enter = Create,
  Esc = close. An empty name: the input turns red and a toast "Invalid fields: Meeting Subject"
  (Odoo's generic calendar words). Dragging across several days in month selects them, but the
  to-do still gets only the first day (one deadline).
- **Week / day**: clicking a time slot opens the same dialog; the slot's start time becomes the
  deadline (15-minute slots; clicking at 16:15 gave 16:15). Dragging over several slots selects
  a range; only its start is kept.
- **Year**: a day's popover "+ Create" opens the same dialog for that day (month behaviour).
- After Create the to-do appears on that day in its column's colour (Inbox: mauve); no toast.
- **Edit** opens Odoo's to-do form in a dialog, prefilled with the name and that deadline.

## What the original's code does

- `quick_create/calendar_quick_create.js:createRecord` → `calendar_model.js:createRecord`:
  `buildRawRecord` → `orm.create("project.task", [{ name, date_deadline }])` with context
  `default_name`, `default_date_deadline` (`makeContextDefaults`; plus `default_allday` in
  month/year). It writes `name` (`create_name_field` unset), **not** `display_name`, so the
  To-do keyword parser (`project_task.py:_inverse_display_name`, used by the board's quick add)
  never runs: "#AnalystNewTag" stayed in the title, no tag row.
- `buildRawRecord`, a day click (month/year): the event is "all-day" in FullCalendar, the
  field is a datetime with no `all_day` field, so `getAllDayDates` gives 07:00-19:00 in the
  user's zone, and Odoo stores **19:00** (observed: `2026-12-01 19:00:00` UTC for Europe/London).
  A slot click (week/day): the slot's start time.
- `project_task.py:create`: no project → the to-do; me as assignee (the default `user_ids`),
  my first personal stage (Inbox, sequence 1) as the personal stage, me as follower, the "This
  new task is not part of any project." message (subtype 29). `date_assign` stays NULL (no
  `user_ids` sent).
- `calendar_controller.js:editRecordInCreation` → `editRecord` with the defaults → the form.

## What the database shows

Before: max project_task 219, max mail_message 5281 (5282 was a deleted analyst message).
After the month create (to-do 221, typed "Analyst8: month quick create #AnalystNewTag" on Dec 1):

| table | row |
|---|---|
| project_task 221 | name "Analyst8: month quick create #AnalystNewTag" (as typed), date_deadline 2026-12-01 19:00:00, priority 0, state 01_in_progress, sequence 10, date_assign NULL, company_id NULL, create/write uid 2 |
| project_task_user_rel 222 | task 221, user 2, stage 5 (Inbox) |
| mail_followers 683 | res_id 221, partner 3 (me) |
| mail_message 5283 | notification, subtype 29, "<div><p>This new task is not part of any project.</p></div>" |
| project_tags_project_task_rel | none |

After the week slot create (to-do 222 "Analyst8: week slot", slot Wed Dec 2): the same rows
(user_rel 223 stage 5, message 5284) with date_deadline 2026-12-02 16:15:00.

That is exactly `quick_add`'s row set for a plain title (with keywords ours also writes what
the board's quick add writes for them, Q-K5), `stage_id` = my first column and no
`assign_date` (board.yaml#quick-add asserts the same columns).

## Anti-patterns

- **"New Event" / "Meeting Subject"**: the calendar's generic words, not To-do's. Ours: "New
  to-do" / "Give the to-do a title" (the quick add's words).
- **19:00 on a day** is an accident of the calendar's 07:00-19:00 "all day" window, and differs
  from the board, where a deadline picked without a time is 09:00 (`lib/format.ts`), and the
  "Add a To-Do" wizard (00:00). **The user, Q-K1 (2026-11-29): 19:00 like Odoo**, so a to-do
  made on either side sits at the same time.
- **No keyword parsing** although the board's quick add parses "#tag @user !". **The user, Q-K5:
  ours understands them** (one way of typing everywhere), with the board's preview line.
- **Closing loses the typed title** (Esc, ×, a click outside). Ours, under the binding "forms
  save explicitly" rule: a typed title asks first.
- **A drag over several days or slots** silently keeps only the start: ours selects one day or
  one slot only (FullCalendar `selectable` with `selectAllow` one day / one slot).

## Our design

- `QuickCreateDialog` (`web/todo/src/components/calendar/QuickCreateDialog.tsx`, Radix dialog;
  approved wireframe `mockups/quick-create.html`): title "New to-do", the day and time under it
  ("Tue, Dec 1 · 7:00 PM" or "Wed, Dec 2 · 4:15 PM"), the board's "To-do Title" input with its
  ⓘ keyword help and placeholder "e.g. Send Invitations", and **the board's preview line** under
  it as soon as a keyword is typed (`“Pay rent” · Tags: Home, Bills (new) · Assign: Marc Demo ·
  ★★`, from `lib/keywords.ts`, exactly as `QuickAdd.tsx`). Buttons **Add** (primary, Enter),
  **Edit** (as the board's quick add: adds it, then opens its panel `/todo/:id`), **Cancel**.
  No Deadline field: the clicked day or slot is the deadline.
  - Empty title: the input turns red with "Give the to-do a title"; nothing sent.
  - Refused by the server (e.g. "That column is not one of yours", the year check): the
    message in red under the input, the title kept.
  - While sending: Add disabled ("Adding…"), no double create. After Add: the dialog closes and
    the to-do appears on its day highlighted for 2 s (the board's `fresh` style).
  - **Unsaved title**: Esc, ×, Cancel or a click outside with a non-empty title opens the
    project's three-way question, the layout of `components/form/SaveChangesPrompt.tsx`
    (Keep editing · Discard · primary): title "Add this to-do?", text ""Pay rent" isn't added
    yet.", buttons **Keep editing** (back to the field), **Discard** (closes), **Add** (sends
    it, focused). An empty title closes at once.
- The call: `db.run.quick_add.start({ name, stage_id: firstColumnId, date_deadline: iso })`
  (parsing on: the action's default, Q-K5) where `firstColumnId` is my first active column by
  (sequence, id) from `db.stages` (the board already knows it), and `iso` = the slot start
  (week/day) or the day at 19:00 local (month/year, Q-K1), as UTC ISO
  (`2026-12-01T19:00:00.000Z`). With keywords the action writes the tags, co-assignees (each
  in their first column), their follower rows and assignment notices, as on the board
  (board.yaml#quick-add); `date_assign` stays NULL as the board's quick add leaves it.
- **Action change** (`action/quick_add.yaml`): validate `date_deadline` with `b::valid_day` and
  fail with `b::date_range_message()` ("Pick a date between 1900 and 2100"), as `set_deadline`
  does, instead of letting `date()` throw. No other change; the action stays the board's.

## Scenario

`tests/scenarios/calendar.yaml`, scenario `quick-create`: a plain month-day create (19:00,
Inbox, one follower, "Task Created", no tracking message: Odoo's rows), a month-day create with
"#home @Marc !" (title "Call the dentist", tag Home, Marc assigned in his Inbox, Marc followed
and notified, priority 1), a week-slot create (16:15), what-ifs `empty-title`,
`impossible-deadline`.

## How it is checked

The scenario (business rows); in Odoo: a to-do made in ours on a month day opens in Odoo's
calendar on the same day and time, with "Task Created" in its chatter.
