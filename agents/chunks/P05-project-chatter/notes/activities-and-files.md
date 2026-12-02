# Activities and the files list on tasks and projects

## What Vantage already does
- The activity dialog, the planned-activities list, Done / Edit / Cancel / feedback and the
  files list with Remove are built for to-dos (chunks 03, 04). Nothing new in the framework.
- Files: the standing rule (2026-11-28) keeps adding, opening and downloading files postponed;
  the existing list and Remove stay. Applies here unchanged.

## Today
- Activities on project tasks are READ-ONLY in nodo (`table/task_activity.yaml`, the task panel
  shows them; "changed in Odoo only for now"); P02 features: "Activities on a task (Activity
  button) not yet → P05".
- The 5 activity actions and `delete_attachment` are row actions on `todo` and refuse anything
  but a to-do (`acc::require_todo`). `table/activity.yaml`'s rule is raw SQL for to-dos only.
- `res_model_id: 2146` literal in 3 actions + the activity hook (groundwork.md #4).

## Odoo
- Schedule Activity on a project (shots/odoo-project-activity.png): the same dialog as on a
  task/to-do (To-Do, Email, Call, Meeting, Document; summary, due date, assigned to, a Role field
  (project roles, P15), note; Save / Mark Done / Discard). DB: mail_activity 121 — res_model
  `project.project`, res_model_id 2149, res_id 2, res_name "Research & Development",
  activity_type 4, user 2, summary, date_deadline, `user_tz`, `technical_usage` none,
  `automated` false; no message when assigned to oneself (an assigned-to-someone-else notice is
  a `user_notification` on the project, as 1216 / 4916 show).
- Rights (project-chatter-access.md): create on a project = managers; on a task = anyone who
  reads it (task post access is read). Edit / done / cancel: the activity is mine (assigned or
  created) or I may write the record.
- The demo has 2 activities on projects (25 on R&D, 82 on AGR), 16 on tasks, 0 files on projects.

## Our design
- The 5 activity actions become top-level with `model`/`res_id` (record-table.md) and use
  `odoo_model` for `res_model_id`; `res_name` from the record table's label.
- `activity` table: its rule covers to-dos, readable tasks and readable projects (the same
  two-model problem as the chatter tables, record-table.md; `task_activity` then folds into it).
- Task panel and task page: the Activity button and the planned list become editable (as the
  to-do panel). Project page: the same (managers).
- Files list on the project page and on tasks: the list and Remove (write rights), no upload,
  open or download (standing rule).
- Activity Role field: left out until project roles (P15).

## How it is checked
- Scenario project_chatter.yaml#manager-posts-on-a-project (schedule on a project) and the
  refusal in #project-user-reads-a-project. Task activities reuse activities.yaml's cases moved
  to `model: "project.task"` on a project task (implementer adds them when migrating).
