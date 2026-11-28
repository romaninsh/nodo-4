# Archive, unarchive, duplicate, delete

Studied 2026-11-28: duplicated 138 from the list (→ 141), archived 141 from the list,
unarchived it from its form, scheduled a To-Do activity on it, archived and unarchived again,
then deleted it from the card menu. Rows diffed after each step.

## What Vantage already does

- Writing several tables in one go: `atomic: true` actions.
- Who may do it: the `todo` row rule (only assignees reach the row). The API entity `todos`
  keeps `deny: [insert, update, delete]`, so clients can only use the actions.
- Confirm dialogs: on the web client (the API runs the action; the screen asks first).

## Where the user finds them

- **Card menu** (⋮ on hover): Set Cover Image (chunk 10), Delete, colour picker (chunk 10). No
  Archive or Duplicate on the card.
- **List**, rows selected → Actions: Export (left out), Duplicate, Archive, Unarchive, Delete.
- **Form** cog (chunk 02): Duplicate, Archive or Unarchive, Delete, Version History, Convert to
  Task. An archived to-do's form shows an "ARCHIVED" ribbon.
- Confirmations: Archive → "Are you sure that you want to archive all the selected records?"
  (Archive / Discard). Delete → "Bye-bye, record! Ready to make your record disappear into thin
  air? Are you sure? It will be gone forever! Think twice before you click that 'Delete'
  button!" (Delete / No, keep it). Duplicate and Unarchive ask nothing.
- There is no filter that shows archived to-dos. Ours adds "Archived" (`search-filters-groupby.md`,
  Q7 answered: yes), which is where Unarchive is reached from the board and the list.

## What the original's code does

- Archive / unarchive: `project/models/project_task.py:action_archive` (archives sub-tasks
  shown nowhere else; to-dos have none) → `active` only. `active` is not tracked.
- Duplicate: `project_task.py:copy` and `copy_data`; fields with `copy=False` are not copied
  (`state`, `date_deadline`, `date_end`, `date_assign`, `date_last_stage_update`,
  `personal_stage_type_ids`, `depend_on_ids`); name `"%s (copy)"`; inactive assignees dropped;
  an archived to-do's copy is active. Context `mail_auto_subscribe_no_notify`,
  `mail_create_nosubscribe`, `mail_create_nolog`, then `_message_log_batch("Task Created")`.
- Delete: `mail/models/mail_thread.py:unlink` (messages, followers, scheduled messages),
  `mail/models/models.py:Base.unlink` (activities, archived ones too), the ORM (the record's
  `ir_attachment` rows), and the database's `ON DELETE CASCADE` on `project_task_user_rel`,
  `project_tags_project_task_rel`, `task_dependencies_rel`, `project_role_project_task_rel`, and
  from `mail_message` to `mail_notification`, `mail_message_res_partner_rel`, `mail_mail`,
  `message_attachment_rel`, reactions, and from `mail_followers` to its subtype links. Refusals:
  the access rule (`security/ir.access.csv:task_edition_rule_internal`: only an assignee of a
  private to-do may unlink it); `account_analytic_line.task_id` and `sale_order_line.task_id`
  are SET NULL, not refusals.

## What the database shows

- **Duplicate** of 138 ("Analyst: keywords", priority 1, tags AnalystNewTag + Office, assignees
  me + Marc, my Inbox) → 141:
  - `project_task`: `name 'Analyst: keywords (copy)'`, priority, sequence, description, color
    copied; `state '01_in_progress'`; `date_deadline` NULL; **`date_assign` = now**;
    `date_last_stage_update` NULL; `duration_tracking {"d": now, "s": 0}`; zeros as a create.
  - assignee rows for each **active** assignee, each in **their first column** (Marc 12, me 5),
    not in the original's columns; `create_*` NULL, `write_*` me.
  - tag links copied (same tags, none created).
  - followers: **me first (3), then the other assignees (6)**, subtype 1. The original's other
    followers are not copied.
  - one message: `message_type 'notification'`, **subtype 2 (Notes)**, `is_internal true`,
    body `<p>Task Created</p>`, no parent, `record_company_id` NULL, `email_add_signature false`,
    message_id `<…-openerp-message-notify@host>`. **No** "This new task is not part of any
    project." message and **no** assignment notices. The original's history is not copied.
- **Archive** (141): `active false`, `write_*`; nothing else. Assignee rows, followers and
  the open activity stay (`mail_activity.active` stays true). No message.
- **Unarchive**: `active true`, `write_*`; nothing else; the card reappears in the same columns.
- **Delete** (141, with 2 assignee rows, 2 tag links, 2 followers with subtype links, 1
  message, 1 activity): all of them gone, and the task. The tags themselves stay. Nothing is
  logged anywhere.

## Anti-patterns

- **Delete without a trace.** Odoo removes the history with the to-do. Kept (it is what "gone
  forever" promises, and Odoo shows nothing either), but our audit log of action runs
  (`log_events:`, if turned on) keeps who deleted which title.
- **Archive hides the to-do but keeps its activities due**: the activity still counts in the
  systray. Kept (Odoo behaviour; chunk 04 decides).
- **A jokey delete text** ("Bye-bye, record!"). We say plainly: "Delete "<title>"? This removes
  the to-do and its history for everyone on it. You can't undo this." (Q10, answered
  2026-11-28: our wording.) Buttons "Delete" and "Keep it".

## Our design

All row actions on `todo`, `atomic: true` (each writes several rows that must agree). The
API's `deny` on `todos` stays; the table's `deny: delete` (added in round 1) moves to the API
only, so the `delete_todo` action can delete; if a table-level guard is wanted, a
`before_delete` hook refusing a to-do with a `project_id` (not ours) keeps project tasks safe.

- `archive` / `unarchive`: patch `active` (+ audit columns). Nothing else. The web list runs it
  per selected row after the confirm.
- `duplicate`: insert `todo` as above (`name` = `<name> (copy)`, copied fields, NULL dates
  except `date_assign = now`); `todo_user` per active assignee with `ensure_stages(user)` (their
  first column, `default_stages` when they have none); `todo_tag` copies; followers me, then
  the others; one `message` built by a new helper `lib/odoo_mail.rhai:copied(task_id, author,
  at)` (like `created`, but the `_message_log` shape: `message_type 'notification'`, subtype 2,
  internal, body `<p>Task Created</p>`, no company, signature false, `notify_message_id()`).
  No notices. Returns `#{ id }`; the board shows the copy in my first column.
- `delete_todo`: delete in this order: `notification` and `message_partner` rows of the to-do's
  messages, the `message` rows, `follower_subtype` and `follower` rows, `mail_activity` rows of
  the to-do (new table key `activity`, read for the progress bar in round 1 through
  `todo_activity`; this needs a writable `activity` table over `mail_activity`), `todo_tag`,
  `todo_user`, then the `todo`. Attachments (`ir_attachment`) are chunk 03/10: until then the
  action refuses a to-do that has attachments, `fail("This to-do has attachments; delete it in
  Odoo for now")`, so we never leave orphan rows. Returns `#{ deleted: id }`.

## How it is checked

- In Odoo after each action: the copy opens with "(copy)", tags and assignees, history "Task
  Created" only; an archived to-do shows the ARCHIVED ribbon; a deleted one is gone and its
  followers and messages with it (psql count 0).
- Access (only assignees may archive, copy or delete): `access_test_run`.

## Scenario

`tests/scenarios/board.yaml`, scenario `archive-duplicate-delete`: "Mitchell duplicates Empty
Trash Bins", "Mitchell archives the copy", "Mitchell unarchives it", "Mitchell deletes it";
what-if `delete-with-attachment`.
