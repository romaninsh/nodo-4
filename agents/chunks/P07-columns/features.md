# Chunk P07: columns on a project board (the project's stages)

Studied 2026-12-02 (analyst round 1) in Odoo 20: `project/models/project_task_type.py`,
`project/wizard/project_task_type_delete.py` + `_views.xml`,
`project/views/project_task_type_views.xml` (`task_type_edit`, `task_type_tree`,
`open_task_type_form`), `project/static/src/views/project_task_kanban/`
(`project_task_kanban_renderer.js:canCreateGroup`, `project_task_group_config_menu.js`,
`project_task_kanban_model.js:_unlinkGroups`, `project_task_kanban_examples.js`),
`sale_project/models/project_task_type.py:show_rating_active`, `project_sms` (SMS template),
`project/security/ir.access.csv` (task_type rows); the demo database; Odoo's UI as Mitchell in an
isolated tab on throwaway project 20 "AnalystP07: columns" (agents/README.md, Test records).
Screenshots in shots/ (git-ignored).

A project's column is a `project_task_type` row with no owner (`user_id` NULL), linked to projects
through `project_task_type_rel`. **Stages are shared**: in the demo New / In Progress / Done are
linked to 12 projects and Cancelled to 7, so a rename, a "Fold by default", a template, a reorder
or an archive done on one board changes every project that uses that stage.

**Main findings**

- Only **project managers** get the column tools (Odoo: add needs the manager group and a
  project's board; Edit / Delete need the manager group when grouped by stage). Everyone gets
  Fold (a view state, nothing written).
- Add: a "»" tile after the last column ("Add Stage" on a phone), input "Stage...", Enter adds
  and keeps it open. Odoo writes the stage linked to this project and then **renumbers every
  column of the board 0..n** (stage 53: six rows rewritten).
- Edit: dialog "Edit: <name>": Stage Name, Email Template, SMS Template, Rotting in N days,
  Ask for Ratings (+ Customer Ratings Status, Rating Email, Update Stage) **only when a billable
  project uses the stage**, Projects (the projects sharing it, editable), Fold by Default;
  Save / Discard. Nothing on the task side, no message.
- Reorder: drag a header; Odoo renumbers the board's stages from the lowest (six rows rewritten).
- Delete: an empty stage asks "Are you sure you want to delete these stages?" (Delete /
  Discard). A stage that holds **any** task (archived ones and other projects' included) can't
  be deleted: "You cannot delete stages containing tasks. You can either archive them or first
  delete all of their tasks." with **Archive Stages**: the stage `active` false and **every task
  in it archived, in every project** (a second confirmation lists the projects when the stage is
  shared). No message is written.
- Unarchive (only in Configuration › Task Stages, never on the board) asks "Would you like to
  unarchive all of the tasks contained in these stages as well?".
- An empty board (project made by Odoo's New Project dialog) offers "See examples": 12 ready-made
  column sets, "Use This For My Project" writes them (last one(s) folded).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Columns = the project's stages by `sequence, id`, folded ones as strips | board | _read_group_stage_ids | project_task_type, _rel | built (P01) | (display) | P01 project-board.md |
| Fold / unfold any column from the menu, remembered in this browser; nothing written (all project users) | column ⋯ | group.js:toggle | none | built | (display) | notes/column-menu.md; To-do's Q-C5 rule |
| Column ⋯ menu for managers: Fold, Edit…, Move left / right, Delete…; project users: Fold only | column header | project_task_group_config_menu.js | | built | (display) | notes/column-menu.md |
| "+ Add column" after the last column (managers), Enter adds and keeps the input open | board end | canCreateGroup, name_create (default_project_id) | project_task_type, project_task_type_rel | built | project_columns.yaml#add-column, #add-empty, #add-not-manager | notes/add-column.md |
| New stage's row: `{en_US}` (+ my language), no owner, linked to this project only, last (max + 1 of this board), Odoo's defaults | | project_task_type.py defaults | project_task_type | built | project_columns.yaml#add-column | notes/add-column.md (stage 53) |
| Rename in place on the header (managers; ours, To-do's Q-C3) | column header | (Odoo: Edit dialog) | project_task_type.name | built | project_columns.yaml#rename-shared-column | notes/edit-column.md |
| Edit dialog: Name, Email template, Fold by default (managers) | ⋯ → Edit… | task_type_edit | project_task_type | built | project_columns.yaml#edit-column | notes/edit-column.md; mockups/project-columns.html §2 |
| Edit dialog: Ask for ratings, Rating email, Update state from the reply; only when a billable project uses the stage | ⋯ → Edit… | sale_project show_rating_active | rating_active, rating_template_id, auto_validation_state, rating_request_deadline | built | project_columns.yaml#ratings-on, #ratings-need-template, #ratings-not-billable | notes/edit-column.md |
| A shared stage says where else it is used before a change (ours) | Edit dialog, Delete dialog | (Odoo: the Projects field) | project_task_type_rel | built | (display) | Q-P7-1; notes/edit-column.md |
| Reorder by dragging the header; Move left / right; only the moved range renumbered | board | utils.js:resequence | project_task_type.sequence | built | project_columns.yaml#move-column | notes/reorder.md |
| Delete an empty column after a confirmation | ⋯ → Delete… | unlink_wizard, action_unlink | project_task_type (+ rel by cascade) | built | project_columns.yaml#delete-empty-column, #delete-refused-with-tasks | notes/delete-and-archive.md |
| A column with tasks: archive it and its tasks after a confirmation (counts, other projects) | ⋯ → Delete… | wizard action_archive / action_confirm | project_task_type.active, project_task.active | built | project_columns.yaml#archive-column-with-tasks, #archive-shared-column | notes/delete-and-archive.md; Q-P7-2 |
| Undo right after archiving (column and exactly those tasks back) | toast | action_unarchive + unarchive wizard | | built | project_columns.yaml#undo-archive | notes/delete-and-archive.md; Q-P7-3 |
| Only project managers change columns; anyone reads them | | ir.access.csv task_type_manager_rule | | built | project_columns.yaml#add-not-manager, #edit-not-manager | (access) tests/access/project_columns.yaml |
| Columns update live (Odoo or another tab) | board | | NOTIFY project_task_type, _rel | built (P01) | (display) | tests/notify.sql has both |
| Phone: "+ Column" pill, ⋯ with Edit / Move / Delete, sheets | board | (ours) | | built | (display) | To-do's phone.md applies unchanged |
| "See examples": ready-made column sets on an empty board | empty board | project_task_kanban_examples.js | project_task_type ×n | won't (Q-P7-4) | | the user's Q-P7-4: left out; an empty board offers "+ Add the first column" |
| Projects field: link a stage to other projects / unlink it (share stages) | Edit dialog | project_ids many2many | project_task_type_rel | postponed (P17) | | Q-P7-1: the Edit dialog's "Also used by …" note is read-only; sharing in P17's stage list |
| Task Stages list in Configuration (all stages, archived filter, Unarchive) | Configuration | open_task_type_form | | postponed (P17) | | P17 (configuration); restore of archived columns lands there |
| SMS template on a stage | Edit dialog | project_sms | sms_template_id | won't (around the request) | | chunks.md "Around the request": SMS |
| Rotting in N days | Edit dialog | rotting_threshold_days | | won't (around the request) | | chunks.md "Around the request": Rotting |
| Periodic rating requests (Customer Ratings Status "On a periodic basis", frequency) | Edit dialog | _send_rating_all (cron) | rating_status, rating_status_period | won't (around the request) | | No scheduled jobs; a stage already periodic keeps its value, shown as a line |
| Company-wide rating subtypes shown/hidden when the first/last stage turns ratings on/off | | project_task_type.py:write | mail_message_subtype.hidden/default | won't (as Q-P6-2) | | notes/edit-column.md; flagged in questions.md "Decided by an earlier answer" |
| Groundwork from P06's review "later (P07)": task can_* verdicts, Chatter `verdicts`, `me` verdicts (`can_create_project`, `can_manage_columns`), form-value helpers, one stage-defaults helper | web + tables | | | partly | (access) | notes/groundwork.md. Built: `me` verdicts on `people` (ProjectsPage, ConvertDialog and the board read them), `lib/board/stage.rhai` (four writers), delete_project removes its link rows. Not yet (own small PR, as groundwork.md allows): task can_* verdicts + Chatter `verdicts`, `lib/formValues.ts` |
