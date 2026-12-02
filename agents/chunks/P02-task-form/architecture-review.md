# P02 architecture review (2026-12-02)

Scope: P02's uncommitted work on `project-02-task-form` (`git diff HEAD`, 51 files, plus 17
untracked: 6 actions, `lib/task/copy.rhai`, `lib/task/move.rhai`, `lib/mail/records.rhai`, the
access file, 7 web files), read against the whole app, P01's review
(agents/chunks/P01-boards/architecture-review.md) and the whole-app review
(agents/architecture-review.md #2). Every place below was found with `grep`.

Next parts that lean on this: P03 event processor, P04 My Tasks (to-dos and tasks side by
side), P05 project chatter, P08 sub-tasks, P10 dependencies, P11 recurrence form.

What P02 already does well, nothing to do: `useRecordForm` (review #10) now carries both
TodoPanel and TaskForm; `wr::fields` / `wr::apply_links` make save_task and create_task one
field writer; `h::version` serves both version-history actions; `rec::delete_mail` is shared
with delete_todo; `cr::create_task_with(#{ copy })` keeps Duplicate on the one create writer;
`mv::project_change` / `customer_change` / `merge` are pure and reused by the sub-task carry;
fixtures moved to `[base, project_board]` as P01 #10 asked.

## Summary

| # | finding | when |
|---|---|---|
| 1 | Rule exceptions: 306 lines, P02 +47 in 16 files; a new task action is listed in 3-16 files | Steps A+B before the PR (A after a 30-minute check); Step C spike next |
| 2 | save_todo keeps the copy that `wr::fields` was lifted from (assignees, tags, description) | fix before the PR |
| 3 | Five `user_notification` message builders repeat the same 12 fields; P02 added the fifth | fix before the PR |
| 4 | `rec::handles` is a third handle map with nt's keys in another argument order | fix before the PR |
| 5 | `cv::pickable` has 5 callers and 2 refusal texts, still in the conversion lib | fix before the PR |
| 6 | The task-action preamble is copied 6 times and repeats `acc::require_task_write`'s own check | fix before the PR |
| 7 | TaskMenu copies TodoMenu's dropdown/sheet rendering | fix before the PR |
| 8 | The version-history client code is copied (TodoPanel, TaskForm) | fix before the PR |
| 9 | delete_task reads `attachment` for what the row's `has_files` already says | fix before the PR |
| 10 | Trivia: hand-set `write_uid`, an unused `ch`, the time-lock text twice | fix before the PR |
| 11 | Three sub-task walkers with three filters; `shown_under` lives in move.rhai | later (P08) |
| 12 | The deadline-label closure, 4 copies | later (blocked: FEEDBACK closure entry) |
| 13 | TaskForm.tsx is 752 lines | later (P08) |
| 14 | delete_task / delete_todo delete links through two keys per rel table | later (P04) |

---

## Fix before the PR

### 1. The rule exceptions (P01 #11, whole-app #2 step 2)

**Count.** 306 `{ type: action, ... }` lines in 24 files (305 with `when: 'session.uid != ()'`,
plus `sign_in`). P02 added 47 in 16 files and removed none. Per P02 action:
create_task 13 files, duplicate_task 16, delete_task 14, save_task 14, archive/unarchive 3,
task_description_version 3.

**Why they exist.** Two reasons, and they are separate:

- (a) **Write-only throws.** Most rules end in `before_insert/update/delete` throwing "written by
  the actions only". Every action that writes the table must lift the rule. Eleven tables have
  nothing else in their rule: `task_user`, `task_tag`, `tag`, `task_dependency`,
  `task_recurrence` (throws only), and `message`, `follower`, `follower_subtype`,
  `message_partner`, `notification`, `message_attachment`, `bookmark`, `reaction`,
  `attachment` (a relation narrowing plus throws). Those 15 tables hold 171 of the 306 lines.
  P02 made it worse: FEEDBACK.md's new entry says a table-level `deny: delete` also refuses
  the action, so P02 moved `delete` from `deny:` into new throws plus exceptions
  (`table/task_dependency.yaml:9,20-26`, `table/task_recurrence.yaml:11,22-29`, `table/task.yaml:10,248`).
- (b) **Raw-SQL roots.** `task`, `todo`, `todo_detail`, `todo_text`, `project`, `activity`,
  `mail_mail` and the datasource `user_id` rule (`todo_user`) narrow with `with_condition`,
  which scenario tests can't run, so each action they build must be excepted for its tests to
  pass. Odoo's task rule is an OR of four paths (open project, team member, assignee,
  follower). A rule's `where(|t| …)` closures are ANDed, and FEEDBACK says an OR of two
  closures isn't possible, so this can't become a relation rule as it stands.

**What Vantage already gives (skills).**
- `vantage-api/references/api-yaml.md` "deny": an entity's `deny:` refuses the write to every
  API client and still lets action bodies write. 29 of the 30 entities in `api/nodo.yaml`
  already have `deny: { actions: [insert, update, delete] }`. The 30th, `activities`
  (`api/nodo.yaml:122`), is a query table. The throws add nothing for API clients. They only
  bind sessions outside the API: desktop "view as" and MCP views, both admin/dev.
- `vantage-queries/references/multi-tenant.md` "Rule scripts": every condition a rule adds also
  confines writes. With the throws gone, a relation rule still refuses a write to a row
  outside the session's records.
- Same file, "Rows of records I'm on": the related table's rule applies inside the subquery,
  exceptions included. PR D proved this for reads: an action excepted on `todo_detail` reads
  `message` through `record` with no exception on `message`
  (agents/architecture-review.md:530-536). So only the **root** of a relation chain needs the
  exception.
- `vantage-components/references/forms-and-menus.md` "`!include`": "replaces the tagged YAML
  node with a file, in every inventory kind". A `.yaml` file is spliced as data, so a list can
  fill an `exceptions:` node. There are no merge keys, so a node takes one include, not
  include-plus-extras.

**The fix, in three steps.**

**Step A, before the PR: rules say which rows a session reads; the API refuses direct writes;
action bodies check roles.**
- Delete the "changed through the actions only" throws everywhere. Keep the checks that say
  **which rows** a session may write: the datasource rule's own-row checks on `todo_user` and
  `personal_stage` (`datasource/odoo.yaml:18-28`).
- Tables left with no rule lose `invariants:` and every exception: `task_tag`, `tag`,
  `task_dependency`, `task_recurrence`. `task_user` becomes `user_id: false`, because the
  datasource rule throws for unknown tables. `project_favorite` keeps its narrowing.
  `task_dependency` and `task_recurrence` keep table-level `deny`/`allow` only for what no
  action does (`update`, `delete_all`).
- Relation-narrowed tables keep their `where` lines and lose every exception: `message`,
  `follower`, `follower_subtype`, `message_partner`, `notification`, `attachment`,
  `message_attachment`, `bookmark`, `reaction`, `project_column`.
- An action excepted on a relation table but not on its root gets a line on the root:
  `todo_detail` for the chatter/follower/attachment chain, `project` for `project_column`.
  create_task, duplicate_task and delete_task are on `message`/`follower` today but not on
  `todo_detail`. Step B makes this bookkeeping moot.
- Guard the new reliance on the API. Add `tests/api/entities_read_only.mjs` next to
  `tests/api/follower_write.mjs`: it reads `/v1/schema` and fails when any entity's
  `capabilities.insert/update/delete` is true, so a future entity without `deny:` fails CI.
- Access cases that assert "nobody writes X directly" on these tables flip to allowed inside
  the person's rows (`tests/access/task_form.yaml:52-74`, and the chatter/tag/board ones that
  probe direct writes). Rewrite each one as "refused on a row outside the person's records" (still
  true through the narrowing). Leave the "no direct write at all" claim to the probe above
  (`vantage-faq/references/api-entity-tests.md`).

**The 30-minute check before A: table `message`, action `create_task`.** This is the one thing the skills
don't already show. The insert is checked in memory through a relation, for a task inserted
earlier in the same atomic run.
1. `table/message.yaml`: delete the three throws and the `create_task` exception line; add
   `create_task` to `table/todo_detail.yaml`'s exceptions.
2. `list_logs` is clean, and `explain_access` on `message` (app `nodo`, Marc's session) shows the
   `record` narrowing and no write checks.
3. `test_run tests/scenarios/task_form.yaml` is green. The create cases write "Task Created"
   into `message` with no exception on it.
4. Live: create a task as Marc on Office Design from the web page. The `mail_message` row is
   written.
5. Negative (`run_data_script` with app `nodo` and Marc's session): an insert into `message` on
   a task in a team-only project Marc isn't on is refused, while one on a task he reads is
   allowed. Through the API the same insert is refused naming `api/nodo.yaml#messages.deny`.
6. `access_test_run tests/access/chatter.yaml`: list the cases that flip. They should only be
   the "direct write" probes.

If step 3 fails (the in-memory check doesn't see the new task through the excepted root), keep
`create_task` on `message` and do A for the throw-only tables only (`task_user`, `task_tag`,
`tag`, `task_dependency`, `task_recurrence`: 36 lines, no relation involved).

**Step B, before the PR: one list of body-checked actions.** After A, exceptions remain only on
the raw-SQL roots. Put the union in one file and include it in each root:

```yaml
# lib/access/body_checked_actions.yaml: actions that check Odoo's rules in their own body
# (lib/task_access.rhai). A new such action is ONE line here.
- { type: action, name: save_task, when: 'session.uid != ()' }
- ...
- { type: action, name: sign_in }   # signed out; reads person, writes my default columns
```

`exceptions: !include ../lib/access/body_checked_actions.yaml` goes in `table/task.yaml`,
`todo.yaml`, `todo_detail.yaml`, `todo_text.yaml`, `project.yaml`, `activity.yaml`,
`mail_mail.yaml` and `datasource/odoo.yaml`. The union means every listed action lifts every
root, not only the roots it touches. That is acceptable: these bodies already lift
`todo_detail`, which covers every task, and they check access themselves. `sign_in` sits in
the shared list because a node takes one include. Its body is fixed code and reads no task
table. Check the load accepts a `.yaml` under `lib/` (it is not an inventory folder); if it
warns, use a top-level folder and record the choice in agents/README.md.

Result: a new task action is one line in one file, down from 3-16 lines in 3-16 files. Only
the include file and the roots remain to maintain.

**Step C, spike next (before P04/P05), table `task`, action `archive_task`: no exceptions at
all.** Make the task rule relation-only, so it runs in scenario tests and actions run under it:
- Add a query table `task_reader(task_id, user_id)`, a `postgres:` UNION ALL of
  `(task, 0)` for tasks of `employees`/`portal` projects (0 = everyone), `(task, member)` from
  `project_allowed_internal_users_rel`, `(task, user)` from `project_task_user_rel`, and
  `(task, user)` from `mail_followers` joined to `res_users`.
- `task` gets `references: readers: { table: task_reader, kind: has_many, foreign_key: task_id }`.
  The rule becomes `table.where("is_template", "is_not", true)`, the company condition, and for
  non-managers `table.where(|t| t.ref("readers").where("user_id", "in", [session.uid, 0]).exists())`.
- The spike must prove:
  1. `preview_query` as Marc shows one `EXISTS` over the UNION and returns the same ids (count and md5)
     as today's SQL for Mitchell, Marc and a non-project employee.
  2. In scenario tests the rule runs over `task_reader` fixture rows, and `archive_task` passes
     with no exception on `task`.
  3. A write is checked correctly: archiving a task Marc can't read is refused by the rule
     and not by `acc::` (remove the body check in the spike branch to see it). create_task's
     insert into a team-only project where the creator will become follower is not refused
     before the follower row exists. This is the likely blocker: if it is refused, create
     keeps an exception.
  4. The board and task page stay within their `perf_stats` budget. Postgres pushes the
     `task_id =` into each UNION branch.
  5. The company condition's "NULL or in my companies" has a `where` form
     (`"in"` doesn't match NULL). Otherwise keep one small `with_condition` for it, which
     brings back the scenario-test problem. Then test whether `company_ids` plus a sentinel
     value works.
- If it passes, `todo_detail` follows (its to-do half is "assignee or follower", the same
  readers), then `todo`, `todo_text`, `activity` and `mail_mail` narrow through `todo_detail`.
  The include file then keeps only actions that write other people's rows: the datasource
  `user_id` rule (assignees, their first columns) and `sign_in`. That is the whole-app #2 end
  state, at about 30 files (8 rules, a query table, fixtures, the include file, ~25 actions
  dropping now-redundant `acc::require_*` reads stays optional).

Write the outcome into FEEDBACK.md: rewrite its three entries "deny refuses the action too",
"every new action still needs its rule exceptions" and "an OR of two relation closures"
with what A/B solved and what C proved.

**Step C outcome (spike on `arch-07-task-rule`, 2026-12-02): FAILED, reverted.** The task rule
stays raw SQL with the shared list (`lib/access/body_checked_actions.yaml`, 55 lines, unchanged).
`todo_detail` and its children were not touched. Nothing is left on the branch but this note,
FEEDBACK.md and NOTES.md.

What was built: `table/task_reader.yaml`, a `postgres:` query table. The builder has no UNION,
and an `unnest` hides `user_id` from the pushdown, so it is a `project_task × res_users` join
on "open project, or team member, or assignee, or follower (by the user's partner)". Next to it
was `task_company_reader` for project managers. The task rule was
`table.where("is_template", "is_not", true)` plus
`t.ref("readers" | "company_readers").where("user_id", session.uid).exists()`. The write-only
throws moved to a second rule of their own (`write_uid`) carrying the shared list, so the
reading rule had no exceptions.

| # | must prove | result |
|---|---|---|
| 1 | same ids as today's rule | **passed**. Count and md5 of the ids equal (psql, plus `run_data_script` as Marc = 128): Mitchell as manager 136 `c91f0bbe…`, Mitchell as non-manager 136 (same), Marc (uid 5) 128 `3d427404…`, Monica Light (uid 6, company 1) 114 `35a7b7c9…`. `preview_query` shows one `EXISTS` over the join. |
| 2 | runs over fixture rows, no exception for archive_task | **passed for archive/unarchive** (`archive-and-unarchive` green with `task_reader` fixture rows). **Failed in `subtask-not-mine`**: the rule hides the R&D sub-task from the body, so Marc's archive succeeds on the parent alone instead of being refused whole. The P02 security outcome changes. |
| 3 | writes outside reach refused by the rule | **partly**. A live patch of a task Marc can't read is refused by the rule (`row isn't in this set`). But a patch of a task he CAN read fails live with `operator does not exist: text = boolean`: the write check runs `is_template IS DISTINCT FROM true` over untyped parameters. So archive_task itself would break live. |
| 4 | create_task into a team-only project | **failed, and wider than expected**: every insert is refused, live and in tests (`record does not belong to this set`). This includes Marc into the portal project Office Design and Mitchell into R&D, where he is a member. The insert check reads the relation for a row not yet in `project_task`. In tests the query table is fixture-only and never has the new id. The project-membership path doesn't help: the reader rows are keyed by task. |
| 5 | performance | **passed on SQL** (NOTES.md): 0.40 ms against 0.16 ms today for Marc's whole list, with `task_id`/`user_id` pushed into the join. Pages weren't profiled because 3 and 4 failed first. |
| 6 | company "NULL or mine" without raw SQL, from session `company_ids` | **failed**. A relation's `where` takes eq/is/is_not only. `in` is refused on an `expr:` column (`coalesce(company_id, 0)`). `in` on `company_id` misses NULL. It worked only by reading `res_company_users_rel` live inside the query table, which goes against the "rules read the session only" decision (2026-12-02). |

Why it can't be done today: the rule language can't say "this OR that" outside raw SQL. The one
way around it (a query table holding the OR) is checked on insert against data the insert hasn't
written yet. Every task-creating action would keep its exception, and the bodies that refuse over
hidden sub-tasks would need new unnarrowed counts. What the next attempt needs from Vantage is in
FEEDBACK.md: `in` in relation wheres and on `expr:` columns, insert checks after the atomic block,
and typed write-check parameters. Revisit when those land. Until then Step B's one shared list
is the end state, and the whole-app #2 "include file of only other-people writers" isn't
reachable.

### 2. save_todo keeps the copy `wr::fields` came from

**Places.** `lib/task/write.rhai:56-161` (`fields`: name, priority, deadline, assignees, tags,
description with its version) is a lift of `action/save_todo.yaml:59-173`. save_todo still has
the original: name/priority/deadline appliers 59-90, assignees 92-114, tag diff 125-148,
description guard and version 150-173. Only the company check on new assignees
(`write.rhai:91-97`) is task-specific.

**Fix.** Move `deadline_input`, `fields` and `fields_changed` to a model-neutral
`lib/record_fields.rhai` (`rf::`). Add `ctx.check_company` (true for tasks) and return
`text` (description + html_field_history) apart from `patch`, so save_todo writes it to
`todo_text`. save_todo, save_task and create_task call `rf::fields`. Keep `apply_links`,
which writes through `w`, in `lib/task/write.rhai`. multi_edit (`action/multi_edit.yaml:55,106`)
can follow when it is next edited. Check: `todo_form.yaml`, `task_form.yaml`,
`project_board.yaml` green, with unchanged write lines.

### 3. Five `user_notification` builders

**Places.** Same 12 fields (`model`, `res_id`, `message_type: "user_notification"`,
`subtype_id: 2`, `is_internal`, `email_layout_xmlid`, `author_id`, `email_from`, `reply_to`,
`record_company_id`, `email_add_signature`, `message_id`, `date`), with only the body differing:
`lib/odoo_mail.rhai:68` `assigned`, `:230` `transferred` (P02), `:371` `invite`, `:480`
`activity_assigned`, `lib/convert.rhai:138` `converted_notice`. P03 (stage/rating notices) and
P05 (project chatter) add more.

**Fix.** `m::user_notice(model, res_id, body, layout, author, at)` in `lib/odoo_mail.rhai`;
the five become one-liners over it. `project_link` (`odoo_mail.rhai:226`) becomes
`record_link(model, id, label)` for P05's project links.

### 4. `rec::handles`, a third handle map

**Places.** `lib/mail/records.rhai:9` builds `#{ messages, notifications, message_partners,
followers, follower_subtypes, activities }`. These are `nt::handles`' keys
(`lib/mail/notify.rhai:21`) plus `activities`, in a different argument order (notifications
before message_partners). Callers: `action/delete_todo.yaml:23`, `action/delete_task.yaml:37`.

**Fix.** `rec::delete_mail(mail, activities, model, res_id)` taking nt's `mail` map. Delete
`rec::handles`. Both actions build `mail` with `nt::handles` as every other writer does.

### 5. `cv::pickable` is "may I use this project", in the conversion lib

**Places.** `lib/convert.rhai:11`, called from `action/convert_to_task.yaml:61`,
`quick_add_task.yaml:42`, `toggle_favorite.yaml:21`, `create_task.yaml:48` (P02) and
`lib/task/move.rhai:59` (P02). It uses two refusal texts: "That project can't be picked" and
"Pick a project you can see". P01 #13 said to move it "cheap enough in this PR"; P02 added two callers.

**Fix.** `lib/project.rhai` `usable(project, person)` and `require_usable(project, person)`
with one text. Five call sites. Update the scenario that asserts the old text.

### 6. The task-action preamble, six copies

**Places.** "Signed in; `table("task").get(row.id)`; `t == () || t.project_id == ()` → 'You
can't open this task'; author; `acc::require_task_write`": `action/archive_task.yaml:14-19`,
`unarchive_task.yaml:15-20`, `duplicate_task.yaml:20-26`, `delete_task.yaml:17-22`,
`save_task.yaml:41-49`, and with `can_read_task` `task_description_version.yaml:16-21`. The
`t == ()` line repeats `lib/task_access.rhai:150`.

**Fix.** `acc::task_to_change(tasks, assignees, followers, people, row, uid)` →
`#{ tid, t, author }` and `acc::task_to_read(...)`, each refusing in the current words. One line
per action. Combined with #1 Step C, these may later shrink to the rule alone.

### 7. TaskMenu re-renders TodoMenu

**Places.** `web/nodo/src/components/task/TaskMenu.tsx:35-83` and
`components/form/TodoMenu.tsx:52-106`: the same phone sheet (Dialog, `min-h-12` rows, Cancel)
and the same desktop dropdown. Only the entries, the trigger variant and the align differ.
The `Entry` type is declared twice (`TaskMenu.tsx:22`, `TodoMenu.tsx:21`).

**Fix.** `components/ActionMenu.tsx`: `<ActionMenu label entries phone align variant
defaultOpen>` and `MenuPreview`, with one `MenuEntry` type. TodoMenu and TaskMenu keep only
their entry builders (`entries`, `taskMenuEntries`). The card menus (P01 #8, `useCardMenu`)
render through it in P04.

### 8. Version history twice on the client

**Places.** `components/TodoPanel.tsx:350-378` and `components/task/TaskForm.tsx:233-258`:
the open/list/first-version/loadVersion code is the same except for the run
(`description_version` vs `task_description_version`).

**Fix.** `lib/useVersionHistory.ts`: `useVersionHistory(start: (args) => Run)` →
`{ open, list, openHistory, loadVersion, close }`. Both forms pass
`(a) => model.$run.<action>.start(a)`.

### 9. delete_task reads `attachment` for each task

**Places.** `action/delete_task.yaml:33` counts `attachment` rows per task, while every task
row already carries `has_files` (`table/task.yaml:192`). That read is also why delete_task is
excepted on `attachment`.

**Fix.** `if x.has_files == true { fail(...) }`. Drop delete_task from
`table/attachment.yaml`'s exceptions. delete_todo reads `todo` rows, so it keeps its count.

### 10. Trivia

- `write_uid` is set by hand, although `table/task.yaml:273-281` (normalise) stamps it on every
  session write: `archive_task.yaml:21,26`, `unarchive_task.yaml:22,29`, `save_task.yaml:138`,
  `lib/task/move.rhai:214`. Drop them, or comment once in the hook why they stay.
- `action/create_task.yaml:71` `let ch = mv::customer_change(...)` is called only for its
  refusals. Name it `mv::check_customer` or comment it.
- The time-lock sentence appears twice: `lib/task/move.rhai:19` and
  `web/nodo/src/lib/taskForm.ts:70`. Add a comment pointing at each other.

### Done before the PR (implementer, 2026-12-02)

- **#1 Step B done; Step A not done (the user kept the write-only table rules).**
  `lib/access/body_checked_actions.yaml` (55 actions, `sign_in` included) is the `exceptions:` of
  every raw-SQL root through `exceptions: !include ../lib/access/body_checked_actions.yaml`:
  `table/task.yaml`, `todo.yaml`, `todo_detail.yaml`, `todo_text.yaml`, `project.yaml`,
  `activity.yaml`, `mail_mail.yaml`, `datasource/odoo.yaml`, and the new partner rule (below).
  The loader accepts a `.yaml` under `lib/` (no warning; scenario tests, the strict CLI and
  access tests load it). Exception lines: 307 in 24 files before, 226 after (55 of them in the
  one list; the 135 per-root lines are gone). Tables whose rule only throws keep their own
  action lists. Access tests: same outcomes (225 green, 3 new partner reads).
- **#2 done.** `lib/record_fields.rhai` (`rf::deadline_input`, `rf::fields` with
  `title_refusal`, `check_company`, `text_row`, returning `text` apart from `patch`,
  `rf::fields_changed`); save_todo, save_task and create_task call it; `apply_links` stays in
  lib/task/write.rhai. form.yaml, task_form.yaml, project_board.yaml green, write lines unchanged.
- **#3 done.** `m::user_notice(model, res_id, body, layout, author, at)`; assigned,
  transferred, invite, activity_assigned and `cv::converted_notice` are built on it;
  `project_link` is `m::record_link(model, id, label)`.
- **#4 done.** `rec::delete_mail(mail, activities, model, res_id)` takes nt's map;
  `rec::handles` deleted; delete_todo and delete_task build `mail` with `nt::handles`.
- **#5 done.** `lib/project.rhai` `prj::usable` / `prj::require_usable` ("Pick a project you
  can see"), five call sites; `cv::pickable` deleted; convert_nodo.yaml's four refusals updated.
- **#6 done.** `acc::task_to_change(...)` / `acc::task_to_read(...)` → `#{ tid, t, author }`
  in save_task, duplicate_task, archive_task, unarchive_task, delete_task,
  task_description_version.
- **#7 done.** `components/ActionMenu.tsx` (`ActionMenu`, `MenuPreview`, one `MenuEntry`);
  TodoMenu and TaskMenu keep only their entry builders.
- **#8 done.** `lib/useVersionHistory.ts` used by TodoPanel and TaskForm.
- **#9 done.** delete_task checks `has_files`; its exception on `attachment` is gone; the
  scenario sets `has_files`.
- **#10 done.** Hand-set `write_uid` dropped in archive/unarchive and the sub-task carry (the
  hook stamps it); save_task keeps one with a comment (a links-only save still writes the row);
  create_task calls `mv::customer_change` for its refusals with a comment; the time-lock
  sentence points at its twin on both sides.
- Security review (same branch): the partner table follows Odoo's partner rule (no company or
  one of my companies; `customers` no longer lists other companies' contacts); delete,
  duplicate, archive and Undo check every sub-task they carry with `acc::require_subtasks_change`
  (scenario `subtask-not-mine`).

---

## Later

### 11. Three sub-task walkers (P08)

`action/delete_task.yaml:25-30` (every descendant, breadth-first), `lib/task/move.rhai:233-241`
`shown_under` (display_in_project false, any state; used by archive/unarchive, which import
move.rhai only for it) and `lib/task/copy.rhai:82-87` (active children). The filters differ on
purpose (Q-F4). When P08 adds sub-tasks, create `lib/task/tree.rhai` with
`descendants(tasks, tid, filter)` and the three filters named.

### 12. The deadline label, 4 copies (blocked)

`action/save_task.yaml:89-99`, `save_todo.yaml:67-76`, `set_deadline.yaml:~22-28`,
`multi_edit.yaml:~74-80` each build the same closure over `table("deadline_label", …)`.
FEEDBACK.md (P02, "A closure can't carry table() into a lib helper") explains why it can't
move into a lib. Revisit when Vantage answers that entry; until then, keep them identical.

### 13. TaskForm.tsx is 752 lines (P08)

New-task and existing-task paths, the ⋮ handlers (`TaskForm.tsx:260-320`) and the two frames
live in one component. With #8 done, move the ⋮ handlers into `useTaskActions(ref, panel)`.
When P08 adds the sub-task form, split `NewTaskForm` from `TaskForm`.

### 14. Two keys per rel table in the deletes (P04)

`delete_todo.yaml:24-25` deletes through `todo_tag` / `todo_user`, and `delete_task.yaml:45-46`
through `task_tag` / `task_user`, over the same `project_task_project_tags_rel` /
`project_task_user_rel`. When P04 shows both kinds together, decide whether one key per rel
table can serve both (after #1 Step A neither carries a rule of its own), and share
`rec::delete_links`.

### Also noted, no change

- `nt::handles` + `wr::handles` (11 tables) + `mv::with_sales` are built in 6 actions
  (`create_task.yaml:85-86`, `duplicate_task.yaml:30-31`, `save_task.yaml:56-58`,
  `move_task.yaml:45`, `quick_add_task.yaml:81`, `set_task_state.yaml:40`). A lib can't call
  `table()`, so two lines per action is the floor.
- The new `customers` entity (`api/nodo.yaml:73-80`) over `partner` with `allow: { actions: [] }`
  on the table is the right shape for CRM's contact pickers later.
