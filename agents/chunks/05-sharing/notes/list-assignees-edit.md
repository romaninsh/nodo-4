# Assignees in the list: inline edit, multi-edit, display

Studied 2026-11-28 in Odoo's list (/odoo/to-do?view_type=list) on to-dos 211 "Analyst5:
multi-edit one" and 212 "Analyst5: multi-edit two" (both Mitchell, Inbox). Screens:
`shots/08-list-multi-select.png`, `shots/09-multi-edit-confirm.png`.

## What Vantage already does

- One run that writes many rows all or none: `atomic: true` (already on `multi_edit`).
- The per-row assignee rule: `lib/board.rhai:apply_users` (refusals, add/remove, tracking line)
  and the write block of `action/save_todo.yaml` (steps 4 and 7). Nothing new in the framework.
- Who may change a row: the body's "I am an assignee" check, as every multi-edit.
- Live updates: every touched to-do row is written (binding rule), so `todo`'s `project_task`
  channel carries it.

## What the user sees (Odoo)

- The Assignees column is optional and hidden by default (`project_task_view_todo_tree`:
  `user_ids optional="hidden" required="1" widget="many2many_avatar_user"`). Shown, a cell holds
  **avatar + name** for one assignee and **avatars only** for several (tooltip = name).
- Clicking the cell of a row edits it in place: chips with ×, a search box offering internal
  users, "Search more...". Leaving the row saves it (Odoo list rows save on leave; ours: see
  design).
- **Multi-edit**: tick rows, edit the Assignees cell of one ticked row (add Marc), click Save →
  a dialog "Confirmation / Are you sure you want to update 2 records? / Field: Assignees /
  **Add:** Marc Demo" (a **Remove:** line lists removed chips) / Update · Discard.
- After Update both rows show Mitchell + Marc avatars.

## What the original's code does

- `web/static/src/model/relational_model/dynamic_list.js:_multiSave`: for an x2many field it takes
  the edited record's **commands** (`LINK` for added, `UNLINK` for removed) and applies them to
  each ticked row's own list. So it is a **delta**: other assignees of each row are kept; a
  row that already has Marc is unchanged.
- `web/static/src/views/list/list_confirmation_dialog.xml`: the Add / Remove lines.
- Then one `write` over all ticked rows → `project_task.py:write` per row as for the form:
  `_populate_missing_personal_stages`, followers, `_task_message_auto_subscribe_notify`,
  tracking, `date_assign` rules.
- A row losing its last assignee fails the whole write (`required`), nothing saved.

## What the database shows

Before: 211 and 212 each `{2}` in `project_task_user_rel`, stage 5; follower 665 / 666 (me).
After one Update adding Marc:

| table | rows |
|---|---|
| project_task_user_rel | (211, 5, 12), (212, 5, 12): Marc in **his** Inbox 12 |
| project_task | 211 and 212 `write_uid 2`, **same** `write_date` 18:10:26.883434; `date_assign` untouched (NULL: quick-add rows) |
| mail_followers | 667 (212, partner 6), 668 (211, partner 6), subtype 1 |
| mail_message | 5245 (212) and 5246 (211): user_notification "You have been assigned to Analyst5: multi-edit two/one"; then 5247 (212), 5248 (211): tracking, subtype 2, body `<div>Mitchell Admin → <b>Mitchell Admin, Marc Demo</b> <i>(Assignees)</i>\n</div>` |
| mail_notification | 314, 315: Marc, `email` (his preference; ours writes `inbox`, chunk 01 Q1) |

Removal (not done in the UI; from the code): `UNLINK` per row → rel row deleted, follower kept,
tracking line `Mitchell Admin, Marc Demo → <b>Mitchell Admin</b>`, no notice.

## Anti-patterns

- **Silent self-removal** from many to-dos at once: they all vanish from my board. Ours names it
  in the confirmation (below), as the form does (chunk 02 Q-F2).
- **Inline list edits that save on leaving the row**: the binding rule says forms save
  explicitly; the list's one-click edits stay immediate (chunk 01). An assignee cell is a small
  form: it saves on its own Save (✓) or Enter, Esc discards. Never on blur.

## Our design

- **`multi_edit`** (`action/multi_edit.yaml`) accepts `field: "user_ids"` with two new optional
  array params `add_user_ids` and `remove_user_ids` (at least one non-empty, else
  `fail("Pick someone to add or remove")`). For each ticked row, after the existing
  "one of yours" check:
  - `old` = its `todo_user` user ids; `new` = old minus `remove_user_ids`, then
    `add_user_ids` not already in it (in the order given);
  - `b::apply_users(old, new, people)` (people loaded once for all ids); a refusal fails the run
    with `"<title>" can't be changed: <reason>` (the existing wording), nothing written;
  - check every row first, then write (the existing two-phase shape).
  - Write per row exactly what `save_todo` writes for assignees: delete removed `todo_user`
    rows; for each added user: first column (`b::first_stage`, else `m::default_stages`, created
    **once per user per run**, not per row), `todo_user` insert, follow (skip when following);
    notice `m::assigned` + `message_partner` + `m::inbox_notification` for each added user ≠ me;
    then one `m::tracking` with the Assignees line; `todo` patch `write_uid` (binding rule; the
    run's `now()` is one stamp for all rows). A row with no change gets only its audit columns
    (as the other multi-edit fields).
  - Recommended refactor (implementer's call): move save_todo's step 4 + notices into one
    shared place so the form, the list cell and the multi-edit can't drift. Rhai lib functions
    here are pure by convention, so a lib helper returns the rows to write and the bodies write
    them.
- **Inline cell edit (one row)**: the list cell opens the same `AssigneePicker` as the form
  (chips, search over `people` colleagues, no Invite) in a popover with ✓ Save / Esc; Save calls
  `save_todo { user_ids }` on that row (no new action). Removing myself shows the form's inline
  confirmation. With rows ticked and the edited row among them, Save goes to `multi_edit`
  instead, after Odoo's confirmation.
- **Confirmation (web)**: Odoo's words: "Are you sure you want to update N records?",
  "Field: Assignees", "Add: <chips>", "Remove: <chips>", Update / Discard. When `remove`
  contains me, one extra line: "You'll be removed from these to-dos; they leave your board."
- **Display**: the cell shows initials avatars (photos wait on files, binding rule) and, for a
  single assignee, the **name** beside the avatar, as Odoo. Tooltip = name.
- API: `multi_edit` is already a `todos` action; its two new params need the schema refresh only.

## How the rest is checked

- The picker and confirmation texts: on the web screen.
- In Odoo after a multi-edit in nodo-4: both rows show the new avatars, each history line reads
  as Odoo's, Marc's board (second window as Marc) shows both in his Inbox.

## Scenario

`tests/scenarios/sharing.yaml`, scenario `multi-edit-assignees` (add Marc to 195 and 196, then
remove him) with what-ifs `multi-edit-already-there`, `multi-edit-remove-myself`,
`multi-edit-last-assignee`, `multi-edit-light-user`, `multi-edit-not-mine`,
`multi-edit-new-person` (Sam's seven columns created once). The inline cell is `save_todo`,
already covered by form.yaml.
