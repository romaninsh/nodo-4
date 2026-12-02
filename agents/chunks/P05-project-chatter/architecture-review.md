# P05 Chatter and followers on projects: architecture review

Reviewed 2026-12-02 by the architect, on branch `project-05-project-chatter`: `git diff HEAD`
(97 files) and the untracked files (`lib/access/chatter_rule.rhai`, `table/project_record.yaml`,
`tests/access/project_chatter.yaml`, `web/nodo/src/lib/recordActions.ts`,
`web/nodo/src/pages/ProjectPage.tsx`), compared with the whole app. Read beside
`agents/architecture-review.md`, the P01-P04 reviews, `agents/README.md` Decisions, this chunk's
spec and answered questions, and Odoo 20 in `refs/odoo-source/odoo` for the access check.

What P05 did well, so nobody undoes it: one set of 21 top-level chatter actions on
`(model, res_id)` with one gate (`rec::chatter` + `rec::require`, `lib/mail/records.rhai`). All
21 bodies call it before they write (checked one by one). Builders per model in
`lib/odoo_mail.rhai` (`comment`, `invite`, `activity_assigned`, `activity_done`), with no
literal `2146`/`2149` left (`rec::model_id`). `board_task` is folded into `work_card` (P04 #8),
so there is one card key and its rule goes through `todo_detail`. `task_activity` is folded into
`activity`. One rule script is included by three tables. Every web query filters on `model` AND
`res_id`. One `runOnRecord`.

## Summary

| # | Finding | When |
|---|---|---|
| 1 | Activities: assigning to SOMEONE ELSE needs write on the record in Odoo (`message_subscribe`). nodo lets a task reader without write (and a project user on his own project activity) give activities to others | **done 2026-12-02**: `rec::require_activity_assignee(…, me)` refuses giving an activity to someone else without write (task: project user; project: manager), from schedule_activity and edit_activity; a task/project activity may go to any internal user (Monica for herself); the web offers "me" only without write. Scenarios task-reader-and-activities, project-user-and-project-activities |
| 2 | `restore_activity` inserts a row built from the client: its id, `create_uid`, `create_date` and `user_id` are trusted. Since P05 any task reader can call it on project tasks | **done 2026-12-02**: cancel_activity keeps the row in nodo's SQLite `activity_undo` (tests/schema.sql, table/activity_undo.yaml) and answers a 32-hex token; restore_activity takes only `undo`, for the person who cancelled, on the same record, once, within 2 minutes; the web Undo sends the token. Scenarios restore-forged-token, restore-by-someone-else, restore-too-late, restore-twice, someone-else-undoes-on-a-task |
| 3 | No scenario for edit / done / cancel / undo on a project task or a project, and none for the refusals the finding-1 rule adds | **done 2026-12-02**: project_chatter.yaml project-user-changes-a-task-activity (+ marc-finishes / marc-cancels / someone-else-undoes), task-reader-and-activities, project-user-and-project-activities, manager-changes-project-activities (fixture activities 900-902) |
| 4 | Type casts: the bindings in the tree already type json/array as `unknown` / `unknown[]`. The 5 new `as never` casts and the 11 `JSON.stringify` fixtures are not needed, and the fixtures now test a shape the server never sends. Move the client to 0.7.4 and the `schema as never` in main.tsx goes too | **done 2026-12-02**: @vantage-ui/client pinned to 0.7.4 (package.json, lockfile through the container's npm), bindings regenerated (json `unknown`, arrays `unknown[]`), `schema as never` and the five P05 casts removed, array fixtures restored, the contradicting FEEDBACK entry removed; build green. (Older casts of step 3 left as they were.) |
| 5 | Removed "offered" access cases: 14 cases, 13 covered by scenarios. Missing: a follower-only `send_again`, plus project-row cases for `attachment` and the child tables | **done 2026-12-02**: send_again.yaml send-again-follower-only (own message allowed, Mitchell's refused); access cases for attachment on project rows (direct insert refused, Marc lists none on R&D) and follower_subtype through its follower (791:1 visible, 63:1 not). Monica can't sign in to nodo (identities `refused`, Q11): her reach is in scenario steps instead |
| 6 | `runOnRecord` drops the generated arg types of all 21 actions (string name, `db.run as unknown as Record`) | **done 2026-12-02**: `runOnRecord<K extends RecordAction>(db, rec, action: K, args: RecordArgs<K>)` typed from `ProjectActions`; one widening inside the helper, none at the callers (Chatter, ActivityHub, TodoPanel, ProjectPage). #12: `noActivities` rename and my_tasks.yaml comment done |
| 7 | The web works out what a person may do from a role (`chatterPerms`), not from the server's verdict the spec named. `activities: true` for a task reader shows Edit/Cancel on others' activities, which the server refuses | later (P06, with the editable project page) |
| 8 | The task and project read rules in SQL: the task half is now in 4 places, the project half in 3, plus Rhai `pj::readable` | later (FEEDBACK "OR of two relation closures"; keep-in-step notes are in place) |
| 9 | `rec::handles(table("todo_detail"), …5 tables)` is repeated in 21 actions, `nt::handles(…7 tables)` in about 10 | later (before CRM) |
| 10 | `m::model_word` knows Task and Project only; CRM's notices would say "(Task)" | later (CRM) |
| 11 | The subtype rules are written twice: `fl::offered` (server) and `offeredSubtypes` (web). `fl::task_subtypes` repeats project.yaml `follower_map` | later (P06) |
| 12 | Small items: `const follower = !perms.activities` (Chatter.tsx:100) means "no activities"; my_tasks.yaml:8 still names `board_task` | **done 2026-12-02** with #6 |

---

## Fix before the PR

### 1. Activities: Odoo's real rule, and where nodo now allows more

**What Odoo 20 allows** (all `base.group_user` permissions on `mail.activity`; permissions of a
group are OR-ed, `odoo/addons/base/models/ir_access.py:500-527`):

| operation | Odoo rule (`addons/mail/security/ir.access.csv`) | on a document means |
|---|---|---|
| read | `:131` assigned to me OR `res_access_read` | read on the record |
| create | `:136-138` (no record AND mine) OR `res_access_create` | the record's **post access**: `_mail_get_operation_for_mail_message_operation('create')` = `_mail_post_access` (`mail/models/models.py:95-102`). For `project.task` that is **read** (`project/models/project_task.py:101`). For `project.project` it is **write** (default `'write'`, `mail_thread.py:147`, not overridden) |
| write (edit, Mark Done archives) | `:132` assigned to me OR created by me; OR `:133-135` `res_access_write` | mine, or write on the record |
| unlink (Cancel) | `:132` mine; OR `:139-141` `res_access_unlink` | mine, or write on the record (`models.py:103-104`: any non-read, non-create message operation checks write) |

There is one more check, outside the rules, and it is the one nodo misses. `mail.activity.create` calls
`self.env[model].browse(res_ids).message_subscribe(partner_ids=<assignee's partner>)` without
sudo (`mail/models/mail_activity.py:348-354`), and `write` does the same for a new assignee
(`:385-394`). `message_subscribe` (`mail/models/mail_thread.py:4884-4895`) checks
`check_access('read')` only when the partner is **the current user**. Any other partner needs
`check_access('write')` on the record. The schedule wizard doesn't use sudo either
(`wizard/mail_activity_schedule.py:427-450`). So:

- **On a project task**, anyone who reads it may plan an activity **for themselves**. Giving one to
  **someone else** needs write on the task. Write on a project task: managers on project tasks
  (`project/security/ir.access.csv:22-28`), project users on tasks they read (`:29-36`).
  Employees without the Project group have read only (`:44-51`).
- **On a project**, planning anything needs write (managers). A project user may edit, finish or
  cancel an activity that is his (assigned or created), but may **not** reassign it to someone
  else (the `message_subscribe` of the new user needs write on the project).
- Edit / done / cancel someone else's activity: write on the record.

**What nodo does now.**
- Plan: `action/schedule_activity.yaml:38` requires `"activity"`. For a task that is
  `chatter_may(…, "read")` (`lib/mail/records.rhai:57-59`), which is right for planning. But the
  assignee check (`rec::require_activity_assignee`, `lib/mail/records.rhai:121-124`, called at
  `schedule_activity.yaml:70`) only asks "is a colleague". So a task reader without write
  (Monica, an employee without Project, on a task she follows) gives activities to anyone, and
  `fl::subscribe` (`:94-95`) makes them follow. **Wider than Odoo.**
- Edit: `rec::require_activity_change` (`records.rhai:108-117`) lets "mine" through. Then
  `edit_activity.yaml:77-93` reassigns to any colleague and subscribes them. A project user
  editing his own activity on a project, or a task reader without write editing her own, can
  hand it to someone else. **Wider than Odoo.**
- Edit, done and cancel of others' activities (`records.rhai:113-115`) and planning on a project
  (`may`, `:52-54`) match Odoo. Requiring read on the record even for "mine" is narrower than
  Odoo, which is fine. So the implementer's "Readers can plan them; changing other people's needs
  a project user" is right, apart from the assignee.

**Fix.** Put it in one place: `rec::require_activity_assignee(ctx, assignees, p, uid, name, me)`.
After the colleague check, add: if `uid != me`, the record needs write:
- task: `acc::chatter_may(ctx.t, ctx.person, ctx.assignee, ctx.follower, "write")`, else
  `fail("Only project users can give this task's activities to others")`;
- project: `pj::writable(ctx.t, ctx.person)`, else `fail("Only project managers can give this
  project's activities to others")`;
- to-do: unchanged (assignees only, Q-A1).
Call it from `schedule_activity.yaml:70` and `edit_activity.yaml:81` (only when the assignee
changes, as now). In the web, the Assigned-to picker of a reader without write offers only
"me" (or shows the same sentence), so the refusal is never a surprise. Correct the features.md
row "Activities on tasks become editable (anyone who reads the task)" to say "plan for
yourself; for others, and others' activities, project users".

### 2. `restore_activity` trusts the client's row

`action/restore_activity.yaml:23-54` inserts `args.activity` with **its own id**,
`create_uid`, `create_date`, `user_id`, `user_tz` and `res_name`. The only check is
`rec::require(ctx, "activity")`, which for a project task means read. The comment at `:26` says
"it may only put back what this person could plan anew", but the row isn't held to that:
- **id**: any unused id. An id above `mail_activity_id_seq` makes Odoo's next activity insert
  fail on the primary key. That breaks Odoo on the shared database, which the complement mode
  forbids.
- **create_uid**: forged. The reader becomes "the creator" of a row they never created, and
  `require_activity_change` then treats someone else's activity as "mine".
- **user_id**: never checked (no colleague check, no finding-1 check; only the to-do hook).

Before P05 this was reachable only by a to-do's assignees, on to-dos. Now it reaches every project
task a person can read.

**Fix.** Pick one:
- (a) Recommended: keep the cancelled row on the server. `cancel_activity` writes it to nodo's
  own SQLite (an `undo` row: id, payload, who cancelled it, when, valid for a minute or two), and
  returns only an undo token. `restore_activity(model, res_id, token)` puts back exactly that
  row, once, for the same person. Nothing in the row comes from the client.
- (b) The minimum: refuse an id that isn't below the sequence's `last_value`, or that exists.
  Require `create_uid` to be the cancelling person or a colleague who passes the
  `require_activity_change` rule. Run the assignee through `rec::require_activity_assignee`
  (finding 1).

### 3. Missing scenarios for activities on tasks and projects

`activities.yaml` runs everything on to-do 205. `project_chatter.yaml` has one plan on a project
(manager), one refusal (Marc plans on a project) and one plan on a task by Marc for himself
(`user-plans-an-activity-on-a-task`). `edit_activity`, `mark_activity_done`, `cancel_activity` and
`restore_activity` never run on `project.task` or `project.project`. features.md says the
implementer would migrate these cases; that wasn't done. Add to `project_chatter.yaml` (fixture
`project_chatter.json`):
- Marc (project user) edits, finishes and cancels Mitchell's activity on a task he reads
  (allowed). Monica, reading the same task, gets "Only project users can change this task's
  activities".
- Monica plans an activity on that task for herself (allowed), and for Marc (refused, finding 1).
- Marc finishes his own activity on Renovations (allowed: mine), and tries to reassign it to
  Mitchell (refused, finding 1). He tries to cancel Mitchell's activity there ("Only project
  managers can post on this project").
- Undo: after Marc cancels on a task, a restore with a changed `create_uid` / id is refused
  (finding 2).
- The done message on a project: `model = 'project.project'`, subtype 3, no subject.

### 4. The type casts and JSON-string fixtures

**What the files say.**
- The working tree's `web/nodo/src/vantage.gen.ts` (regenerated 13:42 from `schema.json` of the
  same time) already types json columns as `unknown | null` (`:23-24` `tag_ids`, `assignee_ids`,
  and the same on `work_cards`). It types array params as `unknown[]`: `:1312` `MultiEditRun`,
  `:1344` `QuickAddTaskRun`. `schema.json` sends `"type": "json"` / `"type": "array"`, and
  the generator maps those to `unknown`. The `string` typing in FEEDBACK.md's new entry ("A json
  column and an array parameter come out as `string`…") is not in the file being committed. It was
  a schema from some point during the session, not the current one.
- So the five P05 casts can go: `web/nodo/src/lib/cardActions.ts:98`,
  `web/nodo/src/pages/TodoList.tsx:118`, `:154`, `:218` (and check `:163`, `:222`). They hide
  real argument errors from now on.
- The 11 `JSON.stringify(...)` fixtures (`src/lib/workCards.test.tsx`,
  `src/pages/MyTasksGallery.tsx`) compile against `unknown`, but they now feed the cards a string
  while the server sends arrays. `idList` (`src/lib/format.ts:68-70`) parses both, so the tests pass
  for the wrong reason. Put the arrays back.
- `src/main.tsx:13-16` explains its own cast: 0.5.2's `SchemaMeta` doesn't allow
  `foreignKey: null`, "0.7.4 does".

**Fix.**
1. `web_dev_status` reports `client_version: 0.7.4` (image `vantage-web-dev:1.16`).
   `vantage-web/references/scaffold.md:34-40` says to depend on exactly that version. Set
   `"@vantage-ui/client": "0.7.4"` in `web/nodo/package.json:34`, drop the lockfile's
   `node_modules/@vantage-ui/client` entry, let the container reinstall and regenerate (`web_run
   npm run gen`), and commit the new `vantage.gen.ts` and lockfile.
2. Remove `schema as never` (main.tsx:16), the five casts above and the JSON-string fixtures.
   `web_run npm run build` (tsc) must stay green. If 0.7.4 turns out to type json as `string`
   after all, that is the FEEDBACK entry, with the generator version named. Otherwise remove
   the entry. As written it says something the committed file contradicts.
3. Many older `as never` casts were not added by P05 (`TaskForm.tsx:147-282`,
   `TodoPanel.tsx:194-348`, `CalendarPage.tsx`, `ActivityPage.tsx:25`, `Rating.tsx:79`,
   `TagsProvider.tsx:84`, `TaskFields.tsx:178`, `Chatter.tsx:88,112`). Remove each one the
   0.7.4 bindings accept. Keep a `where(... as never)` only with a one-line reason.

This could not be run here (the auto-mode classifier refused a `npx @vantage-ui/client@0.7.4
generate` run), so step 2's tsc run is the check.

### 5. The removed "offered" access cases

An `action:` access case only asks whether a TABLE offers a row action to the session
(`vantage-verification/references/access-tests.md:108`). Top-level actions have no table, so
these can't stay. The real gate was and is the body. Before P05 there was one more gate: a row
action could only run on a record the entity's rule let you read. Now that gate is
`rec::chatter` / `rec::require`, which all 21 bodies call.

| removed case (file) | equivalent now |
|---|---|
| Mitchell schedule_activity / mark_activity_done on to-do 72 (activities.yaml) | activities.yaml (Mitchell on to-do 205) ✓ |
| Marc edit_activity / cancel_activity on his to-do 69 (activities.yaml) | activities.yaml edits/cancels by an assignee ✓ (same rule; Mitchell) |
| Mitchell post_message on to-do 195 (chatter.yaml) | chatter.yaml `send-and-log` ✓ |
| Marc follow on to-do 69 (chatter.yaml) | chatter.yaml `followers` ✓ |
| Marc follow / add_followers / edit_message / pin_message on task 227 (chatter.yaml) | task_chatter.yaml `marc-on-a-task-he-follows` (:39-77) ✓ |
| Mitchell send_again on to-do 195 (email.yaml) | send_again.yaml ✓ |
| Marc, follower only, send_again on to-do 213 (email.yaml) | **none**: every send_again step is Mitchell's. Add one: a follower-only person retries his own failed message (allowed) and someone else's (refused) |
| Marc, follower only, post_message / unfollow on to-do 213 (todo_detail.yaml) | sharing.yaml, Sam (follower only) on 195 (:200, :207) ✓ |

Also add, in `tests/access/project_chatter.yaml`: `attachment` on a `project.project` row
(Marc on Renovations visible, on R&D not), one child table through its parent (`follower_subtype`
or `reaction` on a project message), and Monica (employee, no Project group) on
`project_record` (as Marc). The read side of the new rule script is otherwise well covered (19
cases).

### 6. `runOnRecord` loses the generated types

`web/nodo/src/lib/recordActions.ts:13-18` takes `action: string` and casts `db.run` to
`Record<string, Starter>`, so a typo in an action name or a wrong argument for any of the 21 actions
compiles. Callers: `Chatter.tsx:231,236`, `ActivityHub.tsx:99`, `TodoPanel.tsx:140`,
`ProjectPage.tsx:82`. Type it from the bindings:
`runOnRecord<K extends RecordAction>(db, rec, action: K, args: Omit<Schema-run-args<K>, "model" | "res_id">)`,
where `RecordAction` is the union of the 21 names. One generic signature, no cast at the callers.
`ConvertDialog.tsx:51` has the same pattern (older).

---

## Later

### 7. Permissions in the web: a role, not the server's verdict (P06)

`notes/record-table.md` "The web" asked for `can` per action from the record table's expr
columns. What was built is `chatterPerms(role)` (`web/nodo/src/lib/chatter.ts:278-294`), with the
role worked out in `Chatter.tsx:95-97` from `task.canWrite` / `project.canPost`. It works for P05,
but it keeps Odoo's rules in TypeScript as well as in `lib/mail/records.rhai` `may`. It also
already differs: `activities: all || task` lets a task reader see Edit/Cancel on others'
activities, which the server refuses (`records.rhai:115`), and after finding 1 the assignee
picker too. When P06 makes the project page editable, add `can_*` expr columns (`can_post`,
`can_manage_followers`, `can_files`, `can_assign_others`) to `project_record` and to the task
entity, and let `chatterPerms` read them. CRM's `lead_record` then adds columns, not roles.

### 8. The read rules in SQL, again

The task-readable SQL is now in `table/todo_detail.yaml:67-93`, `table/task.yaml:241-261`,
`lib/access/chatter_rule.rhai:18-24` and `table/message.yaml:49-74`. The project-readable SQL is
in `table/project_record.yaml:84-102`, `chatter_rule.rhai:25-30` and `message.yaml`, plus
`lib/project.rhai` `readable` in Rhai. Each file carries a keep-in-step note, and FEEDBACK.md has
the request (the OR of two relations; a parameter for an included rule script). This is
deliberate per Q-H6, and right for now. When Vantage gives either one: `message` includes
`chatter_rule.rhai` with its column name, and `chatter_rule` goes back to
`t.ref("task_record") || t.ref("project_record")`. Before CRM adds `crm.lead` as a third half,
re-check, or the copies multiply.

### 9. The handles boilerplate in 21 actions (before CRM)

Every chatter action opens with
`rec::chatter(rec::handles(table("todo_detail"), table("todo_user"), table("follower"), table("person"), table("project")), args.model, args.res_id, me)`,
and about 10 with `nt::handles(` of 7 tables. A lib function has no `table()`, so the
handles have to come from the action. But CRM adds a sixth handle (`lead`) to all 21. Pass one map
the action builds with a single short call per table, or ask Vantage for `table()` in `lib/`
(FEEDBACK: "lib helpers can't open tables"). Then adding a model touches records.rhai only.

### 10. `m::model_word` (CRM)

`lib/odoo_mail.rhai:465` returns "Project" or "Task". Odoo's templates use the model's
description (`ir_model.name`: "Lead/Opportunity" for crm.lead). Read it from `odoo_model` (already
a table, `rec::model_id` uses it) instead of a hard-coded branch.

### 11. Subtype rules twice (P06)

`lib/mail/followers.rhai:181-186` `offered` (the server's check) and
`web/nodo/src/lib/chatter.ts:301-304` `offeredSubtypes` (the dialog's list) are the same rule
(hidden, model, Task Waiting only with dependencies). `fl::task_subtypes` (`followers.rhai:95-100`)
repeats `table/project.yaml` `follower_map` (SQL), and its note says so. A `subtypes_offered`
query table over `(model, res_id)` would serve both the dialog and the check. Low risk today.

### 12. Small items

- `web/nodo/src/components/chatter/Chatter.tsx:100` `const follower = !perms.activities;`: the
  name means "may not plan activities". Rename (`noActivities`) when touching #7.
- `tests/scenarios/my_tasks.yaml:8` still says `board_task`.

## Carried over (unchanged by P05)

- P04 #9 / groundwork #2 (`task`'s rule through `todo_detail`): not done, reason in NOTES.md
  (the Step C spike). Still open.
- P04 #10-#13 (kept/fresh cards, two quick adds, two optional-columns menus, `lib/board.rhai`
  next to `lib/board/`): untouched, as planned.
