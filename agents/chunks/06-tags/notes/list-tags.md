# Tags in the list: edit in a row, multi-edit Add / Remove

Studied 2026-11-29 in Odoo's list (optional Tags column switched on, then off again): to-dos
138 "Analyst: keywords" and 211 "Analyst5: multi-edit one" ticked, Home added in 211's cell,
then removed. Shots `shots/odoo-list-multi-confirm.png`, `odoo-list-multi-remove.png`. Code:
`project_todo/views/project_task_views.xml:project_task_view_todo_tree` (`editable="bottom"`,
`multi_edit="1"`, `tag_ids` optional hidden, `no_create_edit`, `edit_color`, `use_user_history`).

## What the user sees

- Tags column (optional, hidden by default): chips, colour 0 shown grey.
- Click a row's Tags cell: the row edits inline; the field works as on the form (picker with
  recently used first, `Create "<text>"`, "Search more...", × on chips, colour popover on a
  chip). Save / Discard in the control panel.
- With several rows ticked, a change in one row's Tags asks: "Confirmation / Are you sure you
  want to update 2 records? / Field: Tags / **Add:** <Home chip>" (or **Remove:**), Update /
  Discard. Update applies that **delta** to every ticked row.

## What the original's code does

The multi-edit sends the edited row's x2many commands (LINK / UNLINK) to every ticked record:
an add or remove, never a replace. One `write` on all rows (same `write_date`); tags aren't
tracked, so no message.

## What the database shows

- Add Home: `project_tags_project_task_rel` (138, 14) and (211, 14) inserted; 138 kept 11 and
  18; `project_task` 138 and 211 `write_uid` 2, `write_date` 01:40:48.29 (both the same);
  no `mail_message`.
- Remove Home: both link rows deleted; both to-dos written again (01:41:21.52); no message.

## What we have (chunk 01 / 05)

The list's Tags column is read-only chips (`web/todo/src/pages/TodoList.tsx`); row editing
covers Title, Priority, Deadline (and Assignees, chunk 05). `action/multi_edit.yaml` takes
`priority`, `date_deadline`, `name`, `user_ids` (with `add_user_ids` / `remove_user_ids`).

## Anti-patterns

- None new. Odoo's confirmation is good; we keep it (as for assignees, chunk 05).

## What Vantage already does

- All-or-nothing over the ticked rows: `atomic: true` on `multi_edit`; nothing new.

## Our design

- One row: the Tags cell opens the same `TagField` picker; the row's save calls
  `todos.save_todo` with `tag_ids` / `new_tags` (exists). Colour popover on its chips
  (`recolour.md`).
- Several rows ticked: `multi_edit` gets `field: "tag_ids"` with `add_tag_ids`,
  `remove_tag_ids` (arrays of ids) and `new_tags` (names; each reused by case-insensitive name,
  else created with a random colour 1-11 and `name {"en_US": …}`, then added). Refuse nothing
  to add or remove: `fail("Pick a tag to add or remove")`. Every ticked row checked first (the
  existing "To-do N can't be changed: it is not one of yours"). Per row: insert missing links,
  delete removed ones, `todo` patch `write_uid` (normalise stamps `write_date`) even when the
  row already had the tag; no message.
- Web: the confirmation "Update N to-dos? Tags · Add: <chip>" / "Remove: <chip>", Update /
  Cancel, as the assignee multi-edit of chunk 05.

## How it is checked

`tests/scenarios/tags.yaml`, scenario `multi-edit-tags` (add, remove; what-ifs
`project-task-ticked`, `nothing-picked`, `new-tag-in-multi-edit`).
