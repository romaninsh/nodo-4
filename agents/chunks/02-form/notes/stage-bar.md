# The personal stage bar on the form

Studied 2026-11-28 on to-do 176: clicked "Today" with other pending edits, saved; removed
myself (the bar lost its highlight), re-added myself (Inbox again).

## What Vantage already does

- My stages: the `stages` entity (`personal_stage` under the datasource `user_id` rule), already
  loaded by the board; nothing new.
- The write: part of `save_todo` (`atomic: true`).

## What the user sees

- Top right of the sheet, a step bar of MY columns: unfolded ones as steps in `sequence, id`
  order (Inbox, Today, This Week, This Month, Later), the current one highlighted; folded ones
  (Done, Cancelled) behind "..." (More...), a dropdown. When the current column is folded it
  shows as a step too. A new to-do shows none highlighted (it lands in my first column).
- When I am not an assignee (removed myself, following only) nothing is highlighted.
- Clicking a step only marks the form dirty; it is written with the next save (seen: the DB
  unchanged until Save).

## What the original's code does

- `project_task_view_todo_form`: `<field name="personal_stage_type_id" widget="statusbar"
  domain="[('user_id','=',uid)]" options="{'clickable': '1', 'fold_field': 'fold'}"/>`.
- `project_task.py:personal_stage_type_id` is `related='personal_stage_id.stage_id'`, not
  stored, not tracked: the save writes MY `project_task_user_rel.stage_id` (`write_*`) and the
  to-do row (`write_*`). No `date_last_stage_update`, no `date_end`, no state change (Q6: the
  Done column doesn't mark done), **no resequence** (unlike a board drop), no message.

## What the database shows

Save at 10:27:33 (with priority and done): rel 150 `stage_id 5 → 6`, `write_uid 2`,
`write_date` = the save; `project_task.write_date` the same; the message 5114 has Priority and
State lines only.

## Anti-patterns

- None. (Done column vs done state stays independent, Q6.)

## Our design

- `save_todo` param `stage_id`: must be one of my active stages (`fail("That column is not one
  of yours")`), I must be an assignee; patch my `todo_user.stage_id`; the to-do row is written
  (audit columns) with the rest of the save. No sequence change: the card keeps its sequence and
  shows at its sorted place in the new column (Q5).
- Web `StageBar`: steps from `stages` (unfolded) + a "..." menu (folded), my `my_assignments`
  row's `stage_id` highlighted; on a phone a select ("Column: Today ▾").

## How the rest is checked

- The bar's look and the "..." menu: on the web screen.
- In Odoo: after a stage change in nodo-4, the Odoo board shows the card in that column.

## Scenario

`tests/scenarios/form.yaml`, scenario `stage-bar`: "Mitchell moves the to-do to Today from the
form" (rel stage 6, no sequence change, no message); what-ifs `not-my-stage`,
`folded-stage` (Done: column changes, state doesn't).
