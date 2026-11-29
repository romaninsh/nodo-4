# Delete a column

## What the user sees (Odoo)
Column "…" → **Delete** (red). In To-do the column disappears **at once**: no confirmation,
no wizard, no message. Its cards appear in the column before it (This Month, when
"Analyst7: Waiting on others" sat between This Month and Later). Deleting the only column
left gives the error "Each user should have at least one personal stage. Create a new stage
to which the tasks can be transferred after the selected ones are deleted."

## What the original's code does
- `project_task_group_config_menu.js:deleteGroup` overrides the generic one and calls
  `props.deleteGroup` directly, skipping `group_config_menu.js`'s "Are you sure you want to
  delete this column?" dialog.
- `project_task_kanban_model.js:_unlinkGroups`: the delete wizard
  (`project.task.type.delete.wizard`: archive the tasks or delete) only when grouped by
  `stage_id` (Project stages). For personal stages: plain `unlink`.
- `project_task_type.py:_unlink_if_remaining_personal_stages` (ondelete): for each owner who
  is active and internal, the remaining active columns; none → the UserError above.
  `_prepare_personal_stages_deletion`: every `project.task.stage.personal` row
  (= `project_task_user_rel`) on the deleted column gets `stage_id` = the remaining column
  with the highest sequence **below** the deleted one's, else the lowest remaining one.
  All rows on the column move: open, done, **archived** to-dos and **Project tasks** alike.
  The tasks themselves are not written.
- `project_task_user_rel.stage_id` is `ON DELETE RESTRICT`: the stage can't go while a row
  points at it.
- Only my rows can point at my column (checked: 0 rows where the stage's owner differs from
  the row's user), so co-assignees' cards never move.
- Access: `task_type_own_write_rule` (my own stages only).

## What the database shows
Column 41 with to-do 220 "Analyst7: card in a column to delete" (rel 221), deleted at
02:43:20: stage 41 gone; rel 221 `stage_id 41 → 8` (This Month, sequence 3 < 4),
`write_uid 2`, `write_date` now; `project_task` 220 `write_date` unchanged (02:43:09); no
`mail_message` beyond its "Task Created"; other stages unchanged.

## Anti-patterns
- **A destructive action without a word**: a mis-click on Delete removes the column and
  silently pours its cards into another one. Ours asks first, saying where they go (Q-C1).
- **The other app's records move unseen**: the cards of Project tasks in that column move too,
  and To-do never showed them. Kept, as Odoo does (Q-C2: otherwise almost no default column
  could be deleted), limited to my own placement rows.

## What Vantage already does
- The delete under my row rule; add `before_delete` to the `personal_stage` branch of
  `datasource/odoo.yaml` (`if row.user_id != me { throw "You can only delete your own
  columns" }`).
- `atomic: true` keeps the moves and the delete together.

## Our design
- Action `delete_column` (row action on `personal_stage`, `atomic: true`, no params):
  1. my other active columns; none → `fail("You need at least one column. Add another one
     first, for its to-dos to move to.")`;
  2. the target: the highest `sequence` below this one's (ties by id), else the lowest;
  3. every `todo_user` row with `stage_id` = this column and `user_id` = me: patch
     `stage_id` to the target (normalise stamps write_uid/date). Archived to-dos included.
     **Rows of my Project tasks move too** (Q-C2 answered A, agents/README.md decisions):
     the one exception to "never write project tasks". Only my own row, only `stage_id`
     (plus the stamps); never the `project_task` row, never another person's row. In
     `table/todo_user.yaml`'s `validate` hook: allow a project task's row when the running
     action is `delete_column`, `record.user_id == session.uid`, and the only change is
     `stage_id` (compare with the stored row); everything else keeps throwing "Only to-dos can
     be changed here, not project tasks". The `before_delete` guard is unchanged;
  4. delete the column. No to-do or task row written, no message.
  Returns `#{ moved: n, to: target_id }`.
- Confirmation (Q-C1 answered: ask first): "Delete column "This Week"? Its 3 to-dos move to
  "Today"." Delete / Cancel. N = my active, open to-dos in it as the board counts them (0:
  "It has no to-dos."); archived to-dos and Project tasks move without being counted.
  mockups/columns.html section 4.
- The last column: Delete stays in the menu but opens "You can't delete your only column" with
  the reason and an "Add a column" button (mockups/columns.html section 5); the action refuses
  too.
- Q-C4 answered: no move-or-archive choice and no archiving a column, as in Odoo.

## How it is checked
- Scenarios: columns.yaml `delete-column`, `delete-first-column`, `delete-last-column`,
  `delete-moves-my-project-task-rows` (my row 120 moves; task 200 and Marc's row 121
  untouched), `column-actions-leave-project-tasks-alone`.
- tests/scenarios/project_tasks.yaml stays as it is: every other action still refuses or
  skips project-task rows.
- Access: add "Marc can't delete Mitchell's Inbox" to tests/access/personal_stage.yaml.
