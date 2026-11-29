# Reorder columns by dragging

## What the user sees (Odoo)
Drag a column by its header and drop it between two others; the columns move as you go.
Folded columns can be dragged too. No message; nothing else changes.

## What the original's code does
- `kanban_renderer.js`: groups are draggable (`groups_draggable` defaults to true) when grouped
  by a many2one; drop → `dynamic_group_list.js:resequence(movedGroupId, targetGroupId)`.
- `utils.js:resequence`: puts the moved group after the target (or first); if the sequences
  are strictly increasing, renumbers only the range between the old and the new position,
  from that range's lowest sequence; otherwise renumbers every column from `min || 0`.
  `models.py:web_resequence` writes `sequence` one row at a time (each gets
  `write_uid`/`write_date`).

## What the database shows
Dragged "Analyst7: Waiting on others" (41, sequence 7) before Later (5): 41 → 4, Later 5,
Done 6, Cancelled 7. In that run all eight rows got a new `write_date` (the board's own copy
of the sequences was stale after the add, so it renumbered everything). No to-do, no
`project_task_user_rel` row, no message.

## Anti-patterns
- None worth leaving behind beyond the stale-copy rewrite above; ours renumbers from the
  database, so only the moved range is written.

## What Vantage already does
- The writes under my row rule, audit stamps by `normalise`, live updates by NOTIFY.
- `lib/board.rhai:resequence(before, moved, after_id)` already implements Odoo's resequence
  for cards (`nid`, `sequence`); it fits columns unchanged.

## Our design
- Action `move_column` (row action on `personal_stage`, `atomic: true`; param
  `after_id: int` optional: none = first). Reads my active columns in `sequence, id` order;
  `after_id` must be one of them, else `fail("That column is not one of yours")`; maps them
  to `#{ nid: id, sequence }`, calls `b::resequence`, patches each returned `sequence`.
  Returns the new sequences.
- Board (web): drag a header (desktop) with a drop marker between columns; folded strips
  draggable too. Keyboard (ours, from the keyboard-first decision): in the column menu, "Move
  left" / "Move right" (same action).
- The form's stage bar and the list's groups follow `sequence`, so they update by themselves.

## How it is checked
Scenarios: columns.yaml `move-column`, `move-not-my-column`, `move-with-equal-sequences`.
