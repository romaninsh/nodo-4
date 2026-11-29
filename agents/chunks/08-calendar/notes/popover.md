# Clicking a to-do: Odoo's popover, ours a compact edit form (OK, More…, Delete)

Studied 2026-11-29 as Mitchell Admin on to-do 205 "Analyst4: wizard to-do" (`shots/02-popover.png`,
`03-edit-dialog.png`) and test to-dos 221/222 (`13-delete-confirm.png`; priority star on 221).

## What Vantage already does

- The save: `save_todo` (chunk 02, the form's explicit save) writes title, deadline,
  priority, done, tags and my column in one call with one tracking note. Odoo's popover star
  wrote through `set_priority` semantics; ours folds it into the OK.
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

## Our design: a compact edit form, not a read-only popover

**The user, on the calendar wireframe (2026-11-29): "open as edit when clicked, with OK
button".** Clicking a to-do (month, week, day, and a line of the year's day list) opens it
straight in edit mode.

- `TodoQuickEdit` (`web/todo/src/components/calendar/TodoQuickEdit.tsx`): a compact form in a
  Radix popover anchored to the event (≈340 px wide); on a phone a bottom sheet. Every field is
  editable at once, nothing is written until OK:
  - header in the to-do's light column colour: the round **done tick** (toggles the form's
    `done`), the **title** as an input (focused, text selected), ×;
  - **Deadline**: a date input and a time input ("Fri, Dec 4" · "10:00 AM"), with Clear (no
    deadline: the to-do leaves the calendar on OK);
  - **Priority**: three stars (clicking the lit star clears it), in the form only;
  - **Tags**: chunk 06's tag field (chips, picker with recently used first, `Create "<name>"`);
    a chip's colour picker still recolours the tag at once (`set_tag_color`, a tag setting, as
    on the board), it is not part of the to-do's save;
  - **Column**: a dropdown of my columns (Odoo's "Personal Stage");
  - footer: **OK** (primary), **Cancel**, then on the right **More…** (the full panel
    `/todo/:id`, state `{ view: "calendar" }`; with unsaved changes the three-way question
    first) and **Delete** (red; `Confirm` with the card's words, then `todo.delete_todo()`;
    toast "To-do deleted").
- **OK** sends **one** `todo.save_todo({ name, date_deadline, priority, done, tag_ids, new_tags,
  stage_id })` with only the changed fields (chunk 02's form save): one row update, one
  tracking note (Title, Priority, State, Deadline lines in Odoo's order; posted with the Done
  subtype when the state changed), tags and my column untracked, as Odoo's form save. OK with
  no change just closes. While saving OK shows "Saving…"; a refusal ("Give the to-do a title",
  "Pick a date between 1900 and 2100", "You are not on this to-do") shows in red in the form,
  nothing lost. After OK: the to-do moves to its new day/time/colour; ticked done with the Open
  filter on, it leaves the calendar with a toast "Marked done · Undo" (Undo = `toggle_done`).
- **Cancel / Esc / × / a click outside**: closes when nothing changed; with changes the
  project's `SaveChangesPrompt` ("Save changes?" Keep editing / Discard / Save).
- Keyboard: Enter in the title or Ctrl+S / Alt+S = OK; Esc = Cancel.
- This replaces Odoo's one-click star in the popover (now part of the explicit save, per the
  binding "forms save explicitly" rule; one-click star and done stay on the board's cards and
  the phone's day-list rows).
- Wireframe: `mockups/calendar.html` section 1 (the form over the month) and section 5 (the
  year's day list opening it).

## Scenario

`tests/scenarios/calendar.yaml`, scenario `edit-in-place`: one OK changing title, deadline,
priority, tag and column (one tracking note: Title, Priority, Deadline), then OK with done
ticked (Done subtype). `save_todo`'s refusals are in form.yaml; `delete_todo` in board.yaml.
