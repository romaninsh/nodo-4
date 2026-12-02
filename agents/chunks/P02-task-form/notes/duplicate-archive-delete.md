# Duplicate, Archive / Unarchive, Delete (the ⋮ menu)

## What Vantage already does

- Row actions on the `tasks` entity (`entity.$run.<action>`), listed in `api/nodo.yaml`; the
  board's card actions already run that way on `board_task` (P01 review #4).
- `atomic: true`: a copy or a delete lands whole or not at all.
- Live updates: the board drops an archived or deleted card and shows a copy without a reload.

## What nodo already has

To-do's `duplicate`, `archive`, `unarchive`, `delete_todo` (chunk 01/02; table `todo`, guarded to
to-dos only, so they can't be pointed at project tasks), `m::copied` ("Task Created" log note),
`cr::create_task` / `cr::new_task_row`, `asg::add_assignee`, `fl::subscribe`,
`cr::project_followers`, `rc::` (recurrence rows, P01), `TodoMenu.tsx` (the to-do panel's ⋮),
`components/Confirm.tsx`.

## What Odoo does (2026-12-02, task 250 → copy 251, `project_task.py` copy/copy_data/unlink/action_archive)

**Duplicate** (⋮ Duplicate on 250; Odoo opened the copy 251):
- row: name "AnalystP02: new from form (copy)", same project, stage (New), priority, sequence,
  customer and phone, company, sales order item and order, allocated hours (5, remaining 5),
  milestone, description (no `html_field_history`), colour; state In Progress, `active` true
  (even from an archived task); no deadline (`copy=False`); `date_assign`,
  `date_last_stage_update` now; `duration_tracking` `{"d": now, "s": stage}`; a new
  `access_token`; `display_in_project` true.
- links: tags copied; **active** assignees copied (rel row in each one's first personal column);
  followers (`mail_create_nosubscribe`, `mail_auto_subscribe_no_notify`): the project's
  followers with their mapped subtypes (Mitchell none, Marc Discussions), assignees, **no
  assignment notice**, the creator only through those; then the customer through New's template
  email (Ready Mat, Discussions).
- messages: one log note "Task Created" (`message_type` notification, subtype Note, body
  `<p>Task Created</p>`: `copy()` posts this instead of the "created in project" message), then
  the stage template's Reception email (5411 to Ready Mat).
- from the code: the recurrence row is copied (`recurrence_id.copy()`), the task's
  dependencies both ways are copied (`_resolve_copied_dependencies`), **sub-tasks are copied**
  (`child_ids` via `copy_data`, active ones only, each with the same rules).

**Archive** (⋮ Archive → "Are you sure that you want to archive this record?" Archive /
Discard): `active` false and the write stamps, nothing else, no message; sub-tasks shown under it
(`display_in_project` false) archived too (`action_archive`). The page shows an "ARCHIVED" ribbon
and keeps every field editable; ⋮ then offers Unarchive (no confirmation, `active` true, no
cascade).

**Delete** (⋮ Delete → "Bye-bye, record! … It will be gone forever!" Delete / No, keep it):
251 and its messages (with `mail_notification` and `mail_mail` rows), followers (with subtype
rows), tag links and assignee rows all went (`mail_thread.unlink`, FK cascades on
`project_task_user_rel`, `project_tags_project_task_rel`, `task_dependencies_rel`,
`project_role_project_task_rel`). From the code: sub-tasks are deleted with it; activities and
attachments go; the last task of a recurrence deletes the recurrence row (the others' "Repeat"
is switched off); `sale_order_line.task_id` set to null by the database; **refused when time is
logged** ("Some timesheet entries are weighing down these tasks! Remove them first…",
`hr_timesheet._unlink_except_contains_entries`). Ratings stay. Odoo then shows the next record of
the pager.

## Anti-patterns left behind

- "Bye-bye, record! Ready to make your record disappear into thin air?": we say what goes:
  "Delete "AnalystP02: new from form"? Its messages and followers are deleted too. This can't be
  undone." [Delete] [Keep it].
- Archive asks a question for a reversible change; Q-F5 proposes Archive at once with Undo.
- After a delete Odoo jumps to an unrelated task; we go back to the project's board.

## Our design

Actions on table `task` (row actions of `tasks`; the card menu's Duplicate calls the same action
on `board_task` through the board, as P01's card actions):

- `duplicate_task` (atomic): `acc::require_task_write`; the row from `cr::new_task_row(project,
  t.stage_id, "<name> (copy)", t.priority, customer, line, at)` plus the copied columns above
  (`lib/task/copy.rhai` `cp::copy_row(t, at)`, one list of what Odoo copies, so P08's sub-task
  copies and P15's templates reuse it); then `cr::create_task(...)` with option `copy: true`
  (the "Task Created" note `m::copied` instead of `m::created_in_project`, no assignment
  notices, project "Task Created" followers not told); the recurrence row copy (`rc::copy`),
  dependencies and sub-tasks per Q-F4. The stage template event as `create_task` emits it.
  Returns `#{ id }`; the web lands on `/project/task/<id>`, toast "Copied.".
- `archive_task` / `unarchive_task`: `active` false / true and the stamps (table hook); archive
  also archives sub-tasks with `display_in_project` false (Q-F4). No message.
- `delete_task` (atomic): `acc::require_task_write`; refuses "Time is logged on this task, so it
  can't be deleted" (account_analytic_line on it, a count in `task.has_timesheets`) and, files
  rule, "This task has files attached, so it can't be deleted here yet". Deletes as Odoo (above),
  sub-tasks per Q-F4, recurrence rule. The mail cascade now in `delete_todo` (messages with
  notifications, recipients and `mail_mail`; followers with subtypes; activities) moves to
  `lib/mail/records.rhai` `rec::delete_mail(h, model, res_id)` used by both.
- `table/task.yaml`: `deny: { actions: [delete, delete_all] }` stays (only `delete_task`
  deletes); exceptions for the four actions as P01's (review #11's spike permitting).

Web (`components/task/TaskMenu.tsx`, beside To-do's `TodoMenu`): ⋮ on the page and the panel:
Duplicate, Archive or Unarchive, Delete (Confirm), Version history, Copy link. Archived: a banner
"This task is archived." [Unarchive], fields read-only until unarchived (ours: Odoo leaves them
editable).

**Security review (built, 2026-12-02).** Delete, duplicate, archive (and its Undo) check every
sub-task they carry with `acc::require_subtasks_change` and refuse whole ("This task can't be
deleted: you can't change its sub-task "…""). A duplicate's reverse dependencies (a task that
waited on the original also waits on the copy) are added only on tasks the author may change
(`acc::can_change_task`): Odoo's copy runs as the user, so a task they can't write isn't
updated; the others are skipped silently.

## How it is checked

Scenarios `duplicate-task` (rows as 251), `archive-and-unarchive`, `delete-task`, what-ifs
`delete-refused-time-logged`, `duplicate-repeating-task`, `subtasks-follow-parent` (Q-F4). The menu
and banner: gallery.
