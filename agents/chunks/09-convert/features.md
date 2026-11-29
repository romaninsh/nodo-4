# Chunk 09: convert to a project task, features

Odoo 20 To-do's "Convert to Task" (to-do form, ⋮ menu): a dialog on the same `project.task` row
(Project, Assignees, Tags) whose button saves it with a project and sets the project's company.
Code: `project_todo/static/src/views/todo_form/todo_form_controller.js:actionMenuItems`,
`project_todo/views/project_task_views.xml:project_task_view_todo_conversion_form`,
`project_todo/models/project_task.py:action_convert_to_task`, the write's side effects in
`project/models/project_task.py`, `sale_project` and `sale_timesheet`, the stage email in
`mail` (`_track_template`, `mail_mail`).

Studied 2026-11-29 04:13-04:18 as Mitchell Admin, isolated tab; to-dos 224, 225, 226 converted
(the reference rows). The user answered Q-V1..Q-V5 the same day (questions.md "Answered"):
nodo-4 converts as Odoo does, sends the customer email through its own email API, links the
sales order item by Odoo's rule, and lands on the new task, which brings the first task screen.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| "Convert to Task" in the to-do panel's ⋮ menu, after Version History; Project users only (Mitchell, Marc; not Monica); to-dos only | panel ⋮ | todo_form_controller.js:actionMenuItems | res_groups_users_rel | built | tests/access/chatter.yaml (Convert offered) | convert.md; `person.is_project_user` |
| Not on board cards, list or calendar menus | | (form only) | | won't apply | | Odoo has it on the form only |
| With unsaved changes, asks Save / Discard / Keep editing first (Odoo saves silently) | panel | form autosave | | built | | convert.md; explicit-save rule |
| Dialog "Convert to Task": Project (required, focused), Assignees, Tags, Convert to Task / Discard / × | dialog | conversion form view | | built | | convert.md; mockups/convert.html §2 |
| Empty project refused ("Choose a project"; Odoo: "Missing required fields") | dialog | required field | | built | convert_nodo.yaml#convert-refusals | convert.md |
| Project picker: Odoo's projects and order (active, not templates, not internal timesheet projects, my companies, readable: managers all, others "all internal users" projects or as team member); one line under it naming the consequences | dialog | hr_timesheet domain; project rules | project_project, project_allowed_internal_users_rel | built | convert_nodo.yaml#convert-refusals; tests/access/chatter.yaml (project) | convert.md; table `project` |
| Create a project from the picker | | | | won't | | the user, Q-V4: existing projects only for now (Project area) |
| Tags picker: the project's tags first ("In this project"), then others; new tag by typing; click to recolour | dialog | project_tags.py:name_search | project_tags, rel | built | | convert.md; chunk 06's `set_tag_color` |
| Assignee and tag changes saved with the conversion (notice, follower, personal stage row, date_assign) | | write user_ids / tag_ids | project_task_user_rel, rel, mail_followers, mail_message | built | convert_nodo.yaml#nodo-converts-assignee | convert.md (226) |
| Conversion writes project, first stage, company, state/stage stamp (not when done), duration tracking, access token | | write project_id; computes; action_convert_to_task | project_task | built | convert_nodo.yaml#nodo-converts-* | convert.md (224-226) |
| Customer (billable projects only) and phone | | sale_project _compute_partner_id | project_task.partner_id, partner_phone | built | convert_nodo.yaml#nodo-converts-customer, -billable | sale-line.md |
| Sales order item by Odoo's rule (project's item, else the customer's newest service line with hours left) and its order | | sale_project / sale_timesheet _compute_sale_line, _compute_sale_order_id | project_task.sale_line_id, sale_order_id | built | convert_nodo.yaml#nodo-converts-billable, -fallback-line | sale-line.md; `lib/sale_line.rhai` |
| One tracking message "Stage Changed": Assignees (if changed), Project, Stage, Customer, Sales Order Item | chatter | mail tracking | mail_message (subtype 30) | built | convert_nodo.yaml#nodo-converts-* | convert.md |
| Project followers become task followers (subtypes mapped); "Task Converted from To-Do" to followers of "Task Created" | | _message_auto_subscribe; write message_notify | mail_followers, subtype rel, mail_message | partly | convert_nodo.yaml#nodo-converts-customer, -billable | convert.md (225: Joel, no subtypes). Followers and their mapped subtypes: built (`project.follower_map`). "Task Converted from To-Do" is written from Odoo's code (no follower of the demo's projects has "Task Created", so no Odoo row to compare with): unverified |
| Assignees outside the project's company, and portal assignees not following the project, removed | | write | project_task_user_rel | built | | convert.md |
| The first stage's "Reception of <title>" message to the customer (follower, partner rel, notification); "Dear customer" with no recipient when none | chatter | _track_template (template 28) | mail_message, rel, mail_followers, mail_notification | built | convert_nodo.yaml#nodo-converts-customer, -assignee | email.md |
| The email is sent by nodo-4 through its email API (`email_out` → Mailpit in dev/demo), from the audited `send_email` action; notification `ready` → `sent`, no queued email Odoo could send | | (Odoo: mail queue, SMTP) | mail_notification, mail_mail | built | convert_nodo.yaml#nodo-converts-customer; email.yaml | email.md; ours (the user, Q-V2). The conversion calls it after its atomic block; checked live: Mailpit caught "Reception of Impl9: convert to Office Design" |
| A failed send: notification `exception` with failure_type and the reason (red envelope); never thrown, so the caller's work stands; a warning toast after converting | chatter, toast | | mail_notification | built | convert_nodo.yaml#nodo-converts-email-fails | email.md; Q-V6. Built in send_email; the conversion returns the outcome and the task screen shows the warning toast. A provider that can't be reached at all holds the send (FEEDBACK.md) |
| The provider is swappable: URL and key in the profile's secrets (`SECRET_MAILER_URL`, `SECRET_MAILER_TOKEN`), the request body in one expression (`table/email_out.yaml`); Mailpit in Docker for dev (`scripts/mailpit.sh`) | | | | built | | ours (Q-V2) |
| Each send and each attempt in the audit log (`action_log` in our SQLite file: who, when, message, recipient, sent or the reason) | | | | built | (checked live) | ours (Q-V2, Q-V6); `log_events:` in application.yaml |
| The email's body: "Your Task", the title (no link yet: one slot, `lib/email.rhai:record_link`), the message, the company's name and email; text part from the HTML | | (Odoo: mail.mail_notification_light) | | built | email.yaml#renders | Q-V8 A; the Reception template's text comes with the conversion |
| "Send again" on my own message whose email failed (Odoo's Retry), in the web chatter: the red line with who and why, the button, a toast "Email sent"; the envelope green / grey / red beside the time with each recipient | chatter | (Odoo: mail.resend.message) | mail_notification, mail_mail | built | email.yaml#send-again and its what-ifs | Q-V6. On an email Odoo queued and failed, nodo-4 takes it over: Odoo's mail_mail row is removed (as Odoo does after a send), so Odoo's Retry finds nothing to send twice |
| After converting, land on the new task (`/task/:id`) with a toast naming the project and the email outcome | page | (Odoo opens the Project task form) | | built | (display) | after-conversion.md; the user, Q-V5 |
| First task screen: stage bar, title, stars, state, Project, Assignees, Tags, Customer, Sales Order Item, Deadline, Description, our chatter | page | view_task_form2 | project_task (+ joins) | partly | convert_nodo.yaml#nodo-converts-billable (save_task) | task-screen.md; mockups/task.html; Q-V7. Built: `/task/:id` (pages/TaskPage.tsx), title, stars, assignees, tags, deadline, description edited with Save / Discard (save_task: Odoo's tracking note), stage bar with time, state, project, customer, sales item read-only. Not yet: the description's Version History on tasks, activities in its chatter |
| Task screen access as Odoo's (managers all; others: readable project, follower or assignee; plain employees read only) | | project ir rules | | built | tests/access/chatter.yaml (task cases) | task-screen.md |
| Chatter works on project tasks for anyone who may read them | chatter | mail access | | partly | tests/access/todo_detail.yaml | task-screen.md. Built: the chatter actions on `todo_detail` (post, note, react, bookmark, read marks, Unfollow, Send again) check Odoo's task rules (lib/task_access.rhai); `todo_detail` opens a task for its readers. Left for the next PR (file budget): the chatter's read tables (chatter_message, follower, follower_subtype, notification, reaction, bookmark, attachment) still show a task's chatter only to its assignees; Follow, Add/Remove followers, edit / delete / pin messages on tasks (they run on `todo`) |
| The converted task leaves board, list, calendar and activities for everyone, live | board | To-do domain | | built | (display) | after-conversion.md; already true |
| nodo-4's to-do actions refuse a converted to-do | | | | built | convert.yaml#converted-in-odoo | after-conversion.md |
| A converted to-do's old link opens its task (when readable); an open panel of a to-do converted elsewhere says so and can't save | panel | | | built | (display) | after-conversion.md; ours |

Status (2026-11-29, PR "Convert to task"): 29 rows: 24 `built`, 3 `partly` (project followers'
"Task Converted from To-Do" unverified; the task screen without Version History and activities;
the task chatter for readers who aren't assignees, and Follow / follower and message editing
on tasks), 1 `won't` (create a project, Q-V4), 1 `won't apply` (menus other than the form's).
Ours among them: explicit save before the dialog, "Choose a project" and the consequences
line, grouped tags, sending through nodo-4's email API, the converted link and stale-panel
handling. The scenarios are in `tests/scenarios/convert_nodo.yaml` (fixture `convert`); the
draft `scenarios-draft.yaml` is superseded by it and can be deleted.
