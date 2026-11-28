# Move between columns, reorder in a column, priority stars

Studied 2026-11-28 on to-do 137 in admin's board: priority High then cleared, dragged
Today → This Week, reordered inside This Week, dragged onto the folded Done column; rows diffed
after each.

## What Vantage already does

- Row actions over the API (`move_card`, `set_priority` on `todos`): exist.
- Only my own assignee row and only my own columns: the datasource `user_id` rule on
  `todo_user` and `personal_stage`; nothing new.
- Several rows written together (a reorder, a priority and its message): `atomic: true`.
- Live updates to other open boards: NOTIFY (accepted, separate feature).

## What the user sees

- Drag a card onto another column (also onto a folded column's strip): it moves there. Only my
  column changes; co-assignees keep theirs.
- Drag a card up or down in its column: it stays where dropped **until the next reload**, then
  goes back to its place in the column's order if priority or deadline decide it.
- Stars (tooltips "Medium priority", "High priority", "Urgent"): click star n → priority n;
  click the lit highest star again → no priority. Hover lights the stars up to the pointer.
- No message in the chatter for moves; one for each priority change.

## Odoo's card order within a column

`project_todo/views/project_task_views.xml:project_task_view_todo_kanban`
`default_order="state, priority desc, date_deadline asc, sequence, id desc"`:

1. `state` as text: `01_in_progress` < `02_changes_requested` < `03_approved` <
   `04_waiting_normal` < `1_canceled` < `1_done` (closed last when shown);
2. `priority` high first ('3' … '0');
3. `date_deadline` earliest first, **no deadline last** (Postgres ASC puts NULLs last);
4. `sequence` low first;
5. `id` newest first.

Seen after a reload: This Week = 139 (priority 3), 73 (deadline 12/03), 137 (seq 11), 68
(seq 13). A card just quick added shows at the top of its column until the reload.

## What the original's code does

- Move: the kanban writes `personal_stage_type_id` (related to `personal_stage_id.stage_id`,
  `project_task.py:personal_stage_type_id`), which writes MY `project_task_user_rel.stage_id`.
  `project_task.py:write`: no `stage_id` in vals → no `date_end`, no `date_last_stage_update`,
  no state change. `personal_stage_type_id` is not tracked → no message.
- Reorder: `web/static/src/model/relational_model/utils.js:resequence` then
  `web/models/models.py:web_resequence`:
  - the list is the cards **loaded** in that column (the current filter, so closed cards are
    not included under "Open"), in display order, with the moved card put after the card it was
    dropped below (or first);
  - if their sequences are not strictly increasing in display order (true whenever two are
    equal, e.g. all 10, as in the demo), **every** card of the list is rewritten:
    `sequence = min(sequences) + position`;
  - else only the cards between the old and the new position are rewritten, from the smallest
    of their sequences upward;
  - each rewritten card gets a `write()` even when its number does not change.
  A drop on another column does the stage write and then the same resequence in the target
  column. A drop on a folded strip does no resequence.
- Priority: `web` priority widget (click lit star = '0'); `project_task.py:priority`
  `tracking=2`, selection labels '0' "Low priority", '1' "Medium priority", '2' "High
  priority", '3' "Urgent". Priority is not in `_track_log_get_default_subtype`'s state map, so
  the tracking goes through `mail_thread.py:_message_log` with subtype `mail.mt_note` (2).

## What the database shows

- Drag Today → This Week (08:20:38): `project_task_user_rel` (task 137, user 2): `stage_id 7`,
  `write_uid 2`, `write_date` now. `project_task` 137: `write_uid 2`, `write_date` now; `state`,
  `date_last_stage_update`, `date_end` unchanged. Then the resequence: 139 → 10, 73 → 11,
  68 → 12, 137 → 13, each with `write_uid 2`, `write_date` now (139 kept 10 but was written).
- Drag 137 above 73 (08:21:06, sequences now increasing): range rewritten 137 → 11, 73 → 12,
  68 → 13; 139 untouched. After a reload 73 is above 137 again (its deadline wins).
- Drag 137 onto the folded "Done" strip (08:21:22): `stage_id 10`, task and rel `write_date`
  now; **`state` stays `01_in_progress`**, `date_end` NULL. No resequence.
- No `mail_message` for any move or reorder.
- Priority star High (08:20:05): `priority '2'`, `write_*`; `mail_message` 5024:

  | column | value |
  |---|---|
  | message_type | 'tracking' |
  | subtype_id | 2 (Notes) |
  | is_internal | true |
  | body | `<div>Low priority → <b>High priority</b> <i>(Priority)</i>\n</div>` |
  | parent_id | NULL |
  | record_company_id | NULL |
  | email_add_signature | **false** |
  | message_id | `<…-openerp-message-notify@host>` |
  | author_id, email_from, reply_to | 3, `"Mitchell Admin" <admin@example.com>` |
  | subject, email_layout_xmlid | NULL |
  | date | now, seconds |

  Clicking High again: `priority '0'`, message 5025 `<div>High priority → <b>Low priority</b>
  <i>(Priority)</i>\n</div>`. No notifications.

## Anti-patterns

- **A hand order that silently undoes itself.** The card stays where dropped, then jumps back
  after a reload when priority or deadline rank it elsewhere, and every drop rewrites the whole
  column's `sequence`. Q5, answered 2026-11-28: Odoo's order wins (`state, priority desc,
  deadline asc nulls last, sequence, id desc`); after a drop the card shows at its sorted place
  at once (no position that lies until reload); the reorder still writes sequences exactly as
  Odoo's resequence does.
- **Done column ≠ done state** (dragging to "Done" does not tick the check, ticking does not
  move the card). Q6, answered 2026-11-28: independent, as in Odoo.

## Our design

`move_card` (existing row action on `todo`; `atomic: true`: my stage and the column's new
sequences must agree). Params: `stage_id` (int), `after_id` (int, optional: the card it was
dropped below; absent = top), `include_closed` (bool, optional, default false: the board's
"Closed" filter, so the list is the cards the board shows).

1. The stage must be one of mine (`personal_stage.get(stage_id)` under the row rule), else
   `fail("That column is not one of yours")`; my `todo_user` row must exist, else
   `fail("You are not on this to-do")`.
2. If the stage changes: patch my `todo_user.stage_id`; patch `todo` with nothing but its audit
   columns (`write_uid`, `write_date`), as Odoo does.
3. If the target column is not folded or `after_id` is given: build the column list (my active
   to-dos with my row in `stage_id`, open only unless `include_closed`, in Odoo's order above),
   put the card after `after_id` (or first), and apply Odoo's resequence rule above; each
   rewritten card is a `todo` patch of `sequence` (+ audit columns).
4. No message. Return `#{ stage_id, sequence }`.

`set_priority` (existing; `atomic: true`: the value and its tracking message): param
`priority` '1'..'3' (or '0'); `next = if row.priority == args.priority { "0" } else {
args.priority }`; nothing to do when `next == row.priority`; patch `todo.priority`; then
`lib/odoo_mail.rhai:log_tracking(task_id, me, "Priority", label(old), label(next))` → a `message`
row as in the table above (`_message_log` shape: subtype 2, internal, no parent, no company,
signature false, `message-notify` id). Refuse anything outside '0'..'3' with
`fail("Priority is 0 to 3")`.

Web: drop targets per card (between cards) and on folded strips; after a drop the card is placed
by the server's order. Stars as Odoo (yellow when lit, hover preview). Our phone layout keeps the
"Move to" menu for moving without dragging (our improvement, already in the prototype).

## How the rest is checked

- Order on screen after a drop and a reload: on the web screen (same order as Odoo for the same
  data).
- Others' columns untouched, and no move into someone else's column: `access_test_run` on
  `todo_user` and `personal_stage`.
- In Odoo: after a move and a priority change in nodo-4, the Odoo tab shows the card in the
  same column and order, and the chatter shows "Low priority → High priority (Priority)".

## Scenario

`tests/scenarios/board.yaml`, scenario `move-and-priority`: "Mitchell drags a card to This
Week", "Mitchell drags it above Empty Trash Bins", "Mitchell drops it on the folded Done
column", "Mitchell stars it High", "Mitchell clicks High again"; what-ifs `hand-order-wins`
(Q5: the column still sorts Empty Trash Bins first), `done-column-marks-done` (Q6: the state
stays open), `other-users-column`, `bad-priority`.
