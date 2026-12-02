# Quick add a task in a column

Scenario: `project_board.yaml` `quick-add-in-new`, `quick-add-with-assignee`,
`quick-add-keywords`, `quick-add-refusals`. Odoo's rows: tasks 232 (New, no assignee) and 233
(In Progress, Marc), 2026-12-02 01:12:41 and 01:15:44. Shots 03, 06.

## What Vantage already does

- A top-level `kind: script` action with `atomic: true` over the API; `fail` refusals.
- The shared writers from PR C, all taking a model: `lib/mail/followers.rhai` (`subscribe`,
  `subscribe_adding`, `subtype_recipients`), `lib/mail/notify.rhai`, `lib/task/assignees.rhai`
  (`add_assignee` with each assignee's first personal column), `lib/tags.rhai`,
  `lib/quick_add.rhai` (keywords), `lib/sale_line.rhai` (Odoo's sales order item rule),
  `lib/convert.rhai` (project followers → task followers, the company, the access token).

## What Odoo shows and writes

Quick create form (`project.quick_create_task_form`): **Task Title** (with To-do's keywords:
`#tag`, `@user`, `!` priority; the field is `display_name`) and **Assignees** (empty by default
in a project; To-do puts me there), buttons Add, Edit (opens the full form with the values),
and a bin (discard). Enter adds and keeps the form open for the next one.

| row | 232 (New, no assignee) | 233 (In Progress, Marc) |
|---|---|---|
| `project_task` | `project_id` 1, `stage_id` = the column, `state` 01_in_progress, `priority` "0", `sequence` 10, `partner_id` = project's customer (8), `partner_phone` = its phone, `company_id` = project's (NULL), `access_token` (portal project), `display_in_project` true, `has_template_ancestor` false, `date_last_stage_update` = now, `duration_tracking` `{"d": now, "s": stage}`, `date_assign` NULL, hour and day totals 0, `rating_last_value` 0, `create_uid`/`write_uid` me | same, `date_assign` = now |
| `project_task_user_rel` | none | Marc in his first personal column (Inbox 12); create_* NULL, write_* stamped |
| followers | Mitchell (the creator; he follows the project with no subtypes, so none), Marc (Messages, from the project's followers), Joel (Messages: added by the Reception post) | Mitchell (none), Marc (Messages) |
| messages | "Task Created" (29): `<div><p>This new task has been created in the "Office Design" project.</p></div>`; then the Reception email (template 28, `auto_comment`) | "Task Created"; Marc's notice `user_notification` "You have been assigned to the Task …" with an **email** notification (his preference) |
| `mail_mail` | 303 (Reception to Joel, failed: no SMTP) | 306 (Marc's notice, failed) |

Followers of the project subscribed to "Task Created" (subtype 40 → 29) are notified of the
Task Created message (none here). A billable project's task gets its sales order item by
`lib/sale_line.rhai`'s rule (AGR - S00035).

## Our design

`action/quick_add_task.yaml` (top-level, `label: Add task`, `atomic: true`), params
`project_id: int`, `stage_id: int`, `name: string`, `user_ids: [int]?`, `date_deadline: string?`:

1. `acc::require_task_write` on the session (project users and managers); the project is one
   I can pick (`cv::pickable`: active, not template, not internal, readable); the stage is one
   of the project's (`project_stage`) → else "That stage isn't one of this project's".
2. Title: `q::parse` (To-do's keywords: `#tag`, `@user`, `!`) → "Give the task a title" when
   empty. Users from `@` words and `user_ids`, colleagues only (`m::colleague`), without
   duplicates; **not me by default** (Odoo's project quick add leaves Assignees empty).
3. The task row: a new `lib/task/create.rhai` `new_task_row(project, stage, title, priority,
   at)` built on `b::new_todo_row` (the shared numeric defaults) plus the project's values
   (customer, phone, company, access token when privacy is `portal`/`invited_users`, sales line
   by `sl::` rule). `convert_to_task` moves onto the same function (it writes the same project
   values today, inline).
4. Assignees: `asg::add_assignee` for each (row in their first column, follower with Messages);
   `date_assign` = now when any.
5. Followers: me, then the project's followers mapped as `project.follower_map` (convert's
   code, moved to `lib/task/create.rhai` `project_followers(...)`).
6. Messages: Task Created (`m::created_in_project(task_id, project_name, author, at)`, new,
   beside `m::created`); project "Task Created" followers notified (inbox / `notify_email`);
   one assignment notice per assignee but me (`m::assigned`), inbox or `notify_email` by the
   assignee's preference (Q-B2).
7. Events: `stage_template` when the column's stage has a template (New → 28). No rating on
   create (Odoo rates on write only).
8. Returns `#{ id }`; the board puts the card at the top of its column, highlighted (To-do's
   `addFresh`), and the quick add stays open for the next title.

Web: `components/board/TaskQuickAdd.tsx` reusing `QuickAdd`'s title box and keyword preview,
plus an Assignees chip picker (`ChipFields`' people picker); buttons **Add** (Enter), **Edit**
(adds, then opens the side panel on it: "navigate to the new entity", README), discard (Esc).

## How it is checked

The four scenarios; after building, one quick add in Office Design's New compared row by row
with 232 in Odoo (minus the Reception message and Joel's follower row, which P03's processor
writes, events.md).
