# P07 groundwork: tables, rules, verdicts, shared helpers (and P06's "later (P07)")

## What Vantage already does
- Tables over Odoo's own Postgres tables, row rules (`invariants:` in `datasource/odoo.yaml`,
  table rules with `exceptions:`), `expr:` verdict columns: nothing new to invent.
- `atomic: true` for every action that writes more than one row (add = stage + link row;
  move = n sequences; archive = stage + tasks). Nothing to build.
- Live updates: `tests/notify.sql` already has triggers on `project_task_type` and
  `project_task_type_rel` (P01); `project_column` listens to both. Nothing to build.
- Explicit save (binding rule): the Edit dialog is To-do's `EditColumnDialog` grown, Save /
  Discard and the unsaved-changes prompt are already there.
- The shared `Board` already takes `columnTitle`, `columnMenu`, `headerDrag`, `boardEnd`,
  `pillsEnd`, `beforeBoard` from its source (`components/board/types.ts`): the project board
  fills them with To-do's `ColumnTitle`, `ColumnMenu`, `AddColumn` and the dialogs, as
  `TodoBoard` does. No new board code.

## Tables

### `task_stage` (project_task_type, no owner) becomes writable
- `datasource/odoo.yaml`, the `task_stage` branch: replace the three "can't be changed here yet"
  throws with: insert/update/delete only by the column actions (body-checked: each body checks
  `session.is_project_manager` and that the stage is a project stage), i.e.
  `before_insert`/`before_update`/`before_delete` throw "Columns are changed from a project's
  board" and the new actions go into `lib/access/body_checked_actions.yaml` (Decisions, "Rule
  exceptions": one shared list for root rules).
- `deny: { actions: [delete, delete_all] }` stays (delete_stage is a body-checked action).
- Add `show_rating_active` (`expr`): `EXISTS (SELECT 1 FROM project_task_type_rel r JOIN
  project_project p ON p.id = r.project_id WHERE r.type_id = project_task_type.id AND
  p.allow_billable)` (sale_project's rule for showing the rating fields).
- Add `project_count` (`expr`, number of linked projects) and `task_count_all` (`expr`, every
  task with this stage, archived and other projects' included: the wizard's `tasks_count`).

### `project_column` (project_task_type_rel) gains what the menu and dialogs need
New `expr` columns (same style as the existing ones):
- `mail_template_id`, `rating_template_id`, `rating_active`, `rating_status`,
  `auto_validation_state`, `active` (stage's), `show_rating_active` (as above).
- `other_projects`: the number of OTHER projects linked to the stage; `other_project_names`
  (`string_agg` of up to 3 names readable by me, for "Also used by …"; a name I can't read is
  counted, not named: "and 2 other projects").
- `task_count`: tasks of THIS project in the stage, active only (the board's count);
  `archived_task_count`: archived ones of this project; `other_task_count`: active tasks of
  other projects in the stage (the archive dialog's warning; Q-P7-2).
- Exceptions (Decisions, "Child-table exceptions": only the actions that write it):
  `add_stage` (inserts the link row), `delete_stage` / `archive_stage` (when Q-P7-2 is B: remove
  the link row of this project). `deny` for `update` stays.
- The API entity `project_columns` gets the new columns and row actions
  `save_stage, move_stage, delete_stage, archive_stage`; `add_stage` and `unarchive_stage` are
  top-level (`api/nodo.yaml` actions list).

### `task` (archive)
`archive_stage` patches `active: false` on tasks it may not be able to "change" as a task
follower would: it is a manager action, and Odoo's write runs over every task of the stage.
`task` is a root table: `archive_stage` / `unarchive_stage` go into the shared
`body_checked_actions.yaml`; the body checks the manager flag and touches only tasks whose
`stage_id` is the stage (and, under Q-P7-2 B, whose `project_id` is this project).

## Shared helpers (reuse rule)
- **One stage-defaults helper.** The defaults of a new stage are written today in three places:
  `action/add_column.yaml` (personal), `lib/odoo_mail.rhai:default_stages` (my seven columns)
  and `lib/project/create.rhai` (a project's four). Move them into one
  `lib/board/stage.rhai:new_stage(label, lang, user_id, sequence, fold)` returning the insert
  map (name per language via `tags::new_tag`, `rating_status` "stage", `rating_status_period`
  "monthly", `rotting_threshold_days` 0, `auto_validation_state` false,
  `rating_request_deadline` now + 30 days in seconds, `active` true). `add_stage` is its fourth
  user.
- **Neighbour / resequence**: `lib/board.rhai:resequence` already serves cards and my columns;
  `move_stage` uses it unchanged. Rename: `tags::renamed` (as `save_column`).
- **Web**: `ColumnTitle`, `ColumnMenu` (add an `items` switch so project users get Fold only),
  `AddColumn`, `EditColumnDialog` (add an optional "stage settings" section rendered only for a
  project stage), `DeleteColumnDialog` (add the "archive" variant). No second copy of any of
  them; `ColumnsGallery` gains the project states (shared column, ratings shown/hidden, archive
  with other projects' tasks, refusal for a project user).

## Verdicts (P06 architecture review #7, #10, #15)
- **`me` verdicts** (#10, "one small `me` verdict for page-level rights"): a session-scoped
  expression column on the signed-in `person` row (or a one-row `me` query table):
  `can_create_project` (P06's, now read by `ProjectsPage.tsx:49` and `ConvertDialog.tsx:51`
  instead of `people…is_project_manager`) and P07's **`can_manage_columns`** (project manager).
  Both read `session.is_project_manager` (#15: the screen and the gate agree; the column actions'
  gate reads the same session flag, not `people.get(uid)`).
- **Task can_* columns** (#10): the task entity gets `can_post`, `can_manage_followers`,
  `can_files`, `can_assign_others`, `can_plan_activities`, `can_edit`, `can_archive`,
  `can_delete` + `delete_blocker`, from `lib/task_access.rhai`'s rules as SQL (the project
  ones' shape). `projectPerms` becomes `verdictPerms(v: RecordVerdicts)`; `Chatter` takes
  `verdicts: RecordVerdicts` for any record; `chatterPerms(role)` stays for to-dos only. Fixes
  "a task reader sees Edit/Cancel on others' activities" (P05 #7).
- These are not columns features; the coordinator may move them to their own small PR before
  P07's (they touch the task page and Chatter, not the board). Access cases for them:
  `tests/access/task.yaml` (Marc's verdicts on a task he follows vs one he is assigned).

## Other P06 "later (P07)" items
- #13 form-value helpers: `lib/formValues.ts` (`sameIds`, `idArg`, `newTagsArg`) used by
  `todoForm.ts`, `projectForm.ts`, `taskForm.ts`; P07's Edit dialog uses `idArg` for the
  template pickers. `useKey("n", fn)` for the "outside a field" key test.
- #14 `lc::delete` leaves `project_task_type_rel` to the database cascade: since P07 writes
  link rows by hand, make `delete_project` delete its link rows by hand too (scenario-visible),
  and say so in the comment. The stages themselves stay behind, as Odoo leaves them (stage 43,
  44-47).
- P05 #11 (subtype rules twice): unrelated to columns; leave it for the review before CRM.

## How it is checked
- Access (`tests/access/project_columns.yaml`, new): Marc (project user) reads Office Design's
  columns and `task_stage` rows; a direct insert/update/delete of `task_stage` or
  `project_column` is refused for Mitchell and Marc; Marc's `add_stage` / `save_stage` refused
  (also in the scenarios); Marc reads no column of R&D (team-members-only project, P01 rule).
- `can_manage_columns`: true for Mitchell, false for Marc (`run_data_script` as each session).
