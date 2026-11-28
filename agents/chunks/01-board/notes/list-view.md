# List view: rows, groups, optional columns, add a line, multi-edit

Studied 2026-11-28 at http://localhost:8070/odoo/to-do?view_type=list, view
`project_todo/views/project_task_views.xml:project_task_view_todo_tree`
(`js_class="todo_list"`, `static/src/views/todo_list/todo_list_controller.js:TodoListController`).
Rows diffed after a multi-edit (to-dos 138, 139), an "Add a line" (to-do 142) and inline edits
of its deadline and title.

## What Vantage already does

- Reading, sorting and grouping the rows: the `todos` entity as for the board.
- Editing one field of one row: the row actions of round 1 (`toggle_done`, `set_priority`,
  `move_card`); a title edit is a new small action (below), since the API denies plain updates.
- Many rows at once, all or none: one `kind: script` action with `atomic: true` over the
  ticked ids (one transaction, rolled back on any refusal).

## What the user sees

- Grouped by **Personal Stage** by default (facet "Personal Stage" shown here, unlike the
  kanban), groups in my column order with "<name> N records"; open groups for unfolded columns,
  collapsed for folded ones (Done, Cancelled). "Add a line" closes every open group; "Add a
  Personal Stage" at the very bottom (chunk 07).
- Columns: the done check (20 px, no header), **Title**, **Priority** (stars, 70 px),
  **Deadline** (relative date, same words and colours as the card), a "View" button per row
  (opens the form, chunk 02). Optional columns behind the ⚙ (tune) icon, hidden by default:
  **Assignees** (avatars; required), **Activities**, **Tags** (no "create" from the cell),
  **Stage** (my personal stage). Headers sort (Title, Priority, Deadline).
- Click a cell: the row turns into an inline editor (`editable="bottom"`); Save / Discard
  appear in the control panel (Alt+S, Alt+J).
- Select rows (checkboxes): "N selected ✕" and an **Actions** menu: Export (left out),
  Duplicate, Archive, Unarchive, Delete (`archive-duplicate-delete.md`). Printing is removed
  (`TodoListController.actionMenuItems`).
- **Multi-edit** (`multi_edit="1"`): with several rows selected, changing a field in one of them
  asks "Confirmation / Are you sure you want to update 2 records? / Field: Priority / Update to:
  ★☆☆ / Update · Discard".

## What the database shows

- Multi-edit priority on 138 (High) and 139 (Urgent) → Medium: one `write` of both rows
  (`priority '1'`, same `write_date`), and **one tracking message per row**, as a single star
  click writes it: `<div>High priority → <b>Medium priority</b> <i>(Priority)</i>\n</div>` on 138,
  `<div>Urgent → <b>Medium priority</b> <i>(Priority)</i>\n</div>` on 139 (subtype 2, internal,
  no parent). The multi-edit sets the chosen value: it never applies the "click the lit star
  clears it" toggle.
- "Add a line" under Today, title "Analyst: list add line" (142): the same rows as a board quick
  add (`create-side-effects.md`): my assignee row in **that group's column** (6), me as
  follower, "Task Created" message. Two differences: **`date_assign` is set** (the list has a
  `user_ids` field, so the creator arrives in the create values), and **no keyword parsing**
  (the list edits `name`, not `display_name`; `#tag @user !` stay in the title).
- Inline edits on 142 (seen): deadline set → message
  `<div>None → <b>Dec 5, 2026, 9:00 AM (GMT+00:00)</b> <i>(Deadline)</i>\n</div>` (an empty old
  value is written as "None"; the new one in the user's time zone, Europe/London for admin, as
  "MMM d, yyyy, h:mm a (GMT±hh:mm)"); title changed → `<div>Analyst: list add line → <b>Analyst:
  list add line renamed</b> <i>(Title)</i>\n</div>`. Both subtype 2, internal, no parent, like
  the priority message.

## Anti-patterns

- **Two ways to add that write different rows** (board quick add vs. list line: `date_assign`,
  keywords). We use one action, `quick_add`, for both; from the list it is called with
  `parse: false` and `assign_date: true` so the rows stay identical to Odoo's for each screen.
- **Optional columns hidden in a menu nobody opens.** Kept (familiar), but our list remembers
  the user's choice per browser.

## Our design

- Web `/list` route (`TodoList` page): grouped by my stage (or by the board's group-by),
  columns and widths as above, optional columns in a "Columns" menu, folded groups collapsed,
  "Add a line" per group (inline title field; Enter adds and opens the next line), row click =
  inline edit of Title / Priority / Deadline, "View" opens the form (chunk 02).
- Actions (row actions on `todo`, all `atomic: true` because each writes the to-do and its
  tracking message):
  - `quick_add` gets `parse` (bool, default true) and `assign_date` (bool, default false).
  - `rename(name)`: refuse an empty title (`fail("Give the to-do a title")`); write `name`;
    tracking message with label "Title" from a new helper
    `lib/odoo_mail.rhai:field_tracking(task_id, author, label, old_text, new_text, at)`, the
    same row shape as `priority_tracking` with the label and texts given (escaped).
  - `set_deadline(date_deadline)` (empty clears): write it (whole seconds, UTC); tracking
    label "Deadline", each value as Odoo renders it: empty → `None`, else
    `Dec 5, 2026, 9:00 AM (GMT+00:00)` in the acting user's time zone (`res_partner.tz`).
  - Priority: `set_priority` with `exact: true` (see `search-filters-groupby.md`).
- Per-field logic shared, not duplicated: `lib/board.rhai` holds `apply_priority`,
  `apply_deadline`, `apply_name` (each takes the row, the value, me and now, and returns the
  `todo` patch and the tracking `message` row, or `()` when the value doesn't change). The row
  actions above and `multi_edit` call the same functions (actions can't call actions inside
  `atomic`).
- Multi-edit, **all or none, like Odoo** (Q9, answered 2026-11-28): selection bar ("N selected
  ✕", Actions); editing a cell with rows selected shows the same confirmation text ("Are you
  sure you want to update N records? / Field: … / Update to: …"), then calls one action:
  - `multi_edit` (`kind: script`, no `table:`, `atomic: true`: every ticked row changes, or none
    does; Odoo's single `write`). Params: `ids` (the ticked to-do ids, a list), `field`
    (`priority` | `date_deadline` | `name`), `value` (string; empty clears a deadline).
  - First checks every id, before writing anything: a to-do I can't read (not mine, deleted, a
    project task now) → `fail("To-do <id> can't be changed: it is not one of yours")`; a value
    the field refuses → `fail("\"<title>\" can't be changed: <reason>")` (e.g. `Give the to-do a
    title`, `Priority is 0 to 3`). The message names the to-do that blocked it.
  - Then, for each row, the same patch and tracking message as the single-row action (priority
    is always the exact value: no "same star clears" toggle). A row whose value doesn't change
    gets its audit columns written and no message (Odoo writes every row, tracks only changes).
  - Returns `#{ updated: n }`. Any failure rolls the whole run back; the screen shows the
    message and keeps the selection.

## How it is checked

Display: on the web screen against Odoo's list. Writes: scenarios below; in Odoo, the history
of a renamed or multi-edited to-do shows the same lines.

## Scenario

`tests/scenarios/board.yaml`, scenario `list-edits`: "Mitchell adds a line under Today" (no
parsing, `date_assign` set), "Mitchell renames it", "Mitchell sets a deadline", "Mitchell
multi-edits two to-dos to High priority"; what-ifs `empty-rename`, `multi-edit-refused` (one
ticked to-do is not his: refused, and nothing changed on the other), `multi-edit-empty-title`.
