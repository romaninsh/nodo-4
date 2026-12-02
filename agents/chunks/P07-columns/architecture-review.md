# P07 Columns on a project board: architecture review

Reviewed 2026-12-02 by the architect, on branch `project-07-columns`: `git diff HEAD` (35 files)
and the untracked files (6 stage actions, `lib/board/stage.rhai`, `lib/project/columns.rhai`,
`table/stage_undo.yaml`, `tests/access/project_columns.yaml`, `useColumnTools.tsx`,
`useProjectColumns.tsx`), checked against the whole app. Read beside
`agents/architecture-review.md`, the P01-P06 reviews, `agents/README.md` Decisions, this chunk's
notes and answered questions (Q-P7-1..4). No scenarios were run (the desktop test run is stuck;
the implementer's CLI run is in FEEDBACK.md).

What P07 did well, so nobody undoes it:
- **The column tools are one piece.** `useColumnTools.tsx` holds the title, menu, drag,
  Move left/right and "+ Add column" for both boards. `useMyColumns.tsx` dropped from ~250 to 111
  lines and `useProjectColumns.tsx` is a thin set of `ColumnOps`. `ColumnMenu`'s `manage` switch
  gives project users Fold only. No second copy of `ColumnTitle`, `AddColumn` or the dialogs.
- **One stage-defaults helper.** `lib/board/stage.rhai:new_stage` replaces the three copies
  (`add_column`, `m::default_stages`, `create.rhai`) and `add_stage` is its fourth user.
- **Resequence reused.** `move_stage` calls `lib/board.rhai:resequence` unchanged.
- **Gate on the session flag.** `pc::require` goes through `pj::author_of`, which reads the
  session's manager flag. So P06 #15 is closed and `person.can_manage_columns` agrees with the
  gate.
- **Undo comes from the server.** The Undo record is kept on the server, keyed by a token, and
  tied to one person, one project, one use and two minutes. Nothing comes back from the client
  (P05 #2's rule).
- **Exceptions follow the Decision.** `project_column`'s exceptions list only its writers
  (`add_stage`, `delete_stage`, `archive_stage`, `unarchive_stage`, `delete_project`), and
  `save_stage` and `move_stage` are left out.
- **P06 #14 done.** `delete_project` deletes its link rows by hand.
- **Lifted reads are not used as checks.** Every project id goes through `pj::readable`, and
  the column row's stage is checked to be a project stage (`user_id` NULL).

## Summary

| # | Finding | When |
|---|---|---|
| 1 | An archived column (unshared case: stage `active` false, link row kept) still counts as one of the project's stages on the server: `project.first_stage_id` puts new tasks in it, `task.stage_bar` shows it, and `st::project_stage`, recurrence and move-to-project accept it | **done** (2026-12-02) |
| 2 | `project_column` listens to `project_task`: every task write anywhere re-reads every open board's and task page's column list (6 correlated subqueries per row) | **done** |
| 3 | `activity_undo` and `stage_undo` are the same table and the same token issue/redeem code twice. CRM (lost or archived lead) would make a third copy | **done** |
| 4 | `pc::require` copies `pj::require_manage` line for line | **done** |
| 5 | `save_stage`'s billable check and `delete_stage` / `archive_stage`'s "used elsewhere" are worked out in Rhai over `project_column` reads. In save_stage the read is ruled (it can disagree with the dialog); in the other two it is correct only because the rule is lifted. `task_stage.show_rating_active`, `project_count` and `task_count_all` have no reader | **done** |
| 6 | `archive_stage` lists every task of a shared stage (all projects, with the task table's heavy `expr` columns) to count "others" | **done** |
| 7 | `as never` / `out.value as {…}` casts in `useProjectColumns.tsx` (P06 #7's rule) | **done** (FEEDBACK.md entry for the generator) |
| 8 | `EditColumnDialog` carries a typed project-stage section (`StageSection`: emails, ratings). CRM's stage (Is won, Requirements) would add a second one | later (before CRM) |
| 9 | Stage code is spread over `lib/board/stage.rhai`, `lib/project/columns.rhai` and `lib/task/stage.rhai`. Project-only helpers sit in `lib/columns.ts` | later (before CRM, with P06 #12) |
| 10 | The project read rule as SQL: a 7th copy in `project_column.other_project_names` | later (P05 #8); add to the "keep in step" lists now |
| 11 | "Find my people row" in 7 places on the web, and the manager SQL 17 times in `table/` | later |
| 12 | Small: `create.rhai` stamps the stage by hand although the new `task_stage` hook does it; the `label` patch after insert in 3 writers; `stage_undo` / `activity_undo` rows are never cleaned up | later (small) |

---

## Fix before the PR

### 1. An archived column still counts as one of the project's stages

When `archive_stage` archives an unshared column, it sets `project_task_type.active = false` and
keeps the link row, as Odoo does (`action/archive_stage.yaml:36-40`). The web was taught to skip it
(`active: true` filter in `ProjectBoard.tsx:78`, `TaskPage.tsx:27`, `TaskFields.tsx:88`). The
server and the SQL expressions were not:

- `table/project.yaml:50-61`: `first_stage_id`, `first_stage_name` and the first stage's mail
  template take the first linked stage with no `t.active` test. If the archived column was the
  first, `quick_add_task`, `create_task` and `move.rhai:131` put new tasks in an archived,
  invisible column, and the "first column's email" goes from it.
- `table/task.yaml:117`: `stage_bar` (the task page's stage bar) lists the archived stage.
- `lib/task/stage.rhai:162` `project_stage`: accepts a move into an archived stage (move_task,
  quick_add_task, create_task, save_task).
- `lib/task/recurrence.rhai:155` `first_stage(w.columns.where("project_id", …))`: the next
  occurrence can land in the archived stage.
- `lib/task/move.rhai:128` `keeps`: a task moved into a project keeps its stage when that stage
  is archived there.

Odoo reads these with `active_test` (`_get_default_stage_id`, `_read_group_stage_ids`, the
`stage_id` domain), so archived stages are never picked.

**Fix.** Add `AND t.active` / `AND st.active` to the four SQL expressions. In Rhai:
`project_stage` refuses `s.active == false` ("That stage isn't one of this project's"), and
`recurrence.rhai:155` and `move.rhai:128` add `.where("active", true)` to their
`project_column` reads. `project_column.active` already exists.
(Alternative, one place: a `with_condition` on `project_column` for active stages. But
`delete_project` must still delete the archived stage's link row, and P17's archived-columns list
needs to see it. So filter per reader.)
Add a scenario step to `archive-column-with-tasks`: archive the first column, then
`quick_add_task` / `create_task` without a stage lands in the next active column.

### 2. `project_column` listening to `project_task`

`table/project_column.yaml:129` added `project_task` to `listen:` so that the Delete… dialog's
counts follow task changes (FEEDBACK.md "A count column over another table goes stale"). Now
every task write anywhere re-reads `project_columns` for every subscriber: each open board, each
task page (`TaskPage.tsx:27`, `TaskFields.tsx:88`), for every person. That includes Odoo's own
writes and nodo's card drags, and each re-read runs `task_count`, `archived_task_count`,
`other_task_count`, `task_count_all`, `other_projects` and `other_project_names` per row. The
counts matter only while the Delete dialog is open, and the server checks again anyway
(`delete_stage:17`, `archive_stage:27-34`).

**Fix.** Move the four task counts into a small table over the same rel,
`table/project_column_counts.yaml` (`project_task_type_rel`, id as in `project_column`,
`listen: [project_task, project_task_type_rel]`, the same read rule through `project_row`). Add an
API entity `project_column_counts` (read-only, `filter: [project_id, type_id]`). Subscribe to it
only while the Delete dialog is open (in `useProjectColumns.tsx`, as `ProjectEditDialog` already
does with `task_emails`). `project_column` goes back to `listen: [project_task_type,
project_task_type_rel]`. Update the FEEDBACK entry's workaround line.

### 3. One undo store and one token helper

`table/activity_undo.yaml` (P05) and `table/stage_undo.yaml` (P07) are the same table, apart from
the names of the record fields. The issue code (`cancel_activity.yaml:34-35`,
`archive_stage.yaml:41-43`) and the redeem code (`restore_activity.yaml:25-33`,
`unarchive_stage.yaml:24-33`) are the same lines: an empty token, owner check, scope check,
"already back", two minutes, then mark it restored. CRM will need the same for an archived or lost
lead, and P17 perhaps for a restored column. A third copy would follow.

**Fix.** One `table/undo.yaml` in `sessions`: `token`, `kind` ("activity", "stage"),
`scope_model`, `scope_id`, `payload` json, `by`, `at`, `restored_at`. Add `lib/undo.rhai`:
- `issue(t, kind, scope_model, scope_id, payload, uid)`, which returns the token;
- `redeem(t, token, kind, scope_model, scope_id, uid, gone)`, which returns `#{ id, payload }`,
  or fails with the shared sentences;
- `done(t, id)`.

The four actions call it. Keep the per-kind checks (`rec::require` for activities, the
task/stage checks for stages) in the actions. Migrating the P05 table is a rename. Nothing reads
it outside the two actions (not in the API).

### 4. `pc::require` copies `pj::require_manage`

`lib/project/columns.rhai:13-21` and `lib/project.rhai:69-76` are the same six lines. Only the
refusal noun ("columns" vs "projects") and the archived-project check differ.

**Fix.** Let `require_manage` take the whole phrase (`what` = "add columns", "change projects").
`pc::require` then becomes
`let c = pj::require_manage(...); if c.p.active != true { fail(...) }; c.pid = ...`. The five P06
callers pass "change projects" etc. (one word more each).

### 5. Facts worked out twice, and dead columns

- `save_stage.yaml:56-61` loops over `table("project_column").where("type_id", sid)` and
  `project.get` to decide "a billable project uses the stage". `save_stage` is not in
  `project_column`'s exceptions (correctly, it doesn't write there), so this read is ruled. A
  manager in one company won't see another company's billable project that shares the stage. The
  dialog then offers the switch (`show_rating_active` is SQL over all projects), and the server
  refuses "Ratings need a billable project". The same fact also exists, with no reader, as
  `task_stage.show_rating_active` (`table/task_stage.yaml:40`).
- `delete_stage.yaml:17,20` and `archive_stage.yaml:27-34` work out "any task in it" and "other
  projects use it" in Rhai. This is correct only because both actions are on `project_column`'s
  and `task`'s exception lists. `pc::other_projects` says "all of them, readable or not", but it
  gets that only from the lift. Called from an action that isn't listed, it would undercount, and
  `delete_stage` would delete a stage another project uses (the link rows cascade). The same facts
  exist, with no reader, as `task_stage.project_count` / `task_count_all`
  (`table/task_stage.yaml:46-53`), and as `project_column.other_projects` / `task_count_all`
  (read by the web only).

**Fix.** Read each fact from one place, rule-free:
- `save_stage`: `if c.stage.show_rating_active != true { fail(...) }`.
- `delete_stage`: `c.stage.task_count_all` and `c.stage.project_count > 1`.
- `archive_stage` "used elsewhere": `c.stage.project_count > 1 ||` (other projects' active tasks
  from finding 6).

`task_stage` is read under the datasource rule (`user_id IS NULL`), which has no project
condition, so these counts see everything. The scenario fixture sets the three values on the
`task_stage` rows, as P06 did for `delete_blocker`. Then drop the Rhai loops, and drop `pc::other_projects`
unless something else needs it. If you prefer to keep the Rhai versions so that scenarios
compute them, keep `pc::other_projects` but say in its comment that its caller must be on
`project_column`'s exception list, and delete the three unused `task_stage` columns. Either way,
no column without a reader.

### 6. `archive_stage` reads every task of a shared stage

`archive_stage.yaml:27` `table("task").where("stage_id", c.sid).list()` loads every task (all
projects, archived too) of a stage that may be shared by 12 projects. It loads them with all of
`task.yaml`'s expression columns (`stage_bar`, the sub-task JSON at `:202`, counters), only to
split "mine" from "others".

**Fix.** "Mine" is
`table("task").where("stage_id", sid).where("project_id", pid).where("active", true).list()`.
"Others have an active task" is one count: `row.other_task_count > 0` (the row is the
`project_column` row; the fixture sets it), or a `.count()` with a `project_id <>` condition if
the query builder takes it.

### 7. Casts on the web

`useProjectColumns.tsx:58` `s.$run.archive_stage.start({} as never)`, and `:61` / `:80`
`out.value as { … }`. Use the generated row action (`s.archive_stage()`, as `delete_stage` does
at `:54`) and the typed run results from `vantage.gen.ts`. If the generator doesn't type script
return values, say so in FEEDBACK.md rather than casting. The same applies to the pre-existing
`ProjectBoard.tsx:163`.

---

## Done (implementer, 2026-12-02 ~18:05; CLI suite 23 files / 618 steps green, access 293 green, vitest 229, tsc and build clean)

1. **Done.** `AND t.active` / `AND st.active` in `project.yaml` `first_stage_id/_name/_template_id`
   and `task.yaml` `stage_bar`. In Rhai, one helper `lib/task/stage.rhai:first_project_stage`
   (Odoo's order: open before folded, sequence, id; active stages only, read from `task_stage`
   rows so the scenario store sees it) used by `quick_add_task`, `create_task` and
   `move.rhai:project_change`; `project_stage` refuses an archived stage; `recurrence.rhai`
   keeps only active stages; `move.rhai` doesn't keep an archived stage. (Filtering on
   `project_column.active` in Rhai would drop every row in scenarios, whose fixtures freeze
   `expr` columns, so the stage's own `active` is read.) Scenario
   `project_columns.yaml#archived-first-column`: archive the unshared first column, then quick
   add and create land in In Progress, a move into it is refused, a repeating task's next
   occurrence lands in In Progress.
2. **Done.** `table/project_column_counts.yaml` + API entity `project_column_counts` (read-only,
   `filter: [project_id, type_id]`, the project read rule), read by `useProjectColumns.tsx`'s
   `ProjectRemoveDialog` only while it is open. `project_column` listens to
   `[project_task_type, project_task_type_rel]` again. FEEDBACK entry updated. Access cases added
   (Marc reads Office Design's counts, none of R&D's; no writes).
3. **Done.** `table/undo.yaml` (`token, kind, scope_model, scope_id, ref_id, payload, issued_by,
   issued_at, restored_at`) and `lib/undo.rhai` (`issue`, `redeem` with the kind's three
   sentences, `done`), used by `cancel_activity` / `restore_activity` and `archive_stage` /
   `unarchive_stage`; every refusal kept word for word. `tests/schema.sql` has `undo` only;
   `ingress.sh` moves an older file's `activity_undo` rows over and drops both old tables (run
   on the local `data/sessions.db`). Scenarios point at `undo` (`kind` + `ref_id`). The
   two-datasource note from #12 is in `table/undo.yaml`. Old-row clean-up (#12) still later.
4. **Done.** `pj::require_manage` takes the whole phrase ("change projects", "add columns");
   `pc::require` calls it and adds the archived-project check. The four P06 callers pass the
   phrase.
5. **Done**, the "keep Rhai" way for the two counts (so scenarios compute them):
   `pc::other_projects` and `delete_stage` / `archive_stage` say their callers must be on the
   exception lists; `task_stage.project_count` and `task_count_all` deleted (no reader).
   `save_stage` reads the billable fact from `c.stage.show_rating_active` (SQL over every
   project, no rule), so the gate and the dialog agree; the fixture's stages carry it and
   `ratings-not-billable` sets it as Postgres would.
6. **Done.** `archive_stage` reads only this project's active tasks in the stage and decides
   "others have an active task" with one count (all active in the stage > mine).
7. **Done.** `useProjectColumns.tsx` has no casts: the archive runs through
   `$run.archive_stage.start({})` and the answers are read with `lib/runResult.ts`
   (runtime-checked `resultText`; `useMyColumns` uses it too). End to end this found that the
   generated row method answers with the row, not the body's map (the Undo token was lost):
   FEEDBACK.md "Script results aren't typed". The other ~30 casts in the app are unchanged.

## Later

### 8. The Edit dialog's stage section (before CRM)

`components/columns/ColumnDialogs.tsx:67-118,207-260` builds the project stage's fields
(`StageSection`, `StageValues`: mail template, rating switch, rating email, auto validation) into
the shared `EditColumnDialog`, and `EditValues` is typed with them. CRM's `crm.stage` Edit has
other fields (Is Won Stage, Requirements, Sales Team, Folded), so it would need a second typed
section in the same file.

**Fix.** `EditColumnDialog` takes a generic `extra?: { render(values, set): ReactNode; initial:
Record<string, unknown>; validate?(v): string | undefined }` slot. Move the project section to
`components/project/StageFields.tsx`. `useProjectColumns` passes it; CRM's pipeline passes its
own. `DeleteColumnDialog`'s `project` words stay as data (fine already).

### 9. Where stage code lives (before CRM, with P06 #12)

- Rhai: `lib/board/stage.rhai` (new `project_task_type` rows, personal and project),
  `lib/project/columns.rhai` (the board's gate and order) and `lib/task/stage.rhai` (a task's
  stage change) are three "stage" places. With P06 #12's one-folder-per-Odoo-model rename, put
  the `project.task.type` pieces together (`lib/task_type/create.rhai` for `new_stage` /
  `default_personal`, `lib/task_type/board.rhai` for `pc::*`). CRM then gets
  `lib/crm/stage.rhai` beside them, reusing `b::resequence` and the gate shape.
- Web: `lib/columns.ts` now mixes the generic column helpers (`ordered`, `neighbour`,
  `stepAfter`, `dropAfter`, folds) with project-only wording (`otherProjects`, `sharedNote`,
  `emailChoiceName`, `removeCase`, `removeText`, `removedToast`, lines 78-141). Move the latter to
  `lib/projectColumns.ts` so that CRM's pipeline imports only the generic half.
- `pc::board` is N+1: one `stages.get` per link row (`columns.rhai:51-53`). That is fine at 4-8
  columns. For CRM's pipeline, read the stages in one `where("id", "in", ids)` if the builder
  takes it.

### 10. The project read rule, a 7th SQL copy

`project_column.yaml:95-98` `other_project_names` repeats Odoo's project read rule (companies,
visibility, members) in SQL, as in `project.yaml`, `project_record.yaml`, `task.yaml`,
`todo_detail.yaml`, `message.yaml` and `lib/access/chatter_rule.rhai` (P05 #8). It is needed
(names of projects I can't read must not show). For now, add `project_column.yaml` to the "keep
in step with" comments in `chatter_rule.rhai:8-9` and `project_record.yaml:171`, and fold it into
P05 #8's consolidation before CRM.

### 11. Page-level verdicts on the web

- `person.can_create_project` and `can_manage_columns` (`table/person.yaml:46-53`) are the same
  expression twice. That is acceptable as two named verdicts. The
  `session.is_project_manager == true || … == 1` test now appears 17 times in `table/` (P06 #10's
  note).
- "My people row" is found by hand in 7 places (`AppHeader.tsx:42`, `Shell.tsx:121`,
  `ProjectOnly.tsx:15`, `ProjectsPage.tsx:50`, `ConvertDialog.tsx:52`, `ProjectBoard.tsx:119`,
  `TagsProvider.tsx:23`, which still reads the role `is_project_manager`). A `useMe()` hook
  returning the row (and its verdicts) gives CRM's `can_create_lead` one place to land.
- Still open from groundwork.md: the task `can_*` verdicts and `Chatter` taking `verdicts`
  (P06 #10), and `lib/formValues.ts` (P06 #13). Do them in their own small PR, as planned, before
  P08 adds more task screens.

### 12. Small items

- `lib/project/create.rhai:23-24` mixes `create_uid/write_uid/create_date/write_date` into each
  stage. The new `task_stage` normalise hook (`task_stage.yaml:58-66`) stamps the same, so drop
  the mixin (or say why both).
- The "insert, then patch `label` for the scenario store" step appears in `add_column`,
  `add_stage`, `create.rhai:26` and `save_stage:69`. A `stg::insert(t, row, label)` would hide it.
  It is low value; do it if the file is touched.
- Nothing ever deletes `stage_undo` and `activity_undo` rows. With #3, `issue()` can delete the
  kind's rows older than a day.
- `archive_stage` + `stage_undo` writes span two datasources (Odoo Postgres and nodo's SQLite)
  under one `atomic: true`. If the two commits are not one transaction, a failure leaves an unused
  token at worst (redeem skips tasks that are already active). This is harmless, and the same as
  P05. Note it with #3.

## Carried over (unchanged by P07)

- P06 #11 (arg helpers in `lib/project/write.rhai`; `pj::key` used by the column actions too),
  #12 (`lib/project.rhai` beside `lib/project/`): before CRM.
- P05 #8 (read rules in SQL, now 7 copies, see #10), #9 (handles boilerplate), #10, #11 (subtype
  rules twice): before CRM.
- P04 #10-#13: untouched.
