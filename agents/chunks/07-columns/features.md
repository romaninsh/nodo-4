# Chunk 07: my columns

Studied 2026-11-29 (analyst round 1) in Odoo 20 (`project/models/project_task_type.py`,
`project/models/project_task.py`, `project/static/src/views/project_task_kanban/`,
`web/static/src/views/kanban/kanban_header.js`, `web/static/src/views/view_components/group_config_menu.js`,
`web/static/src/model/relational_model/dynamic_group_list.js` and `utils.js:resequence`,
`project/views/project_task_type_views.xml:task_type_edit`, `project_todo/security/ir.access.csv`),
the demo database and the Odoo tab as Mitchell Admin (stage 41 added, edited, dragged and
deleted; to-do 220 created in it and deleted; all put back, see agents/README.md).
Q-C1..Q-C5 answered by the user on 2026-11-29 (questions.md) and applied here. Wireframe:
mockups/columns.html (computer and phone), to approve.

A column is a `project_task_type` row with `user_id` = me (`name` jsonb per language,
`sequence`, `fold`). A card's column is MY `project_task_user_rel.stage_id`. The same
columns also hold my **Project** tasks: Odoo's Project app ("My Tasks") groups by the same
personal stages. Mitchell has 41 project-task rows across his columns (all but Cancelled).

**Main findings**

- The "…" menu on a To-do column has **Fold, Edit, Delete**. No Archive. Edit opens a small
  form (Stage Name, Rotting in N days, Fold by Default) with Save / Discard.
- **Fold from the menu is only a view state**: nothing is written; a reload brings the column
  back open. Only "Fold by Default" in Edit writes `fold`.
- **Delete has no wizard and no confirmation in To-do.** `project.task.type.delete.wizard`
  (move or archive) is used only when grouped by the Project stage (`stage_id`). The column is
  deleted at once and its cards (archived ones and Project tasks too) go to the column before
  it, or the next one when it was the first. Deleting the last column is refused.
- Add (after the last column) writes the stage with `fold` NULL, then Odoo's browser renumbers
  every column 0..n. A drag renumbers the moved range from its lowest sequence.

**The user's answers (2026-11-29)**: delete asks first, naming the neighbour and the count
(Q-C1); delete also moves my own placement rows of my Project tasks, never the task or others'
rows (Q-C2, the one exception, agents/README.md decisions); rename in place on the header plus
a small Edit dialog with Name and Fold by default (Q-C3); no move-or-archive wizard, no
archiving (Q-C4); folded columns remembered in the browser (Q-C5).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Columns = my personal stages in `sequence, id` order, empty ones shown | board | project_task.py:_read_group_personal_stage_type_ids | project_task_type.user_id | built | (display) | chunk 01; api `stages`, useBoardData.ts |
| Default folded columns (Done, Cancelled) drawn as strips with "(n)", click to unfold | board | kanban_header.xml o_column_unfold | project_task_type.fold | built | (display) | chunk 01; Board.tsx ColumnView `folded` |
| Column header: name, "+" quick add, activity progress bar (click a colour to filter), count | board | kanban_header.js, progressbar activity_state | mail_activity | built | (display) | chunk 01/04; Board.tsx ColumnView |
| Column "⋯" menu: Fold, Edit…, Move left / Move right (ours), Delete…; always visible, keyboard reachable | column header | kanban_header.js:configMenuProps, group_config_menu.js | | built | (display) | notes/column-menu.md; mockups/columns.html §1 |
| Fold / unfold any column from the menu; remembered in this browser (ours, Q-C5); nothing written | column menu | group.js:toggle (config only) | none (checked: stage 5 unchanged) | built | (display) | notes/fold.md; today only default-folded columns fold again |
| Add a column: "+ Add column" after the last one, Enter adds and keeps the input open, Esc closes | board end | dynamic_group_list.js:_createGroup, name_create | project_task_type | built | columns.yaml#add-column, #add-empty, #add-trimmed, #add-column-french | notes/add-column.md; mockups §6 |
| New column's row: name `{"en_US": …}` (+ my language), `fold` NULL, rating defaults, last (max + 1, others not renumbered) | | project_task_type.py defaults, _default_user_id | project_task_type | built | columns.yaml#add-column | notes/add-column.md (stage 41) |
| Rename in place on the header (ours, Q-C3): double-click or Enter, Enter/✓ saves, Esc discards; empty refused; duplicate names allowed as in Odoo | column header | (Odoo: Edit dialog only) | project_task_type.name | built | columns.yaml#rename-in-place | notes/edit-column.md; mockups §2 |
| Edit dialog (Q-C3): Name, Fold by default, Save / Discard, unsaved-changes prompt; no "Rotting in" | ⋯ → Edit… | group_config_menu.js:editGroup, task_type_edit | project_task_type.name, fold | built | columns.yaml#edit-column, #edit-empty | notes/edit-column.md; mockups §3 |
| Rename writes my language's key of `name`, keeps the others | header, Edit dialog | translate=True | project_task_type.name | built | columns.yaml#edit-column-french | notes/edit-column.md; lib/tags.rhai:renamed pattern |
| Column names shown in each person's language, falling back to English | board, stage bar, list group | translate=True | project_task_type.name | built | (display) | notes/edit-column.md "Names in my language"; chunk 06 Q-T7; today `label` is `name.en_US` |
| "Fold by default" saved: column opens folded from then on; untick writes false | Edit dialog | fold field | project_task_type.fold | built | columns.yaml#edit-column | notes/edit-column.md |
| Reorder columns by dragging the header (drop marker); Move left / right from the menu; the moved range renumbered | board | kanban_renderer.js (groups_draggable), utils.js:resequence, web_resequence | project_task_type.sequence, write_uid/date | built | columns.yaml#move-column, #move-with-equal-sequences, #move-not-my-column | notes/reorder.md; mockups §7; Move left/right checked live, header drag by unit tests (dropAfter) only |
| Delete a column after a confirmation naming the neighbour and the to-do count (ours, Q-C1); cards to the previous column (or the next when first) | ⋯ → Delete… | ProjectTaskGroupConfigMenu.deleteGroup, project_task_type.py:_unlink_if_remaining_personal_stages, _prepare_personal_stages_deletion | project_task_type, project_task_user_rel.stage_id | built | columns.yaml#delete-column, #delete-first-column | notes/delete-column.md; mockups §4 |
| Delete moves archived to-dos and my own placement rows of my Project tasks too; no task row, no other person's row written (Q-C2) | | _prepare_personal_stages_deletion | project_task_user_rel | built | columns.yaml#delete-moves-my-project-task-rows, #column-actions-leave-project-tasks-alone | notes/delete-column.md; table/todo_user.yaml validate: a project task's row moves only as delete_column moves it (my row, only stage_id, out of my column archived in that transaction, into my active one); project_tasks.yaml#project-task-placement-only-by-delete-column |
| A co-assignee's card stays in their own column | | personal stages are per user | project_task_user_rel | built | columns.yaml#delete-column | only my rows point at my stage (checked: 0 rows otherwise) |
| The last column can't be deleted (notice with "Add a column") | | UserError "Each user should have at least one personal stage…" | | built | columns.yaml#delete-last-column | notes/delete-column.md; mockups §5 |
| Move-or-archive wizard (`project.task.type.delete.wizard`) | | project_task_kanban_model.js:_unlinkGroups (only `stage_id`) | | won't | | Q-C4: not in Odoo To-do, left out |
| Archive a column (and its to-dos) | | project_task_type.py:write (`active` False archives its tasks) | project_task_type.active | won't | | Q-C4: no To-do screen offers it, left out |
| Only my own columns: see, add, change, delete | | ir.access.csv task_type_own_write_rule | project_task_type.user_id | built | (access) | datasource/odoo.yaml personal_stage row rule; tests/access/personal_stage.yaml; before_delete: only my own columns and only through delete_column (Mitchell's direct delete refused). "Marc can't delete Mitchell's Inbox" can't be expressed in this Vantage's access tests (FEEDBACK.md), left out with a comment |
| Columns update live when changed elsewhere (Odoo or another tab) | board | | NOTIFY on project_task_type | built | (display) | tests/notify.sql; add/rename/move/delete from nodo-4 showed at once in the same board (live run 2026-11-29) |
| Phone: column strip with counts, one column at a time, swipe | board | (ours) | | built | (web tests) | chunk 01 keyboard-and-phone.md |
| Phone: "+ Column" pill, ⋯ menu (Edit, Move left/right, Delete; no Fold), rename in place, sheets for Edit and Delete | board | kanban_header.js `isVisible: !isSmall()` | | built | (display) | notes/phone.md; mockups §8 |
