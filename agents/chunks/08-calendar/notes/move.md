# Moving a to-do: drag to another day or time (and resize)

Studied 2026-11-29 03:22-03:23 as Mitchell Admin on test to-dos 222 (week drag) and 221 (two
month drags); both deleted afterwards.

## What Vantage already does

- `set_deadline` (chunk 01, row action on `todos`) writes exactly what Odoo's drop writes: the
  deadline, `write_uid` / `write_date`, and one Deadline tracking note in my time zone's words
  ("Dec 2, 2026, 4:15 PM (GMT+00:00) → **Dec 2, 2026, 11:00 AM (GMT+00:00)** (Deadline)"); it
  refuses a to-do I'm not on and writes nothing when the value doesn't change. It already
  accepts a full timestamp (board.yaml: `"2026-12-05T09:00:00Z"`). **No new action.**

## What the user sees

- Any to-do can be dragged (month, week, day; not in the year view). While dragging, the
  to-do's copy follows the pointer and the target day / slot is highlighted.
- **Week / day**: drop on another time and/or day → the deadline becomes that slot's start.
  Observed: 222 from Wed 16:15 to Wed 11:00.
- **Month**: drop on another day → the date changes; Odoo **adds one hour** each time
  (221: Dec 1 19:00 → Nov 30 20:00 → Dec 1 21:00).
- Drop outside the grid: the to-do snaps back. A refused write (e.g. someone removed me): it
  snaps back with Odoo's error dialog.
- Resize: in week / day the block's top and bottom edges can be dragged. With no end field, a
  bottom-edge resize stores nothing (the block snaps back to one hour on reload); a top-edge
  resize moves the deadline to the new start.
- No confirmation, no toast.

## What the original's code does

- `calendar_common_renderer.js:onEventDrop` → `fcEventToRecord(event)` →
  `calendar_model.js:updateRecord` → `buildRawRecord` without `name` →
  `orm.write("project.task", [id], { date_deadline })`, then reload; on error `info.revert()`.
- `fcEventToRecord` in week/month keeps the old hour for an event drawn as all-day; the month
  drop of a one-hour timed event serialises the start one hour late (no `date_stop` to anchor
  it), hence +1 h per move: an Odoo bug.
- `onEventResize` → the same `updateRecord`: only `date_deadline` (= the new start) is written.
- `project_task.py`: `date_deadline` has `tracking=7` → one tracking message (note, subtype 2)
  with the old and new value in the author's zone.

## What the database shows

| move | project_task | mail_message |
|---|---|---|
| 222 week drag | date_deadline 16:15 → 2026-12-02 11:00:00, write_date 03:22:24 | 5285 tracking, subtype 2: "Dec 2, 2026, 4:15 PM (GMT+00:00) → <b>Dec 2, 2026, 11:00 AM (GMT+00:00)</b> <i>(Deadline)</i>" |
| 221 month drag to Nov 30 | 19:00 → 2026-11-30 20:00:00 | 5286 "Dec 1, 2026, 7:00 PM … → Nov 30, 2026, 8:00 PM … (Deadline)" |
| 221 month drag back to Dec 1 | → 2026-12-01 21:00:00 | 5287 "Nov 30, 2026, 8:00 PM … → Dec 1, 2026, 9:00 PM … (Deadline)" |

No other rows (no follower, no notification, the user_rel untouched).

## Anti-patterns

- **+1 hour on every month move**: ours keeps the time of day: the new deadline is the
  dropped day at the to-do's old local time (Dec 1 19:00 → Nov 30 19:00).
- **Resize that stores nothing**: a to-do has one moment, not a span. Ours: no resize handles
  (FullCalendar `eventDurationEditable: false`); dragging is the one way to move it. **The
  user, Q-K6 (2026-11-29): no resizing.**
- **Silent snap-back with a technical dialog** on refusal: ours shows the action's message in
  our toast ("You are not on this to-do") and puts the to-do back.

## Our design

- Drag feedback (wireframe `mockups/calendar.html`): the dragged to-do's copy follows the
  pointer at 70 % opacity, the original place shows a dashed outline, the target day (month) or
  slot (week/day) is tinted in the to-do's light colour with the new time beside the pointer
  ("Mon 30 · 7:00 PM"); Esc cancels the drag.
- FullCalendar `editable: true`, `eventDurationEditable: false`, `eventDrop` →
  `newDeadline(oldIso, info.event.start, scale)` in `web/todo/src/lib/calendar.ts`: week/day =
  the drop start; month = the drop day + the old local hours and minutes; then
  `todo.set_deadline({ date_deadline: iso })` on the `todos` record (the row action, as the
  list's deadline cell calls it, `pages/TodoList.tsx`). Optimistic: the to-do stays where dropped; on failure
  `info.revert()` and the toast with the message. Live updates bring the server's value back.
- Keyboard (ours, small): with a to-do focused in the calendar, Alt+← / Alt+→ move it one day
  (same `newDeadline` month rule). Optional; list it in the keys help if built.
- Phone: long-press then drag (FullCalendar's touch delay 500 ms, `longPressDelay`), like the
  board's long-press (`lib/useLongPress.ts`).

## Scenario

`tests/scenarios/calendar.yaml`, scenario `move`: a week move (new time, tracking body), a
month move keeping 19:00, a no-op drop (same value → no message), what-if `not-mine` (refused).

## How it is checked

The scenario; in Odoo: after a drag in ours, Odoo's calendar shows the to-do on the new day and
its chatter has the Deadline line, same as Odoo's own drag.
