# Survey notes: Odoo 20 To-do on database `odoo` (container odoo3-db)

Read-only survey, 2026-11-28. Queries via `docker exec odoo3-db psql -U odoo -d odoo`.

## Row counts

| table | rows | notes |
|---|---|---|
| project_task, project_id IS NULL (to-dos) | 21 | 18 active, 3 archived (80, 81, 82); 2 `1_done` (83, 84); 0 with parent_id; 0 is_template |
| project_task, with project | 113 | not ours; same table |
| project_task_user_rel | 101 | 25 for to-dos; 0 rows with stage_id NULL |
| project_task_type (all) | 33 | 28 personal (user_id set), 5 project stages |
| users with personal stages | 4 | users 1 (OdooBot), 2 admin, 5 demo, 6 light; 7 each |
| project_tags | 17 | |
| project_tags_project_task_rel | 31 | 19 on to-dos |
| mail_followers res_model='project.task' | 329 | 46 on to-dos, all with subtype 1 (Discussions/"Messages") only |
| mail_message model='project.task' | 350 | on to-dos: 21 `notification` "Task Created" (subtype 29), 24 `user_notification` (subtype 2 Notes, assignment notices) |
| mail_activity res_model='project.task' | 8 | 2 on to-dos (on 72 and 75, both user 2, type 1 Email) |
| res_users | 7 | internal active: admin (2), demo (5), light (6); portal (7) is share=true |
| ir_attachment res_model='project.task' | 0 | |

## Tables and columns To-do touches

`project_task` (to-do = `project_id IS NULL AND parent_id IS NULL AND is_template = false`):
- read/written by To-do: `id, name (varchar, NOT translated), description (text, HTML),
  priority (varchar '0'..'3'), state (varchar: 01_in_progress, 02_changes_requested, 03_approved,
  1_done, 1_canceled, 04_waiting_normal), active, sequence (default 10), color (int),
  date_deadline (timestamp, UTC, a Datetime in Odoo 20; demo values like 02:44), 
  date_last_stage_update, date_assign, date_end, displayed_image_id, company_id (NULL for
  to-dos), project_id (NULL; set by conversion, chunk 09), stage_id (NULL for to-dos; Odoo
  refuses stage_id on a private task), html_field_history (jsonb, description versions; NULL on
  all 21 now), create_uid/create_date/write_uid/write_date`.
- written as defaults by Odoo on create, keep the same values: `display_in_project = true`,
  `recurring_task = false`, `is_template = false`, `has_template_ancestor = false`,
  `allocated_hours = 0`, `working_*` 0, `priority '0'`, `state '01_in_progress'`,
  `sequence 10`, `active true`. The analyst should diff a to-do created in Odoo's UI to confirm
  every NOT NULL/default column.
- jsonb columns: html_field_history, duration_tracking, task_properties.

`project_task_user_rel` (model `project.task.stage.personal`; doubles as the assignee m2m):
`id serial, task_id, user_id, stage_id (FK project_task_type, ON DELETE RESTRICT), create_*,
write_*`; UNIQUE (task_id, user_id). One row per assignee; `stage_id` is THAT user's column.
Adding an assignee = insert a row and give it the new user's first personal stage (creating the
user's 7 default stages if they have none). Removing an assignee deletes the row.

`project_task_type` (personal stages when `user_id` set): `name` is **jsonb translated**
`{"en_US": "Inbox"}`; `sequence`, `fold` (NULL on users 2 and 5 for the open stages: treat
NULL as false), `user_id`. Default set per user: Inbox 1, Today 2, This Week 3, This Month 4,
Later 5, Done 6 (fold), Cancelled 7 (fold). Stages with `user_id` must not have project links
(`project_task_type_rel`).

`project_tags`: `name` **jsonb translated** `{"en_US": "Bug"}`, UNIQUE(name) on the jsonb;
`color` int 1-11 random on create (0 = transparent). Odoo looks up tags case-insensitively
(`=ilike`) before creating one. Link table `project_tags_project_task_rel(project_task_id,
project_tags_id)`.

`res_users`: `login, password, active, share, partner_id, company_id`; display name lives in
`res_partner.name` (varchar, not translated). Passwords: passlib `pbkdf2_sha512` modular crypt
format, `$pbkdf2-sha512$600000$<salt ab64>$<hash ab64>` (131 chars, 600000 rounds). Users 1
(__system__) and 4 have empty passwords and are inactive.
Groups: `res_groups_users_rel(gid, uid)` holds direct groups only; implied groups via
`res_groups_implied_rel`. Ids: base.group_user 1, base.group_user_regular 2 (Odoo 20, gates the
To-do menu), base.group_portal 11, project.group_project_user 50, group_project_manager 51.
Admin has only 51 directly (the rest implied).

Chatter: `mail_followers(res_model, res_id, partner_id)` +
`mail_followers_mail_message_subtype_rel(mail_followers_id, mail_message_subtype_id)`;
`mail_message(model, res_id, message_type, subtype_id, author_id, body, is_internal, date,
record_name?, ...)`, `mail_notification` (one per notified partner),
`mail_message_subtype` ids: 1 Messages, 2 Notes, 3 Activities, 29 Task Created, 30 Stage
Changed, 31 In Progress, 32 Changes Requested, 33 Approved, 34 Cancelled, 35 Done, 36 Waiting.
`ir_model` id of project.task = 2146 (`mail_activity.res_model_id`).
Activity types (`mail_activity_type`, name jsonb): 4 To-Do, 1 Email, 2 Call, 3 Meeting,
5 Document, 6 Exception.

## What a create in Odoo writes (from code; analyst to confirm by diff)

- project_task row; creator added to assignees (`project_task.py:create`, to-dos only).
- project_task_user_rel per assignee, then `_populate_missing_personal_stages` sets each to the
  user's first stage (creating their default stages if missing).
- name: from `display_name` keywords (#tag, @user, ! / !! / !!!) when quick-created; else first
  line of description (cut to 97 + "..." over 100 chars); else "Untitled to-do".
- creator's partner subscribed as follower (subtype Messages); assignees other than the
  creator subscribed and sent the "You have been assigned to ..." user_notification (Notes).
- a `notification` message with subtype "Task Created", body
  `<div><p>This new task is not part of any project.</p></div>`.
- `date_assign = now` when it has assignees.
- writes to `state`: `date_last_stage_update = now`. Tracked fields post a message.

## Odoo 20 differences worth knowing

- **No `mail_tracking_value` table.** Field tracking is a `mail_message` with
  `message_type = 'tracking'`, the old/new values rendered into `body` HTML
  (`<div>Invited → <b>Confirmed</b> <i>(Status)</i></div>`, template
  `mail.mail_tracking_template`). Rebuilding tracking = writing that HTML.
- Access rules come from `security/ir.access.csv` (one file, with domains), not
  ir.model.access + ir.rule. To-do rule: full access to own private tasks
  `[('project_id','=',False), ('user_ids','in',user.id), ('parent_id','=',False)]`; read also if
  follower. Tags: everyone reads; write/delete only tags you created that are on no project.
  Personal stages: write only your own.
- `base.group_user_regular` gates the menu; task templates (`is_template`) are excluded.
- `date_deadline` on tasks is a timestamp; `mail_activity.date_deadline` is a date.
- Owl 3 style components (`useProps`, `proxy`, `signal`).

## Odd data

- Two to-dos (78 "Attend a Local Event", 79 "Review Document") sit in admin's Cancelled
  column but have state `01_in_progress`, so the Open filter shows them in the folded
  "Cancelled (2)" strip: column and state are independent in Odoo.
- Done to-dos 83, 84 are in admin's "Done" column (stage 10) with state 1_done; hidden by Open.
- OdooBot (partner 2) follows every to-do and authored all the messages (demo data loaded as
  superuser); user 1 even has its own personal stages.
- The three "Welcome <name>!" to-dos have ~6.9 KB HTML descriptions (onboarding template).
- The systray shows 28 activities for admin across all apps, only 2 on to-dos.
- Installed neighbours add fields to project.task (sale_timesheet: Billable, Sales Order...),
  visible in the custom group-by list but not used by To-do.
