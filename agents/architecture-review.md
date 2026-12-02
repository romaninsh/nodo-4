# Architecture review: the whole To-do app before Project (2026-12-02)

Scope: all 10 chunks on branch `arch-01-shared` (from part-10-colour, a9f73de): `table/` (43
files), `action/` (54), `lib/` (9), `api/todo.yaml`, `datasource/`, `application.yaml`,
`tests/` (17 scenario files, 13 access files, 10 fixtures), `web/todo/src` (~120 files), plus
`page/` and `menu/`. Every count below is from `grep` on this branch. Line numbers are where
each copy starts.

Next areas: Project (projects, tasks, stages, the full task form), then CRM, then a customer
portal (agents/README.md, Decisions).

## Summary

| # | finding | places | fix | files | when |
|---|---|---|---|---|---|
| 1 | The task-readable SQL is copied into 12 table rules, and the group-membership CTE into 15 places | 12 + 15 | relation rules through one `record` reference; group and company facts in the session | ~16 | done (PR D) |
| 2 | 232 rule-exception lines in 20 files; each new write action has to be added to up to 10 tables | 20 files | first cut them with #1; then a relation-based to-do rule and API `deny:` for direct writes | spike, then ~30 | spike now, redesign with Project |
| 3 | "I am an assignee" check copied into 20 actions; chatter access preamble into 15; "message is on this record" into 9 | 44 sites | `lib/task_access.rhai` helpers taking table handles | ~37 | now (PR B) |
| 4 | Follower subscribe written out 15 times in 13 actions; "first column or default columns" 10 times; assign notice 6 times | 31 sites | `lib/mail/followers.rhai`, `lib/task/assignees.rhai` | ~18 | now (PR C) |
| 5 | Odoo colour palette in 3 places (4 with the names), two colour pickers, 0-11 range checked by hand 4 times plus `random_int(1, 11)` 6 times | 17 sites | one `palette.ts`, one `ColorGrid`, the range in the table hooks | ~14 | now (PR A + B) |
| 6 | Priority stars drawn 7 times; colleague filter 5 times in the web and 2 in lib; CLOSED states 3 times | 15 sites | `PriorityStars`, `lib/people.ts`, `lib/task.ts` | ~13 | now (PR A) |
| 7 | 14 tables have no admin page (all of chunk 09's); the menu is 27 flat entries; web routes sit at `/` | 14 + 1 + 7 | admin pages, menu sections, `/todo/...` routes | ~22 | now (PR E) |
| 8 | Chatter is tied to `project.task` and to two record tables (`todo_detail` for chatter, `todo` for files and activities) | 12 lib + 68 action sites | `(model, res_id)` everywhere; one record table per model | large | with Project (project.project chatter) |
| 9 | `is_tag_manager` means "project manager" | 8 files | rename to `is_project_manager` | 8 (in PR D) | now |
| 10 | The to-do panel and the task page each hold the same form state logic; save_todo and save_task repeat the tag, assignee and deadline-label blocks | 2 web + 4 actions | `useRecordForm` hook; `lib/task/write.rhai` | ~8 | with Project's full task form |
| 11 | `lib/board.rhai` and `lib/odoo_mail.rhai` mix areas (task field tracking, people, personal stages, activities, mail) | 2 libs, ~45 importers | split into `lib/mail/`, `lib/task/`, `lib/todo/`, `lib/people.rhai` | ~45 | with Project, one module at a time |
| 12 | Fixtures repeat people (9 of 10), personal stages (8), subtypes (4); convert.yaml repeats project_tasks.yaml refusals | 10 fixtures, 2 scenarios | a `base` fixture in a fixtures list; fold convert.yaml in | ~12 | with Project's first scenario |
| 13 | One API and one web app named `todo` will serve Project and CRM; the portal needs its own | api, web, Dockerfile, 3 workflows | the user decides on the name; portal = `api/portal.yaml` + `web/portal/` | 5 to ~130 | decision now, rename later |

What already holds and needs nothing: the email path (`lib/email.rhai:30` `record_link(model,
res_id)`, `:35` `record_kind(model)`, `send_email` reads `message.model`) is model-neutral; the
tracking writer (`lib/board.rhai` `apply_*` + `lib/odoo_mail.rhai:143` `tracking`) is shared by
save_todo, save_task, multi_edit, rename, set_deadline, set_priority, toggle_done and
convert_to_task; TaskPage already reuses the form's field components (`ChipFields`,
`DeadlineField`, `DescriptionEditor`, `Stars`, `SaveChangesPrompt`, `Chatter`).

---

## Fix now, before Project

### 1. The task-readable SQL is copied into 12 table rules (priority 1)

**Places.** The same ~1.4 kB `with_condition(sql::expr(...))` with 7 `session.uid`
parameters: `table/todo_detail.yaml:72`, `table/task.yaml:100` (task-only variant),
`table/message.yaml:53`, `table/chatter_message.yaml`, `table/message_partner.yaml`,
`table/message_attachment.yaml`, `table/follower.yaml`, `table/follower_subtype.yaml`,
`table/notification.yaml`, `table/reaction.yaml`, `table/bookmark.yaml`,
`table/attachment.yaml` (each at its `invariants:` block). FEEDBACK.md:173 records it as a
Vantage gap ("rule scripts can't import lib/").

The recursive group-membership CTE (`group_project_manager` / `group_project_user` through
`res_groups_implied_rel`) appears 15 times: the 12 rules above, `table/task.yaml:88`
(`can_edit`), `table/person.yaml` (3 times, the `is_tag_manager` and `is_project_user`
columns) and `table/project.yaml`.

**What Vantage already has.** `vantage-faq/references/relation-rules.md` and
`vantage-queries/references/multi-tenant.md` ("Rows of records I'm on"): a rule can narrow
through a relation, `table.where(|t| t.ref("record").exists())`, and **the related table's
own rule applies inside the subquery**. So the SQL can live in one table and the others reach
it through a reference. The FEEDBACK entry is half right: rule scripts can't import, but they
don't need to.

**Fix.**
- `todo_detail` (to be renamed `task_record` in #8) keeps the one copy of the SQL.
- `message`, `chatter_message`, `follower`, `attachment`: add
  `references: record: { table: todo_detail, kind: has_one, foreign_key: res_id }`, and make
  the rule `table.where("model", "project.task"); table.where(|t| t.ref("record").exists());`
  (the model condition stays because `res_id` is polymorphic).
- `message_partner`, `notification`, `reaction`, `bookmark`, `message_attachment`: a
  `message` reference, rule `table.where(|t| t.ref("message").exists())` (the chain ends at
  `todo_detail`, whose rule uses no relation, so there is no cycle: multi-tenant.md "What a
  script can't do").
- `follower_subtype`: through `follower`.
- `task`: keeps a task-only copy (a rule can't reach its own table), or becomes the one copy
  and `todo_detail` keeps only its to-do half plus `OR id IN (SELECT ...)` over tasks. Pick
  whichever reads better in `preview_query`.
- Shrink the remaining SQL: add `partner_id`, `company_ids`, `is_project_manager` and
  `is_project_user` to `application.yaml` `session.fields` and set them in
  `action/sign_in.yaml`. The rule then branches in Rhai
  (`if session.is_project_manager == true { ... }`) and the CTE goes from every rule.
  **Question for the user:** a group change then takes effect at the next sign-in. Odoo
  applies it on the next request. Is that acceptable?
- FEEDBACK.md:173: rewrite as "solved with relation rules"; keep the part that is still true
  (an OR of two relation closures isn't possible, so `todo_detail` keeps raw SQL and can't
  run in scenario tests).

**Check before the PR (spike, 1 table).** On `message`: `preview_query` as Marc shows
`EXISTS (... project_task ...)` with todo_detail's condition inside; `access_test_run
tests/access/chatter.yaml` is still green; the chatter page still loads in under its budget
(`perf_stats`; the subquery nests one level deeper).

**Effort.** 11 table files, application.yaml, sign_in.yaml, FEEDBACK.md: 14, plus #9 (8).

### 2. 232 exception lines; every new action goes into up to 10 tables (priority 1, spike now)

**Places.** `{ type: action, name: ... }` lines: `datasource/odoo.yaml:35-87` (41),
`table/todo.yaml` (39), `table/message.yaml:61-92` (28), `table/follower.yaml` (27),
`table/follower_subtype.yaml` (18), `table/notification.yaml` (17),
`table/todo_detail.yaml` (15), `table/message_partner.yaml` (13), `table/tag.yaml` (9),
`table/activity.yaml` (7), `table/todo_text.yaml` (5), and 9 more files with 1-3 lines each.
save_task and convert_to_task are each listed in 10 files, save_todo, create_todo and
delete_todo in 9, and 8 more actions in 8. A Project action that writes a task, its assignees,
followers and a message has to be added in the same ~8 places, and a table missed there only
shows up at run time.

**Why they exist.** FEEDBACK.md:3: the raw-SQL rules can't run in scenario tests, so every
action lifts them and checks access by hand (finding 3). `relation-rules.md` says not to do
this: "Don't add a rule exception ... to get scenario tests past it."

**Fix, in two steps.**
1. Now: #1 already removes the need to repeat an exception on the chatter children, because
   they inherit through `record`/`message`. An exception is still needed wherever a body
   writes a row the session couldn't write itself.
2. With Project (spike now, 1 table and 1 action): write the to-do rule as relations, so it
   runs in memory:
   `table.where("project_id", "is", null()); table.where("parent_id", "is", null());
   table.where(|t| t.ref("my_assignment").exists())`. `my_assignment` is a new key over
   `project_task_user_rel` with rule `user_id = session.uid` and no relation, which avoids
   the todo ↔ todo_user cycle that multi-tenant.md:394 warns about. Then `todo_user` narrows
   by `t.ref("todo").exists()`.

   Move "writes go through actions only" from rule `before_*` throws to the API
   (`deny: [insert, update, delete]` on every entity in `api/todo.yaml`). The API is the only
   way in that has a session, and an entity-level deny is one line per entity.

   The board actions (toggle_done, set_priority, set_color, rename, set_deadline, archive,
   unarchive, move_card, description_version) then need neither an exception nor the hand
   check: the rule refuses a to-do I'm not on. The spike: `set_color` with no exception,
   `colour.yaml` green, and `tests/access/board_actions.yaml` still refusing Marc on
   Mitchell's to-do.

**Effort.** Step 2 is ~30 files (rules, the API file, ~20 actions losing the guard), so it
runs as its own PR at the start of Project, only if the spike passes.

### 3. Hand-copied guards in 44 places (priority 2, PR B)

**Places.**
- "I am an assignee of this to-do", `table("todo_user").where("task_id", tid).where("user_id",
  me).count() == 0 { fail("You are not on this to-do") }`, in 20 actions:
  set_deadline.yaml:17, delete_todo.yaml:17, archive.yaml:15, schedule_activity.yaml:31,
  set_priority.yaml:23, description_version.yaml:19, set_color.yaml:17, unarchive.yaml:15,
  cancel_activity.yaml:15, edit_activity.yaml:25, rename.yaml:16, restore_activity.yaml:18,
  mark_activity_done.yaml:22, toggle_done.yaml:17, delete_attachment.yaml:17, and in a
  variant form in duplicate.yaml:17, save_todo.yaml:40, move_card.yaml:21,
  convert_to_task.yaml:41, send_again.yaml:19. Most carry a second line for "is it a
  to-do" (`schedule_activity.yaml:33`, `cancel_activity.yaml:17`, ...).
- The chatter access preamble (person, record, assignee, follower, then `chatter_level` or
  `chatter_may`), 4-5 lines in 15 actions: chatter_level in mark_read.yaml:21,
  toggle_bookmark.yaml:20, send_again.yaml:24, unfollow.yaml:20, react.yaml:21,
  mark_unread.yaml:22, post_message.yaml:30; chatter_may in add_followers.yaml:28,
  delete_message.yaml:24, edit_message.yaml:26, pin_message.yaml:22, unpin_message.yaml:19,
  remove_follower.yaml:22, follow.yaml:20, set_follower_subtypes.yaml:24. Each copy has
  `"project.task"` written into it.
- "The message is on this record" (`msg.model != "project.task" || res_id != tid`) in 9:
  mark_read.yaml:26, toggle_bookmark.yaml:25, delete_message.yaml:30, unpin_message.yaml:23,
  edit_message.yaml:32, send_again.yaml:29, react.yaml:26, mark_unread.yaml:27,
  pin_message.yaml:26.

**Fix.** In `lib/task_access.rhai` (helpers get table handles, `vantage-rhai` "Where import
works"):
- `require_on_todo(assignees, todos, tid, uid)`: throws "You are not on this to-do" or "Only
  to-dos ...". One line per action.
- `chatter_context(records, assignees, followers, people, model, res_id, uid)` returns
  `#{ t, person, assignee, follower }`.
- `require_chatter(ctx, need)`: `need` is `"see"`, `"read"` or `"write"`; it throws the
  current refusal texts.
- `message_on(messages, mid, model, res_id)`: returns the message or throws "That message
  isn't on this to-do".

If step 2 of #2 lands, most `require_on_todo` lines go. They are one line each, so this PR is
not wasted work.

**Effort.** lib/task_access.rhai plus 35 action files (the three lists overlap). No test
changes: the refusal texts stay word for word.

### 4. Follower, first-column and notice writers copied (priority 2, PR C)

**Places.**
- Subscribe a partner (check, insert follower, insert follower_subtype), 15 copies in 13
  actions: follow.yaml:25, create_todo_from_anywhere.yaml:66, schedule_activity.yaml:91,
  backfill_created.yaml:34, save_todo.yaml:200, multi_edit.yaml:146, quick_add.yaml:116,
  duplicate.yaml:83, edit_activity.yaml:92, save_task.yaml:177, add_followers.yaml:52,
  create_todo.yaml:118, convert_to_task.yaml:151/205/250. The subtype choice differs:
  subtype 1 in most, `m::default_subtypes` in schedule_activity and edit_activity. That is
  Odoo's own difference (message_subscribe with or without subtypes), so make it a parameter.
- "My first column, or create my default columns": create_todo.yaml:92-101,
  save_todo.yaml:190-198, save_task.yaml:167-175, quick_add.yaml:87, multi_edit.yaml:135,
  create_todo_from_anywhere.yaml:55, convert_to_task.yaml:142, and duplicate.yaml:62-74,
  which also writes `b::first_stage` out again inline. Plus ensure_my_columns.yaml:16 and
  sign_in.yaml:26-30.
- "Assigned to you" notice (message, message_partner, inbox notification): save_todo.yaml:224,
  multi_edit.yaml:153, quick_add.yaml:124, save_task.yaml:194, create_todo.yaml:126,
  convert_to_task.yaml:166; the activity version in schedule_activity.yaml:100,
  edit_activity.yaml:103, mark_activity_done.yaml:50.

**Fix.** New `lib/mail/followers.rhai`: `subscribe(followers, follower_subtypes, model,
res_id, partner_ids, subtype_ids)`, idempotent. `lib/mail/notify.rhai`:
`notify_inbox(messages, recipients, notifications, msg, users, author)`.
`lib/task/assignees.rhai`: `first_column(stages, uid, at)` (finds the first column, creates
the defaults when there is none) and `add_assignee(...)`, which does the column, the
assignee row and the follower. All of them take `model` from the start, so the CRM can call
them with `crm.lead`.

**Effort.** 3 new lib files plus ~15 actions. Scenarios must stay green unchanged: they
assert the rows, and this changes no rows.

### 5. Colour: one palette, one picker, one range (priority 2, PR A and PR B)

**Places.**
- Palette hexes: `web/todo/src/lib/cardColors.ts:7-20` (names and hex),
  `lib/format.ts:64-76` (`TAG_DOTS`, the same hexes as Tailwind classes), `lib/calendar.ts:119-121`
  (`PALETTE`, whose first 12 entries are the same hexes). `lib/format.ts:47-59` (`TAG_COLORS`)
  holds the Tailwind chip classes for the same 12 colours.
- Names: `cardColors.ts:8-19` and `lib/tags.ts:21` (`COLOR_NAMES`). They already disagree:
  "No color" in one, "No colour" in the other, both visible to users.
- Two pickers: `components/ColorGrid.tsx:27` (card colour; keyboard grid, menu and sheet
  variants) and `components/tags/TagColorPopover.tsx:11` (tag colour; 11 dots, "Hide on
  cards"). Same swatches, same radio behaviour; only ColorGrid has arrow keys.
- Range 0-11 by hand: `action/set_color.yaml:13`, `action/set_tag_color.yaml:18`,
  `table/tag.yaml:91` (hook), `lib/tags.rhai:40` (1-11, new tags), `web lib/cardColors.ts:24`.
  A random new-tag colour, `random_int(1, 11)`, in save_todo.yaml:207, quick_add.yaml:106,
  save_task.yaml:182, create_todo.yaml:109, multi_edit.yaml:166, convert_to_task.yaml:158.

**Fix.**
- Web (PR A): `lib/palette.ts` exports `ODOO_COLORS` (value, name, hex, chip classes) and
  `colorValue`. `cardColors.ts`, `format.ts` (tagClass, tagDot), `tags.ts` (COLOR_NAMES) and
  `calendar.ts` (the first 12 PALETTE entries) read from it. `TagColorPopover` renders
  `<ColorGrid variant="popover" from={1}>` plus its own checkbox. One spelling of "No colour"
  everywhere (ask the user: Odoo says "No color").
- Server (PR B): the range lives in table hooks only. Add `validate:` on `table/todo.yaml`
  and `table/task.yaml` (`color` 0-11), and delete the checks in set_color.yaml:13 and
  set_tag_color.yaml:18 (the tag hook already refuses). `lib/tags.rhai` `create` picks the
  random colour when it gets `()`, so the 6 `random_int` calls go (PR C, in files it touches
  anyway).

**Effort.** Web: 8 files plus 1 test. Server: 3 files in PR B, 1 lib + 6 actions in PR C.

### 6. Small web duplicates the task form will copy again (priority 3, PR A)

- **Priority stars**, 7 copies: `components/form/TitleRow.tsx:6` (`Stars`),
  `calendar/QuickEditForm.tsx:150`, `TodoCard.tsx:383`, `pages/TodoList.tsx:584`,
  `calendar/QuickCreateDialog.tsx:124`, `QuickAdd.tsx:128`, `calendar/PhoneDayList.tsx:142`.
  Fix: `components/PriorityStars.tsx` (interactive and read-only, size prop). 8 files.
- **"Colleagues"** (active, internal, regular), 5 copies in the web:
  `TodoPanel.tsx:217`, `chatter/Chatter.tsx:83`, `lib/useBoardData.ts:70`,
  `pages/CalendarPage.tsx:110`, `pages/TaskPage.tsx:84`. On the server the same rule is in
  `lib/odoo_mail.rhai:220` (`colleague`) and `lib/board.rhai:55` (`assignable`). Fix:
  `lib/people.ts` `isColleague` / `colleagueOptions`, and one Rhai function in #11. 6 files.
- **Closed states** `["1_done", "1_canceled"]`: `TodoCard.tsx:54`, `lib/filters.ts:100`,
  `lib/calendar.ts:162`. Fix: export from `lib/task.ts` next to the state labels. 3 files.
- Phone breakpoints: `useMedia("(max-width: 767px)")` 8 times, `559px` twice
  (`TodoPanel.tsx:164`, `TaskPage.tsx:41`). A `useIsPhone()` is nice to have, not needed:
  leave it.

### 7. Admin pages, menu and routes (priority 3, PR E)

- **Admin pages missing** (vantage-rebuild ground rule: plain pages over every table, every
  action reachable from a form). No page for `task`, `project`, `task_user`, `task_tag`,
  `sale_line`, `mail_template`, `email_out`, `action_log`, `mail_mail`, `company`,
  `chatter_message`, `todo_text`, `deadline_label`, `local_today` (the last two are query
  tables; one page each is enough). So `save_task`, `convert_to_task` and `send_again`
  can't be reached from the desktop. Fix: 10-12 binder pages (8 lines each, like
  `page/messages.yaml`); `row_actions` on the task page.
- **Menu**: `menu/left.yaml` is 27 flat entries. The schema has `MenuSection` with
  `children`. Fix: sections To-do, Project, Discuss (mail tables), People, System. Project
  and CRM each add 10+ tables. 1 file.
- **Web routes** are To-do's at the root: `/`, `/list`, `/calendar`, `/activity`,
  `/todo/:id`, `/task/:id` (`App.tsx:39-52`, `pages/Shell.tsx:32-36`). Project wants
  `/project/...`. Fix: `/todo`, `/todo/list`, ...; `/` redirects to the last area; Shell
  gets an area switcher slot. Hard-coded paths: `TodoPanel.tsx` (3), `Shell.tsx` (3),
  `TaskPage.tsx` (2), `activities/ActivityHub.tsx`, `activities/live.tsx`,
  `pages/ChatterGallery.tsx`. 7 files.

### 9. `is_tag_manager` means "project manager" (priority 3, in PR D)

`table/person.yaml:22` (label "Project manager"), used as the project manager by
`lib/task_access.rhai:23`, `lib/convert.rhai:14`, and as tag manager by set_tag_color.yaml:20,
delete_tag.yaml:19, rename_tag.yaml:21, `web .../tags/TagsProvider.tsx:22`; also in
tests/scenarios/tags.yaml and fixtures convert.json, task_chatter.json and tags.json. Project's
rules all use this flag. Rename it to `is_project_manager` now, together with the session
fields of #1. 8-10 files.

---

## Fix when Project needs it

### 8. Chatter tied to project.task and to two record tables (priority 1 within Project)

- `"project.task"` is hard-coded in `lib/odoo_mail.rhai` at lines 31, 45, 65, 157, 200, 318,
  342, 362, 371, 380, 464, 519; in `lib/convert.rhai:130,154`; 68 times in 32 action files;
  and in every chatter rule (`model = 'project.task'`). Project's projects have their own
  chatter (`project.project`), and CRM has `crm.lead`.
- Chatter actions are row actions on `todo_detail` (15: add_followers ... unpin_message),
  while file removal and activities are row actions on `todo` (delete_attachment and the 5
  activity actions). `web/.../chatter/Chatter.tsx:180-190` switches between
  `db.todo_detail` and `db.todos` by action name and refuses files and activities on tasks
  ("come with the Project area"). Chatter queries filter on `res_id` only (`Chatter.tsx:59,
  77, 81, 90, 91`) and rely on the table rule to add the model.
- Fix: every `m::*` message builder takes `(model, res_id)`. Chatter actions become one set
  on one record table per model (rename `todo_detail` to `task_record`; add `project_record`
  for projects). The activity and attachment actions move from `todo` to the record table.
  The `Chatter` component takes `{ model, resId, entity }` instead of `todoId`. Do it in the
  first Project PR that shows a project's chatter. Large: ~45 files, so split it into lib,
  actions and web.

### 2b. The rule redesign (exceptions away): see #2 step 2. First PR of Project, if the spike passes.

### 10. To-do panel vs task page; save_todo vs save_task (priority 2 within Project)

- `web/.../TodoPanel.tsx` and `pages/TaskPage.tsx:47-149` both hold
  edits/echo/save-state/flush, Ctrl/Alt+S and Alt+J, `beforeunload`, `useBlocker` and the
  Save prompt (~90 lines each). Fix: `lib/useRecordForm.ts` (values, dirty, flush(run),
  discard, prompt) used by both and by the full task form.
- Server: the deadline label closure (`table("deadline_label", ...)`) is copied in
  save_todo.yaml:67, save_task.yaml:55, set_deadline.yaml:21, multi_edit.yaml:71. The tag
  link add/remove block in save_todo.yaml and save_task.yaml:180-190. Fix:
  `lib/task/write.rhai` (`deadline_change(labels, ...)` taking the query table result,
  `apply_tags(links, tags, tid, add, remove, create, lang)`). The full task form adds stage,
  project, customer, milestone and the rest of Odoo's tracked fields, so make the tracked-field
  list (sequence, label) a map per model in that file, not `seq: 10`/`11` literals as in
  convert_to_task.yaml:236-237.

### 11. `lib/` organised by chunk, not by Odoo model (priority 2 within Project)

`lib/board.rhai` holds project.task field tracking (`apply_*`, :12-104), people (`assignable`,
`person_name`), activity types (:246-291) and board ordering. `lib/odoo_mail.rhai` holds
personal stages (`default_stages`, :538), people (`colleague`, :220) and date formatting
next to the mail builders. Fix: `lib/mail/` (messages, tracking, followers, notify),
`lib/task/` (fields, assignees, write, access), `lib/todo/` (board, quick_add),
`lib/people.rhai`, `lib/activity.rhai`. Move one module per PR as each area touches it.
`import "mail/messages"` works (vantage-rhai). About 45 importers, so not in one go.

### 12. Fixtures and scenarios (priority 3)

- `partner` and `person` rows are in 9 of 10 fixtures, `personal_stage` in 8, `subtype` in 4
  (24 rows in convert.json and task_chatter.json), `company` in 3. A scenario's `fixtures:`
  takes a list (scenario-tests.md:69). Fix: `tests/fixtures/base.json` (people, partners,
  companies, subtypes, activity types, everyone's 7 columns) and per-scenario fixtures with
  only their records. Do it when the first Project scenario needs people and tasks, and
  move the existing fixtures over when one is next edited.
- `tests/scenarios/convert.yaml:28-47` (to-do actions refused on a converted task) repeats
  `tests/scenarios/project_tasks.yaml` (12 such refusals, move_card and delete_todo in
  both), and `convert.yaml:58` is a `skip:` stub pointing at convert_nodo.yaml. Fix: move
  the toggle_done, rename and save_todo refusals into project_tasks.yaml and delete
  convert.yaml. 2 files; can go in any PR.
- `parse_int(\`${...}\`)` 166 times in 51 files (ids read as text in tests, FEEDBACK.md:18);
  `b::int_id` exists and is used 4 times. Leave it: it costs nothing at run time, and a
  Vantage fix would remove the need.

### 13. API and web app naming; the portal (decision now)

`api/todo.yaml` (26 entities, 8 actions) already serves projects, tasks, people and the whole
chatter. `web/todo` is one SPA (`package.json` name `todo-web`). `Dockerfile:8` `ARG
API=todo`, `.github/workflows/checks.yaml:69,78`, `deploy-nodo.yaml:1,18`.

- **Recommendation:** one API and one web app for staff, with Project and CRM as routes in
  it (#7). They share the sign-in, the chatter components and the generated client. Splitting
  per area would duplicate the chatter UI and need a second sign-in.
- The name: rename to `staff` (or `nodo`) now, while it is one rename. The API file alone is
  5 files (`api/`, Dockerfile, 3 workflows; `frontend: web/todo/dist` keeps the folder). The
  folder `web/todo` → `web/staff` is ~130 pure renames, so a PR of its own over the 50-file
  limit, unless the user accepts a rename-only PR.
  **Question for the user.**
- The **customer portal** is a different audience (portal users, `share = true`,
  `application.yaml` `valid:` refuses them today), with different rules. It gets its own
  `api/portal.yaml` and `web/portal/`. Unverified: whether `web/portal` can import components
  from `web/staff` (the dev container builds one folder). Spike it before the portal chunk;
  otherwise its chatter is a small read-only copy.

---

## Pull requests for "fix now" (in order, each under 50 changed files)

| PR | branch | contents (findings) | files | risk |
|---|---|---|---|---|
| A | `arch-01-shared` (this branch) | Web: `palette.ts`, one `ColorGrid` for cards and tags, one spelling of "No colour" (#5 web); `PriorityStars`, `lib/people.ts`, closed states (#6) | ~26 | low: web tests and tsc; check the tag popover on a phone |
| B | `arch-02-guards` | `lib/task_access.rhai`: `require_on_todo`, `chatter_context`, `require_chatter`, `message_on` in 35 actions (#3); colour range in todo/task hooks, set_color and set_tag_color checks removed (#5 server) | ~38 | low: refusal texts unchanged; all scenarios and access tests green |
| C | `arch-03-writers` | `lib/mail/followers.rhai`, `lib/mail/notify.rhai`, `lib/task/assignees.rhai` (#4); random tag colour in `tags::create` (#5); fold convert.yaml into project_tasks.yaml (#12) | ~20 | medium: rows must match Odoo exactly; scenarios assert them; check one quick add in Odoo |
| D | `arch-04-rules` | Spike first on `message`. Then chatter rules through `record`/`message` (#1); session fields `partner_id`, `company_ids`, `is_project_manager`, `is_project_user` set at sign-in; `is_tag_manager` renamed (#9); FEEDBACK.md updated; the #2 step-2 spike result written in this file | ~25 | medium: access tests and perf budget for the chatter; ask the user the group-change question first |
| E | `arch-05-structure` | Admin pages for 12 tables and row actions on `task` (#7); menu sections; `/todo/...` routes with redirects from the old paths | ~22 | low: **done**, see PR E below |

### PR A: done (2026-12-02, branch `arch-01-shared`)

Web only; no server YAML or Rhai touched. Behaviour and look unchanged except the spelling
(checked on the board, the card menu, the list, the calendar, the tag popover and /gallery).
- **One palette** (#5): `web/todo/src/lib/palette.ts` `ODOO_COLORS` (value, name, hex, calendar
  tint, tag chip classes, tag dot class), with `colorValue`, `colorHex`, `colorName`, `tagClass`,
  `tagDot`, `gridMove`. Moved there: `lib/cardColors.ts` (deleted), `TAG_COLORS`/`TAG_DOTS` from
  `lib/format.ts`, `COLOR_NAMES` from `lib/tags.ts` (TagsProvider's toast uses `colorName`),
  and `lib/calendar.ts` PALETTE's first 12 entries (now built from `ODOO_COLORS`).
- **"No colour"** everywhere on screen (the card menu, the sheet, tooltips, the gallery).
- **One picker**: `components/ColorGrid.tsx` gains `variant="popover"` (colours 1-11, 3 per
  row, radios, `label`); `TagColorPopover` renders it and keeps only the popover and "Hide on
  cards". New for the tag popover: arrow keys and one tab stop (roving focus), as the card menu.
- **`components/PriorityStars.tsx`** draws every star: card, list, form title row, task page,
  calendar quick edit (`radio`), and the read-only previews in quick add, quick create and the
  phone day list. `Stars` in TitleRow.tsx deleted.
- **`lib/people.ts`**: `isColleague`, `colleagueOptions`, `colleaguePeople`, `personOption`,
  `COLLEAGUE_WHERE` (Chatter's server-side filter) and the `PersonOption` type (ChipFields
  re-exports it). Used by TodoPanel, TaskPage, useBoardData, CalendarPage and Chatter.
  `active` is now checked as `=== true` everywhere (TodoPanel and TaskPage had `!== false`).
- **Closed states**: `CLOSED_STATES` and `isClosed` in `lib/task.ts`; TodoCard's exported
  `CLOSED`, and the copies in `lib/filters.ts` and `lib/calendar.ts`, deleted.
- Tests: `lib/cardColors.test.tsx` → `lib/palette.test.tsx` (palette sources, popover variant,
  closed states), new `lib/priorityStars.test.tsx`, `lib/people.test.ts`. 141 tests green.
- Gallery: /gallery#colour shows the popover variant and the palette table (swatch, chip, dot,
  calendar tint per colour).
- Left for later: the Rhai side (`lib/odoo_mail.rhai` `colleague`, `lib/board.rhai`
  `assignable`, #11) and the server colour range (#5, PR B/C).

### PR B: done (2026-12-02, branch `arch-02-guards`)

Server only (no web file changed). Refusal texts unchanged, word for word; 37 files.
- **Guards in `lib/task_access.rhai`** (#3), taking table handles and refusing with `fail()`:
  `is_assignee(assignees, res_id, uid)`; `require_on_todo(assignees, tid, uid)`;
  `require_assignment(...)` (returns my `todo_user` row, for move_card); `todo_only(todos, tid)`
  ("is it a to-do", returns the row); `require_todo(assignees, todos, tid, uid)` (both);
  `chatter_context(records, assignees, followers, people, model, res_id, uid)` returning
  `#{ t, person, assignee, follower }`, with `model` a parameter (no `"project.task"` inside);
  `require_chatter(ctx, need)`, `need` = `"see"` (chatter_level) or `"read"` / `"write"`
  (chatter_may); `message_on(messages, mid, model, res_id)` and `follower_on(followers, fid,
  model, res_id)`.
- **Copies removed: 54.** 17 "I am an assignee" checks (archive, delete_todo,
  description_version, rename, set_deadline, set_priority, toggle_done, unarchive, set_color,
  duplicate, move_card, and the 6 below); 7 "is it a to-do" blocks (cancel_activity,
  delete_attachment, edit_activity, mark_activity_done, restore_activity, schedule_activity via
  `require_todo`; save_todo via `todo_only`); 15 chatter preambles (mark_read, toggle_bookmark,
  send_again, unfollow, react, mark_unread, post_message, add_followers, delete_message,
  edit_message, pin_message, unpin_message, remove_follower, follow, set_follower_subtypes),
  plus the second "write" check in remove_follower and set_follower_subtypes; 11 "on this
  record" checks (9 message, 2 follower); 2 colour ranges. The actions that read `person`
  again after the preamble now take `ctx.person`.
- **Colour range** (#5 server): `table/todo.yaml` hook `validate` refuses `color` outside 0-11
  ("Colour is 0 to 11"); the checks in set_color.yaml and set_tag_color.yaml are gone (the tag
  hook already refused, "Pick one of the 12 colours"). Each action keeps one line refusing a
  missing colour, as before. `table/task.yaml` has no `color` column, so no hook there.
  Order change: a non-assignee sending colour 12 now gets "You are not on this to-do" (the
  guard runs before the write).
- Left as they were: save_todo and convert_to_task read the assignee list once for
  `old_ids` and keep their loop; convert_to_task's to-do check has its own text ("Only to-dos
  can be converted"); the activity and file "is on this to-do" checks (4, not in #3);
  schedule_activity and edit_activity checking *another* user is an assignee.
- Tests: scenarios green, 358 steps (357 + new `move-not-mine` in board.yaml, the one helper
  refusal no scenario reached: `require_assignment`); access tests green (187); `vantage-server
  test --strict` exit 0.

### PR C: done (2026-12-02, branch `arch-03-writers`)

Server only. No table rule SQL touched (that is D). The rows written are identical, in the same
order: `vantage-server test -v` before and after gives the same 788 write lines, line for line.
29 files.
- **`lib/mail/followers.rhai`** (#4), every writer taking `model`: `subscribe(followers,
  follower_subtypes, model, res_id, partner_ids, subtype_ids)` (Odoo's message_subscribe,
  skip-existing; returns the partners added), `add_follower(..., extra)` (unchecked; `extra` for
  the backfill's audit stamp), `subscribe_adding` (adds the subtypes an existing follower lacks:
  the project's followers on a converted task), `follower_of`, `is_following`,
  `subtype_recipients(followers, follower_subtypes, people, model, res_id, subtype, except)`
  (active internal followers of a subtype, for inbox notifications), and `default_subtypes(
  subtypes, model, internal_user)`, moved from `lib/odoo_mail.rhai` (which hard-coded
  `project.task`). `m::follower_row` deleted.
- **`lib/mail/notify.rhai`**: `notify_inbox(messages, message_partners, notifications, msg,
  users, author)` (the message, then per recipient its message_partner and inbox notification;
  returns the id) and `inbox(notifications, mid, partner_ids, author)`.
- **`lib/task/assignees.rhai`**: `ensure_columns(stages, uid, at, extra)` → `#{ first, created }`,
  `first_column(stages, uid, at)` and `add_assignee(assignees, stages, followers,
  follower_subtypes, model, res_id, person, at)` (column, assignee row, follower with Messages).
  The assignee table is a parameter (`todo_user` or `task_user`).
- **Random tag colour** (#5): `tags::create` draws `random_int(1, 11)` when `color` is `()`;
  the 6 copies in the actions are gone (same draw order, so the same colours in the tests).
- **Copies removed**: subscribe 15 (create_todo, quick_add, save_todo, save_task, multi_edit,
  duplicate, create_todo_from_anywhere, backfill_created, follow, add_followers,
  schedule_activity, edit_activity, convert_to_task ×3); first column / default columns 10
  (create_todo, save_todo, save_task, quick_add, multi_edit with its per-run cache, duplicate,
  create_todo_from_anywhere, convert_to_task, ensure_my_columns, sign_in); notices 9 (create_todo,
  quick_add, save_todo, save_task, multi_edit, convert_to_task, schedule_activity,
  edit_activity, add_followers' invite); follower-subtype recipient loops 3 (post_message,
  schedule_activity's Mark Done, mark_activity_done); random colour 6.
- Moved file: `tests/scenarios/convert.yaml` deleted; its `converted-in-odoo` (to-do actions
  refused on a task converted in Odoo) is now in `project_tasks.yaml`, all seven steps kept (its
  move_card and delete_todo act on a converted to-do, not on fixture task 200, so they aren't
  repeats). The `nodo-converts` skip stub is gone (convert_nodo.yaml is the real thing).
  09-convert's features.md and notes point at the new place.
- New: `board.yaml#backfill-created` (2 steps): the one changed writer no scenario ran.
- Small differences, none reached by data: `ensure_my_columns` and `sign_in` now ask
  `b::first_stage` (a column counts unless `active` is false) instead of `active = true`, as the
  other callers already did; a stage row with NULL `active` would now count. Every narrowed read
  in the lib files is a function of its own, so a `where` never narrows the caller's handle.
- Left: the activity "assigned to you" builders (`m::assigned`, `m::activity_assigned`) still
  write `model: "project.task"` inside `lib/odoo_mail.rhai`; they move with #11 / #8 when
  Project needs another model. convert_to_task's email notifications to non-users stay inline
  (one place).
- Tests: scenarios green, 360 steps in 16 files (358, convert.yaml's 7 moved, plus the 2
  backfill steps); writes 791 = the 788 unchanged + 3 of the new backfill step; access tests
  green (187); `vantage-server test --strict` exit 0.

### PR D: done (2026-12-02, branch `arch-04-rules`)

**Spike (#1, on `message`): passed.** `message` got `record: { table: todo_detail, kind:
has_many, keys: { id: res_id } }` and the rule `table.where("model", "project.task");
table.where(|t| t.ref("record").exists());`. `preview_query` as Marc renders `EXISTS (SELECT 1
FROM project_task WHERE <todo_detail's rule> AND project_task.id = mail_message.res_id)`. Same
rows as the old SQL for all 3 internal users (count and md5 of the ids), 207 scenarios and 187
access cases green with identical outcomes, 0.2–0.6 ms in Postgres either way. Two dead ends
on the way (FEEDBACK.md): a column has_one is refused in a rule's closure ("isn't a has_many"),
and a has_many with `narrow_via: res_id` isn't found by `t.ref`; `keys:` works.

**Then, 35 files:**
- **Chatter rules through relations** (#1): `message`, `chatter_message`, `follower`,
  `attachment` narrow by `t.ref("record")`; `message_partner`, `notification`, `reaction`,
  `bookmark` (plus "my own": `res_partner_id = session.partner_id`), `message_attachment` by
  `t.ref("parent_message")`; `follower_subtype` by `t.ref("parent_follower")`. 10 copies of
  the 1.4 kB SQL gone. `chatter_message` keeps one small SQL condition (`model = 'project.task'
  AND message_type <> 'user_notification'`: a rule's `where` has no "not equal" and the key
  doesn't list `model`).
- **Session facts at sign-in** (agents/README.md Decisions, 2026-12-02: a group or company change
  applies at the next sign-in): `partner_id`, `company_ids` (list), `is_project_manager`,
  `is_project_user` in `application.yaml` `session.fields`, `table/session.yaml`,
  `tests/schema.sql`, set by `action/sign_in.yaml` from the `person` row. `todo_detail`, `task`
  and `project` rules and `task.can_edit` read them: the group CTE is gone from every rule (left
  in `person`'s three per-person columns and `odoo_user.is_regular`, which describe people, not
  the session), the company subquery is `company_id = ANY('{1,2,3}')`, followers match
  `session.partner_id` without the res_users join, and a manager's rule has only the company
  condition (built in Rhai). A session row reads the flags back as `1`, so the rules test
  `== true || == 1` (FEEDBACK.md).
- **Old sessions**: a session made before this has no `partner_id`; `valid:` now also needs
  `session.assumed || session.partner_id != ()`, so the token is refused ("unknown token") and
  the web shows "Your session ended. Sign in again." (checked: a real session with the new
  columns cleared). `ingress.sh` adds the columns to an existing `data/sessions.db`; the image
  builds a fresh file anyway (its sessions don't survive a restart).
- **Exceptions removed (18)**, where the action only reads the table and `todo_detail` (or
  `message` / `follower`) is excepted for it, so the relation ends there: `message` send_again,
  react, toggle_bookmark, mark_read, mark_unread; `follower` post_message, send_again,
  edit_message, delete_message, pin_message, unpin_message, react, toggle_bookmark, mark_read,
  mark_unread; `follower_subtype` post_message; `notification` send_again; `message_partner`
  duplicate. The rest write the table and still hit its "written by the actions only" throws:
  those go with #2 step 2 (API `deny:` instead of rule throws).
- **#9**: `is_tag_manager` → `is_project_manager` (person, api/todo.yaml, 3 tag actions,
  task_access.rhai, convert.rhai, TagsProvider, 3 fixtures, tags.yaml).
- **Web**: `vantage.gen.ts` regenerated (new relations, the rename); `main.tsx` casts the schema
  (client 0.5.2's type refuses `foreignKey: null`, FEEDBACK.md).
- **FEEDBACK.md**: "One rule fragment repeated" rewritten as solved with relation rules (what
  stays true: `todo_detail`'s OR of two closures stays raw SQL, `task` keeps the task half);
  two new entries (bool session fields read as 1; the client type).
- Tests: scenarios green, 207 / 360 CLI steps, the 791 write lines identical to before; access
  187 green with identical outcomes, columns and refusal texts; `vantage-server test --strict`
  exit 0; web tsc clean, vitest 141. Per-table row counts for Mitchell and Marc equal the old
  SQL's for all 13 rule tables; `todo_detail`, `task`, `project` also by md5 of the ids. Timings:
  NOTES.md "Access rules through relations".
- Left: #2 step 2 (the relation-based to-do rule, set_color spike) not attempted here; no access
  case tells a manager from a non-manager on a task (the demo data has no task Mitchell reaches
  only as a manager); upgrading `@vantage-ui/client` to 0.7.x to drop the cast.

### PR E: done (2026-12-02, branch `arch-05-structure`)

25 files. The folder rename (api/todo → api/nodo, web/todo → web/nodo; agents/README.md
Decisions, 2026-12-02: one staff app "nodo") is the next, rename-only PR.
- **Admin pages (#7)**, 12 new: `tasks` (row action Save task; adds, edits and deletes off, as
  every task write goes through save_task / convert_to_task; a funnel on project, state, title,
  because the desktop's lifted rule shows to-dos too), `projects`, `task_assignees`,
  `task_tags`, `sale_lines`, `mail_templates`, `queued_emails` (mail_mail; toolbar Send email),
  `action_log`, `companies`, `chatter_messages`, `todo_texts`, and `date_helpers` (both query
  tables, `deadline_label` and `local_today`, through `scenery(...).args(...)` with a sample
  input). Labels, `link:` cells that show the target's title, state and priority labels and
  colours, no id columns. `table/task.yaml` gains the `assignees` relation (task_user tab).
  **email_out has no page**: it is write-only (`api: read: false`, the provider's send
  endpoint), so a grid has nothing to read and an Add would send a real email; its attempts
  are on Action log.
- **Every action reachable on the desktop**: To-dos page gains rename, toggle_done,
  set_priority, set_deadline, set_color, move_card, duplicate, archive, unarchive, delete_todo,
  delete_attachment, convert_to_task as row actions and quick_add, multi_edit,
  ensure_my_columns, backfill_created on the toolbar (ambiguous labels renamed: "Done / not
  done", "Mark activity done", "Delete to-do", "Remove a file"); To-do descriptions gains the 15
  chatter actions (post_message … set_follower_subtypes, send_again). Not on a page:
  deliver_email (send_email's provider call only), sign_in / sign_out (session actions).
- **Menu**: sections To-do, Project, Chatter & mail, Activities, People & settings (39 links).
  No icon rail yet: the review's rail threshold (more than ~4 sections) is reached, but the
  desktop is an admin tool; revisit when CRM adds its section.
- **Web routes**: `/todo` (board), `/todo/list`, `/todo/calendar`, `/todo/activity`,
  `/todo/:id` (the panel, unchanged), `/project/task/:id` (Project's area). `web/todo/src/lib/
  routes.ts` (`viewPath`, `todoPath`, `taskPath`, `TODO_HOME`) replaces every hard-coded path
  (Shell, TodoPanel, TaskPage, ActivityHub, activities/live, chatter's message link). Old
  addresses redirect, keeping query, hash and state: `/` and anything unknown → `/todo`,
  `/list` `/calendar` `/activity` → `/todo/...`, `/task/:id` → `/project/task/:id`. No email or
  lib link pointed at a web route (`lib/email.rhai` `record_link` is `()`). Checked in a
  browser: each old address lands on its new one, `/task/224` opens the task, the list's
  View → `/todo/140` → Close returns to `/todo/list`.
- Left: "`/` redirects to the last area" and the Shell's area switcher wait for the Project
  area (only one area exists, so `/` → `/todo`).
- Tests: scenarios 207 green; access 187 green; `vantage-server test --strict` exit 0; web
  tsc clean, vitest 141, build ok; every new page opened with no log errors.

A and D are independent of the others. B comes before C, because C edits some of the same
actions. E can go last. The API rename (#13) is a decision for the user, not a batch.

Deliberately left: phone breakpoint hook (#6), `parse_int` repetition (#12), the lib split
(#11) and chatter generalisation (#8). The lib split and chatter work wait for the Project PRs
that need them, so they aren't moved twice.
