# Chunk 07: my columns

Studied 2026-11-29 (analyst round 1) in Odoo 20 (`project/models/project_task_type.py`,
`project/models/project_task.py`, `project/static/src/views/project_task_kanban/`,
`web/static/src/views/kanban/kanban_header.js`, `web/static/src/views/view_components/group_config_menu.js`,
`web/static/src/model/relational_model/dynamic_group_list.js` and `utils.js:resequence`,
`project/views/project_task_type_views.xml:task_type_edit`, `project_todo/security/ir.access.csv`),
the demo database and the Odoo tab as Mitchell Admin (stage 41 added, edited, dragged and
deleted; to-do 220 created in it and deleted; all put back, see agents/README.md).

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
  (move or archive) is used only when grouped by the Project stage (`stage_id`);
  `ProjectTaskGroupConfigMenu.deleteGroup` skips the confirmation. The column is deleted at
  once and its cards (archived ones and Project tasks too) go to the column before it
  (`_unlink_if_remaining_personal_stages`), or the next one when it was the first. Deleting the
  last column is refused. chunks.md's "move-or-archive wizard" isn't Odoo To-do's behaviour (Q-C4).
- Add (after the last column) writes the stage with `fold` NULL, then Odoo's browser renumbers
  every column 0..n. A drag renumbers the moved range from its lowest sequence.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Columns = my personal stages in `sequence, id` order, empty ones shown | board | project_task.py:_read_group_personal_stage_type_ids | project_task_type.user_id | built | (display) | chunk 01; api `stages`, useBoardData.ts |
| Default folded columns (Done, Cancelled) drawn as strips with "(n)", click to unfold | board | kanban_header.xml o_column_unfold | project_task_type.fold | built | (display) | chunk 01; Board.tsx ColumnView `folded` |
| Column header: name, "+" quick add, activity progress bar (click a colour to filter), count | board | kanban_header.js, progressbar activity_state | mail_activity | built | (display) | chunk 01/04; Board.tsx ColumnView |
| Column "…" menu: Fold, Edit, Delete (no Archive) | column header, on hover | kanban_header.js:configMenuProps, group_config_menu.js | | not yet | (display) | notes/column-menu.md |
| Fold / unfold any column from the menu: view state only, back to the saved `fold` on reload | column menu | group.js:toggle (config only) | none (checked: stage 5 unchanged) | partly | (display) | notes/fold.md; ours folds again only columns folded by default (the "fold" link); Q-C5 |
| Add a column: "Add column" (») after the last one, input "Personal Stage...", Enter adds and keeps the input open, Esc closes | board end | dynamic_group_list.js:_createGroup, name_create | project_task_type (+ all sequences) | not yet | columns.yaml#add-column, #add-empty, #add-trimmed, #add-column-french | notes/add-column.md |
| New column's row: name `{"en_US": …}` (+ my language), `fold` NULL, rating defaults, last | | project_task_type.py defaults, _default_user_id | project_task_type | not yet | columns.yaml#add-column | notes/add-column.md (stage 41) |
| Edit a column: dialog "Edit: <name>": Stage Name, Rotting in N days, Fold by Default; Save / Discard | column menu → Edit | group_config_menu.js:editGroup, task_type_edit | project_task_type.name, fold, rotting_threshold_days | not yet | columns.yaml#edit-column, #edit-empty | notes/edit-column.md; NEW SCREEN, needs a wireframe; Q-C3 |
| Rename writes my language's key of `name`, keeps the others | Edit dialog | translate=True | project_task_type.name | not yet | columns.yaml#edit-column-french | notes/edit-column.md; lib/tags.rhai:renamed pattern |
| Column names shown in each person's language, falling back to English | board, stage bar, list group | translate=True | project_task_type.name | not yet | (display) | notes/edit-column.md "Names in my language"; chunk 06 Q-T7 decision; today `label` is `name.en_US` |
| "Fold by Default" saved: column opens folded for me from then on | Edit dialog | fold field | project_task_type.fold | not yet | columns.yaml#edit-column | notes/edit-column.md; unticking writes false |
| Reorder columns by dragging the header; the moved range renumbered | board | kanban_renderer.js (groups_draggable), utils.js:resequence, web_resequence | project_task_type.sequence, write_uid/date | not yet | columns.yaml#move-column, #move-with-equal-sequences, #move-not-my-column | notes/reorder.md |
| Delete a column: at once, no confirmation; cards to the previous column (or the next when first) | column menu → Delete | ProjectTaskGroupConfigMenu.deleteGroup, project_task_type.py:_unlink_if_remaining_personal_stages, _prepare_personal_stages_deletion | project_task_type, project_task_user_rel.stage_id | not yet | columns.yaml#delete-column, #delete-first-column | notes/delete-column.md; Q-C1 (confirm?), Q-C2 (Project tasks in it) |
| Delete moves archived to-dos and Project tasks in the column too; the tasks themselves aren't written | | _prepare_personal_stages_deletion | project_task_user_rel | not yet | columns.yaml#delete-column | notes/delete-column.md; Q-C2 (our "never write project tasks" rule) |
| A co-assignee's card stays in their own column | | personal stages are per user | project_task_user_rel | not yet | columns.yaml#delete-column | only my rows point at my stage (checked: 0 rows otherwise) |
| The last column can't be deleted | | UserError "Each user should have at least one personal stage…" | | not yet | columns.yaml#delete-last-column | notes/delete-column.md |
| Move-or-archive wizard (`project.task.type.delete.wizard`) | | project_task_kanban_model.js:_unlinkGroups (only `stage_id`) | | not yet | | not in To-do; Q-C4 |
| Archive a column (and its to-dos) | | project_task_type.py:write (`active` False archives its tasks) | project_task_type.active | not yet | | no To-do screen offers it (Edit hides `active`); Q-C4 |
| Only my own columns: see, add, change, delete | | ir.access.csv task_type_own_write_rule | project_task_type.user_id | built | (access) | datasource/odoo.yaml personal_stage row rule; tests/access/personal_stage.yaml; add a delete rule (notes/delete-column.md) |
| Columns update live when changed elsewhere (Odoo or another tab) | board | | NOTIFY on project_task_type | built | (display) | tests/notify.sql; recheck once the actions exist |
| Phone: column strip with counts, one column at a time, swipe | board | (ours) | | built | (web tests) | chunk 01 keyboard-and-phone.md |
| Phone: add, edit, delete, reorder columns (Odoo hides Fold on a phone) | board | kanban_header.js `isVisible: !isSmall()` | | not yet | (display) | notes/phone.md; Move left / Move right instead of drag (ours) |
