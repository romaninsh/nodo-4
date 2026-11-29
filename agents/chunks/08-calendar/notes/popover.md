# The popover on a to-do (and Edit, Delete, priority, tags)

Studied 2026-11-29 as Mitchell Admin on to-do 205 "Analyst4: wizard to-do" (`shots/02-popover.png`,
`03-edit-dialog.png`) and test to-dos 221/222 (`13-delete-confirm.png`; priority star on 221).

## What Vantage already does

- Priority stars: `set_priority` (chunk 01 row action) writes the priority and its tracking
  note, as Odoo's popover star does.
- Tag recolour: chunk 06's colour picker and `set_tag_color`.
- Delete: `delete_todo` (chunk 01) deletes the to-do with its messages, followers, user rows and
  activities, as Odoo's unlink does; our `Confirm` component asks first.
- Edit: the to-do panel (`/todo/:id`, chunk 02) with its chatter (chunk 03).
- Nothing new on the server.

## What the user sees

- Click a to-do (month, week, day) → a popover beside it: a header in the to-do's light colour
  with the title and ×; then a calendar icon and the date in words, **no time**
  ("December 2, 2026"); "Title" and the title; "Priority" and three stars (click = set at once;
  clicking the lit star again lowers it); "Tags" and the coloured chips (only when the to-do has
  tags; a chip click opens the colour picker); "Personal Stage" and my column's name ("Inbox");
  a footer with **Edit** (purple) and **Delete** (red).
- **Edit** opens "Open: <title>" — the to-do form in a dialog (stage bar, title, stars, done
  check, Assignees, Tags, Deadline, description; no chatter) with Save / Discard.
- **Delete** opens "Bye-bye, record!" ("Ready to make your record disappear into thin air? Are
  you sure? It will be gone forever! Think twice before you click that 'Delete' button!") with
  Delete / "No, keep it"; Delete removes it from the calendar.
- In the year view, a line in the day's list opens the Edit dialog straight away (no popover).
- No "mark done" anywhere in the popover; no assignees shown.

## What the original's code does

- `calendar_common/calendar_common_popover.*`: header (title, colour class), the date
  (`hide_time` → date only), the arch's `<field>`s in order with their widgets (`priority`
  autosaves; `many2many_tags` with `on_tag_click: edit_color`; `invisible="not tag_ids"` and
  `invisible="not personal_stage_id"`), Edit / Delete buttons (`canEdit`, `canDelete`).
- `calendar_controller.js:editRecord`: `event_open_popup` → `FormViewDialog` on the to-do form;
  `deleteRecord` → `ConfirmationDialog` with the texts above → `unlinkRecord`.
- `calendar_year/calendar_year_popover.*`: per-day list "HH:mm title", `+ Create`; a record click
  calls `editRecord`.

## What the database shows

- Star on 221 (priority 0 → 1): project_task.priority "1", write_date; message 5288 tracking,
  subtype 2, "Low priority → <b>Medium priority</b> <i>(Priority)</i>" (same as the board's star).
- Delete of 222 and 221: project_task, their user_rel rows (222, 223), follower 683 and
  messages 5283-5288 all gone.

## Anti-patterns

- **"Bye-bye, record!" / "disappear into thin air"**: the generic, jokey text. Ours, the card's
  delete question (`TodoCard.tsx`, `Confirm.tsx:deleteText`): title "Delete to-do", body
  "Delete "<title>"? This removes the to-do and its history for everyone on it. You can't undo
  this.", Delete / Keep it.
- **Edit opens a second, chatter-less copy of the form** in a modal over the calendar. Ours:
  the one to-do panel (`/todo/:id`), the same as from the board, with chatter; closing returns
  to `/calendar` with its scale and date.
- **"Title" repeated** under a header that already shows the title: ours drops the Title row.
- **The date without the time** although the to-do has one: ours shows "Wed, Dec 2 · 11:00 AM"
  (the board's deadline words), the time being useful when it is not the default. Familiar
  layout otherwise.

## Our design

- `TodoPopover` (`web/todo/src/components/calendar/TodoPopover.tsx`, Radix popover anchored to
  the event; on a phone a bottom sheet): header (light colour, title, ×), deadline line,
  Priority stars (`todo.set_priority({ priority })`: clicking the lit star clears it, as in
  Odoo; the card's star control reused), Tags (chunk 06 `TagCell`-style chips with the colour picker; hidden when none),
  "Column" with my column's name (Odoo's "Personal Stage"; the board calls them columns),
  footer **Open** (primary: navigates to `/todo/:id`, state `{ view: "calendar" }`) and
  **Delete** (red; `Confirm` then `todo.delete_todo()`; toast "To-do deleted"). Keyboard: Esc
  closes, Enter = Open, Delete key = Delete (with the question).
  Q-K3 may add a done check (the card's `toggle_done`).
- Wireframe needed: `mockups/calendar.html` shows the popover over the month.
- Year view: a line in `YearDayPopover` opens `/todo/:id` straight away, as Odoo does.

## Scenario

None new: `set_priority`, `set_tag_color`, `delete_todo` (and `toggle_done` if Q-K3) have their
scenarios in board.yaml / tags.yaml. Display checked side by side.
