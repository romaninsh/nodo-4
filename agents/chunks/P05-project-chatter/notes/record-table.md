# The chatter on any record: `(model, res_id)`, a record table per model

## What Vantage already does
- Relation rules: a chatter table narrows by `t.ref("record").exists()` and the record table's
  own rule applies inside the EXISTS (vantage-faq relation-rules.md). Nothing to build for the
  per-table narrowing.
- Rule exceptions per action (`lib/access/body_checked_actions.yaml`, one shared list).
- Top-level `kind: script` actions with params, callable from the web client
  (`db.run.<action>(args)`) and from scenarios (`do: { action, args }`).
- What it can't do (FEEDBACK.md "The OR of two relation closures"): `t.ref("a").exists() ||
  t.ref("b").exists()` in one rule. This is the one real obstacle of P05.

## Today (from the code)
- 15 chatter actions are ROW actions on `todo_detail` (`add_followers` … `unpin_message`), with
  `"project.task"` written in each (`chatter_context(…, "project.task", tid, me)`); the 5
  activity actions and `delete_attachment` are row actions on `todo` (to-dos only).
- The read tables `message`, `chatter_message`, `follower`, `attachment` narrow by
  `res_model/model = 'project.task'` plus `t.ref("record")` → `todo_detail`; their children
  (`reaction`, `bookmark`, `notification`, `message_partner`, `message_attachment`,
  `follower_subtype`) narrow through `parent_message` / `parent_follower`. So today no
  `project.project` row can be read or written by a person (only by exception-listed actions).
- `web/nodo/src/components/chatter/Chatter.tsx` takes `todoId`, filters on `res_id` only, picks
  `db.todo_detail` or `db.todos` by action name, and refuses files and activities on tasks
  ("come with the Project area").

## Our design

### `project_record` (new table)
Over `project_project`, read-only (`allow: { actions: [] }`), the record whose chatter rows a
person may read: Odoo's project read rule, NOT the `project` table's "usable" rule (archived
projects, templates and a company's internal project are readable in Odoo; their chatter too).
Columns: id, label (name.en_US, title), company_id, privacy_visibility, member_ids, user_id,
active, is_template, allow_task_dependencies, partner_name, manager_name, date_start, date,
description, project_tag_ids, is_followed. Rule (Odoo's `project_project_manager_rule`,
`project_public_members_rule`, `project_comp_rule`): company NULL or one of mine; and a project
manager reads all, anyone else when privacy is `employees`/`portal` or they are a team member
(`project_allowed_internal_users_rel`). Note: unlike tasks, following a "followers" (team only)
project does NOT make it readable in Odoo 20; only team membership does.
If the groundwork spike (#2) succeeds, `project` may narrow through `project_record` too (one copy).

### The chatter tables for two models (pick by spike, in this order)
1. **Vantage gains the OR** (`t.ref("task_record").exists() || t.ref("project_record").exists()`,
   with model-aware keys `keys: { id: res_id }` plus `where model = …`): the clean end state.
   The FEEDBACK entry exists; add the project case to it.
2. **Raw SQL in the 4 root chatter tables** (`message`, `chatter_message`, `follower`,
   `attachment`): `(model = 'project.task' AND EXISTS todo_detail-rule) OR (model =
   'project.project' AND res_id IN project-rule)`. Undoes batch D for those 4 and stops their
   rules running in scenario tests (they are mostly lifted by the shared exception list anyway).
3. **Separate project keys** (`project_message`, `project_chatter_message`, `project_follower`,
   plus children for reactions, notifications, recipients, subtypes): no rule change, about 9
   new tables of copies. Not recommended.
Recommendation: ask Vantage for the OR (it is wanted already); meanwhile 2, with the SQL of the
project half written once in a `lib/access/` include if the loader allows it, else in the 4
files with a keep-in-step note. Decide with the architect before building (questions.md Q-H7).

### One set of chatter actions for every model
Replace the row actions on `todo_detail` / `todo` with TOP-LEVEL actions taking `model` and
`res_id` (plus their own args), same names: `post_message`, `edit_message`, `delete_message`,
`react`, `pin_message`, `unpin_message`, `toggle_bookmark`, `mark_read`, `mark_unread`,
`follow`, `unfollow`, `add_followers`, `remove_follower`, `set_follower_subtypes`,
`delete_attachment`, `schedule_activity`, `edit_activity`, `mark_activity_done`,
`cancel_activity`, `restore_activity`. Each body starts with one call:
`let ctx = rec::chatter(handles, args.model, args.res_id, me, need)` in `lib/mail/records.rhai`
(the model map: `project.task` → todo_detail + task_user + the task/to-do rules of
`lib/task_access.rhai`; `project.project` → project_record + the project rules of
`lib/project.rhai`; any other model refused "This record has no chatter here"). Why top-level:
an action has one `table:`, and a second set per record table is 20 copies; CRM (`crm.lead`)
then adds one map entry. Cost: the existing scenarios (chatter.yaml, chatter_inbox.yaml,
sharing.yaml, task_chatter.yaml, activities.yaml) change `record: $x` to `args: { model,
res_id }`: mechanical. The API exposes them as top-level actions; the `todo_detail` entity
keeps no chatter row actions.

### The web
`Chatter` takes `{ model, resId, can }` where `can` is the server's verdict per action
(`post`, `follow`, `manage_followers`, `activities`, `files`), read from the record table's expr
columns (`can_post`, `can_manage`), not computed in the client. Every query filters on `model`
AND `res_id` (today `res_id` only, which would mix a task and a project with the same id). The
task panel, task page, to-do panel and the new project page (project-page.md) all use it.

## How it is checked
- Access: `access_test_run` cases for `project_record` (Mitchell all; Marc 1, 3 but not 2;
  Monica as Marc; archived project readable to a manager) and for `chatter_message` /
  `follower` on `project.project` rows (Marc reads project 3's messages, not project 2's).
- Scenarios: tests/scenarios/project_chatter.yaml (drafts, skipped until built).
