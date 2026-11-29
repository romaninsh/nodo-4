# Add a column

## What the user sees (Odoo)
/odoo/to-do, after the last column (folded Done and Cancelled included): a narrow "»" button
("Add column"; on a phone the title "Add Personal Stage"). A click opens an input with the
placeholder "Personal Stage...", a green tick and a red cross. Enter (or the tick) adds the
column at the end, open, and **keeps the input open** for another; Esc or the cross closes it.
An empty input adds nothing. Screenshot: shots/odoo-add-column.png.

## What the original's code does
- `project_task_kanban_renderer.js:canCreateGroup`: allowed when grouped by
  `personal_stage_type_id` (anyone), not only for project managers.
- `dynamic_group_list.js:_createGroup`: `name_create(name)` on `project.task.type`, then
  `_resequence` the new group after the last one.
- `project_task_type.py`: `user_id` defaults to me (`_default_user_id`, no `default_project_id`);
  `sequence` default 1; `active` True; `rating_status` "stage", `rating_status_period`
  "monthly"; `rotting_threshold_days` 0; `auto_validation_state` False;
  `rating_request_deadline` = now + 30 days (compute). `name` is `translate=True`.
- `utils.js:resequence`: the new group's sequence (1) breaks the increasing order, so **every**
  column is renumbered from `min(sequence) || 0`.

## What the database shows
Added "Analyst7: Waiting" as Mitchell (stage 41, 2026-11-29 02:41:28):
- new row: `name {"en_US": "Analyst7: Waiting"}`, `user_id 2`, `create_uid/write_uid 2`,
  `active t`, **`fold NULL`**, `rating_active NULL`, `auto_validation_state f`,
  `rotting_threshold_days 0`, `rating_status stage / monthly`, `rating_request_deadline`
  2026-12-29 02:41:28 (seconds), `sequence 1` then **7**;
- all seven old columns rewritten: sequences 1..7 became **0..6**, `write_uid 2`, same
  `write_date` (the resequence). No to-do, no message.

## Anti-patterns
- Renumbering every column to add one: seven rows rewritten for a change of order that doesn't
  happen. Ours gives the new column `max(sequence) + 1` and touches nothing else; Odoo shows
  the same order.

## What Vantage already does
- Inserting the row under my row rule: `personal_stage` with `invariants: user_id` (only my
  own columns); `normalise` hook stamps create/write uid and dates. Nothing to build.
- Live update of other tabs and Odoo: NOTIFY on `project_task_type`. Nothing to build.

## Our design
- Action `add_column` (`kind: script`, top level, on `personal_stage`; params `label: string`).
  Trims the label; empty → `fail("Give the column a name")`. Writes
  `lib/odoo_mail.rhai:default_stages`-style defaults: `name` = `{ en_US: label }` plus
  `session.lang`'s key when it isn't en_US (as `lib/tags.rhai:new_tag`), `user_id` me,
  `active true`, no `fold` (NULL), rating fields as the defaults, `sequence` = my highest
  active sequence + 1 (1 when I have none). Same insert-then-patch-`label` trick as
  `tags::create` so scenario tests see the English name. Returns `#{ id }`. Duplicate names
  are allowed (Odoo has no unique rule).
- Board (web): after the last column, a "+ Add column" tile (ours: words, not »); input with
  placeholder "Column name", Enter adds and keeps it open, Esc closes. The new column appears
  open and empty.
- API: `stages` gets `add_column` as a top-level action.

## How it is checked
- Scenarios: tests/scenarios/columns.yaml `add-column`, `add-empty`, `add-trimmed`,
  `add-column-french`.
- Access: tests/access/personal_stage.yaml already refuses a column for someone else.
- After building: add one in nodo-4 and open the board in Odoo (it shows last, open).
