# P06 Create and edit projects: architecture review

Reviewed 2026-12-02 by the architect, on branch `project-06-project-edit`: `git diff HEAD` (33
files) and the untracked files (5 project actions, `lib/project/*`, `lib/task/delete.rhai`, 6 new
tables, `tests/access/project_edit.yaml`, `ProjectForm.tsx`, `NewProjectDialog.tsx`,
`projectForm.ts`), checked against the whole app. Read beside `agents/architecture-review.md`,
the P01-P05 reviews, `agents/README.md` Decisions, this chunk's notes and answered questions
(Q-P6-1..8), and Odoo 20 in `refs/odoo-source/odoo/addons/project` for the write and unlink
checks.

What P06 did well, so nobody undoes it: one gate for every project action
(`pj::require_manage`, `lib/project.rhai:56`), called first by all five bodies. Project writers
are split by topic (`create`, `write`, `visibility`, `features`, `lifecycle`, `account`), and
`create.rhai` is the one creator the convert dialog and later templates will use. The task delete
moved into `lib/task/delete.rhai` and is shared by `delete_task` and `delete_project`, so there
is no copy. The 5 actions are in the shared `body_checked_actions.yaml`. The page decides from
`project_record.can_*`, not from a role (P05 #7, project half). It reuses `useRecordForm`,
`DescriptionEditor`, `TagField`, `CustomerPicker`, `ActionMenu` and `useConfirm`. `res_partner` is
never written (only `get`); collaborators are only added (`vis::ensure_collaborator`) or removed
when the project stops being shared (`vis::change`), as `_change_privacy_visibility` does. The
access tokens follow Odoo's `write` (`project_project.py:727-730`, `:1209-1212`).

## Summary

| # | Finding | When |
|---|---|---|
| 1 | `save_project` writes the project description unsanitised (no `html::sanitize`, no "never lose Odoo's formatting" guard). `record_fields.rhai` has both for tasks and to-dos | **fix before the PR** |
| 2 | Project delete takes only the tasks whose `project_id` is this project, two levels deep. Odoo's task unlink adds every sub-task (`_get_all_subtasks`), other projects' too. The breadth-first walk is inline in `delete_task` | **fix before the PR** |
| 3 | Exception growth again: the 5 project actions were added by hand to 9 child tables (45 lines), `archive_project`/`unarchive_project` to tables they never write, and 3 new tables carry their own lists | **fix before the PR** (pick (a) or (b)) |
| 4 | The delete blocker is written 4 times: `project.yaml` counts + `lifecycle::blocker` (Rhai, with the sentences), `project_record.delete_blocker` (SQL), `project_record.can_delete` (the same SQL again, unused), and `deleteBlockerText` (the sentences again) | **fix before the PR** |
| 5 | The tracking note is built twice: `m::tracking` (task) and `m::tracking_note` (project/account) share the sort, the body and the "logged note" branch; only the empty-value rule differs | **fix before the PR** (small) |
| 6 | Tags on a project: `pw::save` repeats `record_fields.rhai`'s tag block (target, find or create, add/remove links) | **fix before the PR** (small) |
| 7 | New `as never` casts on `db.run.*.start` (3), and verdict fallbacks (`?? project.canPost`) in Chatter; "may create a project" worked out from `people.is_project_manager` in 2 places | fix before the PR (casts, fallbacks); the create verdict later (P07) |
| 8 | Dead code: `project.yaml` `partner_email`, `partner_company_id` (no reader); `project_record.can_delete` (no reader); `pc::handles(t) { t }` | **fix before the PR** |
| 9 | Refusal scenarios: only create and save are tried by a non-manager. Archive, unarchive and delete are never refused in a test | **fix before the PR** |
| 10 | The can_* shape: good for projects; for P07 (tasks) and CRM, make the Chatter take a `verdicts` object, not `project.can*` / `task.canWrite` | later (P07) |
| 11 | Arg helpers (`given`, `day`, `picked`, `check_dates`, `works_for`) live in `lib/project/write.rhai`; `create_project` imports the writer for them; `pj::key` is a general id helper in the project access lib | later (before CRM) |
| 12 | `lib/project.rhai` next to `lib/project/` (same as P04 #13 for `lib/board.rhai`) | later (before CRM) |
| 13 | Form-value helpers twice on the web: `sameSet`, the id/0 args, `new_tags` in `todoForm.ts` and `projectForm.ts` | later (P07, with the task form's can_*) |
| 14 | Small fidelity items: team members not limited to Project users (Odoo's domain); `access_token` written NULL where Odoo writes `''`; delete leaves `project_column`/favourite rows to the database's cascade while it deletes team and tags by hand | later (part P14 for the sharing ones) |
| 15 | Manager status from two sources: the gate reads `person.is_project_manager` (live), the `can_*` columns read `session.is_project_manager` (sign-in) | later (note only) |

## Fixes applied (implementer, 2026-12-02)

1. **Done.** `rf::description(src, raw, opts)` in `lib/record_fields.rhai` (sanitise, the "never
   lose Odoo's formatting" refusal, a version only with `opts.history`) is used by `rf::fields` and
   `pw::save`. Scenario `#description-is-sanitised`: `<script>`, `onerror` and the payload are
   gone, a save dropping `o_checklist` is refused. The web shows what the server stored (already
   sanitised); the read-only page keeps `safeBody`.
2. **Done.** `del::with_subtasks(tasks, roots)` in `lib/task/delete.rhai` (any depth, any
   project, deduplicated, leaves first even when roots are sub-tasks of other roots) is used by
   `delete_task` and `lc::delete`; a sub-task in a project I can't read refuses the delete.
   Scenario `#delete-takes-every-sub-task` (a 3-level tree through Renovations).
3. **Done, option (b)** (the user's choice): the 9 child tables list only the project actions
   that write them (`follower_subtype`: create/save/delete; `message_partner`, `notification`,
   `task_user`: save/delete; `tag`: save; `project_column`: create; `task_tag`,
   `task_dependency`, `task_recurrence`: delete), each block at the end of its list with the
   reason; `archive_project`/`unarchive_project` are in none. `project_member` lost
   `create_project`. The shared list stays for root tables (and `project_record`, a raw-SQL root
   rule now read by `delete_project`). Access tests: 274 green, unchanged.
4. **Done.** `project_record.delete_blocker` returns the sentence; `lc::blocker` reads it;
   `deleteBlockerText`, `can_delete` and `project.yaml`'s three counts are gone. The fixture sets
   `delete_blocker` on `project_record` rows.
5. **Done.** `m::tracking_message(model, res_id, author, lines, #{ none, new_state, parent_id },
   at)` with `tracking_body`/`tracking_line(line, none)`; `m::tracking` (tasks, empty left out) and
   `m::tracking_note` (projects and accounts, "None") are one-line wrappers.
6. **Done.** `rf::tag_changes(tags, current, tag_ids, new_tags, lang)` used by `rf::fields` and
   `pw::save`; one refusal, "Pick a tag from the list".
7. **Done** (casts, fallbacks): `createArgs`/`saveArgs` return the generated
   `CreateProjectRun["args"]` / `SaveProjectRun["args"]`; the lifecycle calls pick the typed
   starter; `Chatter`'s project verdicts are required. The create verdict stays for P07.
8. **Done.** `project.yaml` `partner_email`, `partner_company_id` and `pc::handles` removed (the
   keys of `h` are listed at the top of `create.rhai`); `can_delete` removed (#4).
9. **Done.** `#project-user-cannot-edit` now also refuses Marc's unarchive (archive and delete
   were there); `#manager-outside-the-company` refuses save, archive and delete on a project of a
   company Mitchell doesn't work for.

Checks after the fixes: strict `vantage-server test --strict` exit 0 (22 files, 564 steps;
project_edit 40), access tests 274 green, vitest 203, tsc and build clean.

---

## Fix before the PR

### 1. The project description is written unsanitised

`lib/project/write.rhai:277-279` stores `args.description` as the client sent it:

```rhai
if given(args.description) && `${args.description}` != `${p.description}` {
    patch.description = if `${args.description}` == "" { () } else { `${args.description}` };
}
```

Odoo's `Html` fields are sanitised on write, so Odoo serves `project_project.description` as
stored. A crafted `save_project` call (any manager, through the API) puts a script into a record
every project reader opens in Odoo. The same happens in nodo's editor, which renders the stored
value with `dangerouslySetInnerHTML` (`components/form/DescriptionEditor.tsx:115,129`; only the
read-only page goes through `safeBody`, `ProjectPage.tsx:227`). It also breaks the binding
"nodo-4 never loses HTML Odoo wrote" (README Decisions, 2026-11-28): the server guard that
refuses a save that drops all checklist/style markup is not applied to projects.

**Fix.** Take the description rule out of `lib/record_fields.rhai:113-134` into one function,
`rf::description(src, raw, opts)`. It sanitises, refuses the formatting loss, and returns
`#{ description, html_field_history }`; history only when `opts.history` is set (tasks and to-dos;
`project.project` has no `html.field.history.mixin`). Call it from `fields` and from `pw::save`.
Add a scenario step: a description with `<script>` comes back stripped, and a description that
drops `o_checklist` is refused.

### 2. Project delete misses sub-tasks in other projects, and orders only two levels

`lib/project/lifecycle.rhai:41-47` takes `h.tasks.where("project_id", pid)` and puts tasks with a
parent first. Odoo's `project.unlink` calls `tasks.unlink()` (`project_project.py:837`), and
`project.task.unlink` first does `self |= self._get_all_subtasks()` (`project_task.py:1484-1486`).
That includes a sub-task that lives in **another** project. `parent_id` has no `ondelete`
(`project_task.py:247`, so SET NULL), so in nodo such a sub-task survives as an orphan with its
messages and followers. In Odoo it is deleted and `del::check` runs on it. The "with a parent
first" order also breaks for three levels (a sub-sub-task can come after its parent).

`action/delete_task.yaml:22-28` already walks the tree breadth first and reverses it. That is the
walk to share.

**Fix.** In `lib/task/delete.rhai` add `with_subtasks(tasks, roots)`, the breadth-first walk
deduplicated by id, returned deepest first. `delete_task` calls it with `[t]`. `lc::delete` calls
it with the project's tasks, then `del::check` on every task, then `del::delete_tasks`. A project
manager may delete any task he reads, so the other project's sub-task needs no extra rule. It
does need the read check: run `pj::readable` on the sub-task's project, or refuse the delete as
`delete_task` does with `require_subtasks_change`. Add a fixture sub-task in another project to
`#delete-a-new-project`.

### 3. The exception lists grow again

P02 review #1 / Decisions "Rule exceptions" set one shared list so that a new body-checked action
is ONE line. P06 adds the five actions one by one to the child tables:
`follower_subtype`, `message_partner`, `notification`, `project_column`, `tag`,
`task_dependency`, `task_recurrence`, `task_tag`, `task_user` (`grep archive_project table/*.yaml`:
2 lines each, 5 actions each). `archive_project` and `unarchive_project` write only `project` and
`task` (`lc::set_active`), yet they now lift the rule of `tag`, `task_tag`, `notification` and the
rest. `create_project` doesn't write `task_tag` or `task_user` either. The new tables `alias.yaml`,
`analytic_account.yaml`, `collaborator.yaml`, `project_member.yaml` and `project_tag.yaml` carry
their own lists. `project_column.yaml:79-85` is also inserted in the middle of the P02 block,
between `create_task` and `duplicate_task`.

**Fix.** Pick one:
- (a) Recommended: the child tables and the 5 new tables use
  `exceptions: !include ../lib/access/body_checked_actions.yaml` like the root rules. Every action
  in that list checks its own body, and the root rule is already lifted for each of them, so
  this lifts nothing new in practice. A sixth project action (P14 share, P15 templates) is then
  one line again. This widens the user's Step B decision from "root rules" to "every
  rule", so ask the user first.
- (b) The minimum: list only the actions that write each table. `archive_project` and
  `unarchive_project` come out of all 9. `create_project` stays only in `follower_subtype` and
  `project_column`: it posts a logged note (no notification), creates no tags and touches no
  task. `task_tag`, `task_dependency` and `task_recurrence` keep `delete_project` only;
  `task_user` keeps `delete_project` and `save_project`; `tag` keeps `save_project`. Run the
  scenarios after the change to find any table this list missed.

### 4. The delete blocker in four places

- `table/project.yaml:225-237` adds `update_count`, `timesheet_count`, `rate_count`, read by
  `lifecycle::blocker` (`lib/project/lifecycle.rhai:25-32`) with the 4 sentences.
- `table/project_record.yaml:108-111` `delete_blocker` (CASE over 4 EXISTS).
- `table/project_record.yaml:112-115` `can_delete`: the same 4 EXISTS again. No reader in the web
  or the tests.
- `web/nodo/src/lib/projectForm.ts:190-203` `deleteBlockerText`: the 4 sentences again.

**Fix.** One rule: `project_record.delete_blocker` (it is read under the project read rule, which
the gate also checks). `lc::blocker` reads `table("project_record").get(id).delete_blocker`
through the handles and maps the code to the sentence, kept in ONE place. Put the sentences in
the Rhai map and have the column return the sentence, or keep the map in `projectForm.ts`, and
make the server error the plain code mapped by `plainError`. Drop the three counts from
`project.yaml` (the overview reads `project` for every card, and expressions nobody reads cost a
subquery each where requested) and drop `can_delete`. The fixture then sets `delete_blocker` on
`project_record` rows in place of the three counts.

### 5. One tracking-message builder

`lib/odoo_mail.rhai:165-201` `tracking(task_id, …)` and `:569-596` `tracking_note(model, res_id,
…)` repeat the insertion sort (`:166-171` vs `:570-575`), the `<div>…<br>…\n</div>` body and the
logged-note fields (subtype 2, internal, notify message id, no signature). They differ in two
things only: the model is hard-coded in the first, and an empty value is left out (task) or
written "None" (project, account).

**Fix.** `tracking_body(lines, none_word)` and one
`tracking(model, res_id, author, lines, opts)`, where `opts` is `#{ none, new_state, parent_id }`.
`tracking_note` and the task `tracking` become two-line wrappers, and so do the task helpers
`state_tracking`, `priority_tracking` and `field_tracking`. CRM's lead form (tracked stage,
salesperson, expected revenue) then calls the same builder with `model: "crm.lead"`. Keep the
"None" difference as data: Odoo's template prints it for many2one and char fields when empty. Check
whether the task side's "leave out" really means "empty old value only" before you merge the two
rules.

### 6. Tags: the record form's tag block, a second time

`lib/project/write.rhai:248-274` repeats `lib/record_fields.rhai:86-111`: keep the picked ids
that exist, find each new name with `tg::find` or create it, then work out the links to add and
remove. The refusal words differ ("Pick a tag from the list" vs "Tag N doesn't exist").

**Fix.** Lift `rf::tag_changes(tags, current, tag_ids, new_tags, lang)`, which returns
`#{ link_add, link_remove, create_tags }`, and use it from `fields` and `pw::save`. Each caller
writes its own link rows (`task_tag`, `project_tag`). Use one refusal sentence. A CRM lead's tags
(`crm_tag_rel`) use it too.

### 7. Casts and verdict fallbacks on the web

- `NewProjectDialog.tsx:34` (`createArgs(v) as never`), `ProjectPage.tsx:98`
  (`saveArgs(…) as never`) and `ProjectPage.tsx:163` (`db.run[action].start({ id } as never)`).
  P05 #4 moved to client 0.7.4 to get rid of these. Give `createArgs` / `saveArgs` the
  generated run-args types (`CreateProjectRun` / `SaveProjectRun` args in `vantage.gen.ts`) in
  place of `Record<string, unknown>`. For `lifecycle`, use a `switch` or a typed map of the three
  starters.
- `Chatter.tsx:100,109`: `project.canManageFollowers ?? project.canPost`, `canFiles ??`,
  `canAssignOthers ??`. The server sends all four now (`api/nodo.yaml` columns). Make them
  required in `Props.project` and drop the fallbacks, so a missing column fails to compile
  rather than quietly reusing `can_post`.
- "May I create a project" is still a role worked out on the client:
  `ProjectsPage.tsx:49`, `ConvertDialog.tsx:51` (`people…is_project_manager`). It works, but it is
  the pattern P05 #7 retires. When P07 adds the session's verdicts (below), read
  `can_create_project` from there.

### 8. Dead code

- `table/project.yaml:216-223` `partner_email`, `partner_company_id`: nothing reads them (the
  form reads `project_record.partner_email`; `pw::save` reads `partner.company_id`). Drop them.
- `table/project_record.yaml:112` `can_delete` (#4).
- `lib/project/create.rhai:14` `fn handles(t) { t }` is never called, and the comment says it
  takes "the handles every project writer takes". Drop it, and say in one line at the top of
  `create.rhai` which keys `h` needs.

### 9. Refusals of archive, unarchive and delete

`tests/scenarios/project_edit.yaml` tries Marc (project user) on `create_project` (:111-115) and
`save_project` (:210-214). Nobody but Mitchell runs `archive_project`, `unarchive_project` or
`delete_project`. All five share `pj::require_manage`, but each body could drop the call without
any test failing. Add one step per action with Marc on Renovations ("Only project managers can
archive projects" …). Also add one step where a manager runs an action on a project of a company
he doesn't work for ("You can't open this project").

---

## Later

### 10. The verdict shape for tasks (P07) and CRM

The project side is done: `project_record` `can_post`, `can_manage_followers`, `can_files`,
`can_assign_others`, `can_edit`, `can_archive`, `can_unarchive`, `delete_blocker`. The shape can
be reused. In the web it is still project-shaped: `projectPerms({ post, manageFollowers, files })`
(`lib/chatter.ts:301`) sets `activities = post`. That is wrong for a task, where a reader may plan
an activity for himself but may not give one to others. `Chatter` also takes
`project.can*` beside `task.canWrite`. For P07:
- the task entity gets the same column names (`can_post`, `can_manage_followers`, `can_files`,
  `can_assign_others`, plus `can_plan_activities`, `can_edit`, `can_archive`, `can_delete` +
  `delete_blocker`);
- `projectPerms` becomes `verdictPerms(v: RecordVerdicts)` with all five chatter verdicts;
  `Chatter` takes `verdicts: RecordVerdicts` for any record, and `chatterPerms(role)` stays for
  to-dos only;
- one small `me` verdict for page-level rights (`can_create_project`, later
  `can_create_lead`). Use a session-scoped expression column, or the `person` row of the
  signed-in user.

CRM's `lead_record` then adds columns, not roles, which was the aim of P05 #7. On the server,
the eight `if session.is_project_manager == true || … == 1 { … }` expressions in
`project_record.yaml:75-115` are one fact written eight times. When Vantage lets an expr column
reuse another, or a `lib/` snippet, write it once. Until then, a comment that names them all is
enough.

### 11. Argument helpers in a shared lib (before CRM)

`lib/project/write.rhai:33-63` (`given`, `day`, `picked`, `check_dates`, `works_for`) are not
project rules. `create_project.yaml:20-35` imports the whole writer for them. `pj::key`
(`lib/project.rhai:47-52`) is a general id normaliser in the project access lib, and `account.rhai`
and `lifecycle.rhai` call it for account and alias ids. `save_task.yaml:65-82` and
`create_task.yaml:46-50` write the same "0 or '' means none" tests inline. A CRM lead form needs
all of them. Move them to `lib/args.rhai` (`given`, `picked`, `day`, `key`) and keep
`works_for` beside `acc::has_id` in the access lib. Also note in FEEDBACK that `key()` exists
because scenario rows get UUID ids (`s.contains("-")`): the production code branches for the
test harness.

### 12. `lib/project.rhai` beside `lib/project/` (before CRM)

The same as P04 #13 (`lib/board.rhai` next to `lib/board/`) and `lib/task_access.rhai` next to
`lib/task/`. `import "project"` and `import "project/write"` resolve to two different places,
and the comment in `groundwork.md` "Library layout" makes `lib/project.rhai` "the access checks".
Rename it to `lib/project/access.rhai`, and `task_access.rhai` to `lib/task/access.rhai`, in one
rename-only PR before CRM adds `lib/crm/`. Then each Odoo model has one folder: access,
create, write, lifecycle.

### 13. Form values on the web, twice

`lib/projectForm.ts:113-123` (`sameSet`, `sameProject`) and `lib/todoForm.ts:37-47` (`sameSet`,
`same`). Also the id-or-0 args (`projectForm.ts:129`, `taskForm.ts:28`) and the `new_tags`
argument shape. The project form sends `{ name, color: undefined }`, the to-do form sends a bare
name when there is no colour (`todoForm.ts:73`). Make `lib/formValues.ts` with `sameIds`,
`idArg`, `newTagsArg`, and use it from the three forms. CRM's lead form is the fourth. The keyboard
"outside a field" test is also written three times (`ProjectsPage.tsx:55`, `TaskForm.tsx:220`,
`TodoList.tsx`); a `useKey("n", fn)` hook would do for all.

### 14. Small fidelity items

- Team members: Odoo's `allowed_internal_user_ids` offers only internal users with the Project
  user group in the company (`project_project.py:164`). `works_for` (`write.rhai:60-63`) and the
  page's `internal` list (`ProjectPage.tsx:145`) offer every internal user (Monica too). Add
  `person.is_project_user` to both (picker and check).
- `vis::change` (`visibility.rhai:57-61`) writes `access_token: ()`; Odoo writes `''`. Both are
  falsy to Odoo, but complement mode says "as Odoo writes". It also clears archived tasks' tokens
  on a change between two non-shared values (Odoo's `write` searches active tasks only there).
  Fix with P14 (sharing), which owns the tokens.
- `lc::delete` deletes `project_member` and `project_tag` rows by hand. It leaves
  `project_task_type_rel` (the columns' links), `project_favorite_user_rel` and milestones to the
  database's cascade. In the scenario tests (no cascade) those rows stay behind. Either delete
  them all by hand (scenario-visible) or none, and say which in the comment.

### 15. Two sources for "is a project manager"

`pj::require_manage` reads `people.get(uid).is_project_manager` (live from the groups). The
`can_*` columns read `session.is_project_manager` (set at sign-in; Decisions: "group membership is
read once at sign-in"). Someone promoted or demoted between sign-ins sees buttons the server
refuses, or the other way round. P05's `pj::writable` was the same. This does no harm while
groups rarely change, and the user accepted "next sign-in is fine". When the gate is next
touched, read the session flag in the gate too, so screen and server agree.

## Carried over (unchanged by P06)

- P05 #8 (the read rules in SQL, 3-4 copies), #9 (`rec::handles` / `nt::handles` boilerplate:
  P06 adds 3 more `nt::handles(… 8 args)` calls and three hand-built `h` maps of up to 17
  tables), #10 (`m::model_word`): open, before CRM.
- P05 #11 (subtype rules twice): still open. `groundwork.md` defers it until Q-P6-2, which is now
  answered (per project only), so it can go into P07.
- P04 #10-#13: untouched.
