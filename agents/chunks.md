# Chunks: nodo-4 (Odoo 20 To-do, complement on the same database)

Scope: the To-do app only (`addons/project_todo`) and the parts of `project` and `mail` it uses.
Sizes count what is left after Vantage's own pieces (session sign-in, binder admin pages, row
rules). Lines are estimates: backend = table/action/hook/api YAML and Rhai; frontend = the web
app (`web/<api>/`, React + shadcn/ui). Because this is a complement, every chunk that writes
rows also writes Odoo's side effects (followers, chatter messages, personal-stage rows), see
`agents/survey-notes.md`.

| # | chunk | status | features | depends on | size (screens / tables / lines) | PR |
|---|---|---|---|---|---|---|
| 01 | board: my to-dos by personal stage, list view, quick add, mark done (with sign-in and my default columns) | done | 32: all built or partly (gaps in features.md); side by side in shots/side-by-side-*.png | | 2 / 12 / 1,500 backend + 2,300 frontend | |
| 02 | to-do form: title, stage bar, priority, done, assignees, tags, deadline, description editor, archive/duplicate/delete, version history | done | 31: 26 built, 2 partly, 3 in later chunks (06, 09, 03); side by side in shots/ | 01 | 1 / 1 new (html history in project_task) / 600 + 1,400 | |
| 03 | chatter on a to-do: messages, notes, followers, attachments, tracked changes, toggle panel | done | 47: 33 built, 2 partly (link cards won't; Activity = 04), 4 postponed (upload, open/download/preview, zip, cover: files rule 2026-11-28), 8 won't; side by side in shots/ | 02 | 1 panel / 6 + 4 new (subtype, reaction, bookmark, message_attachment) / 1,000 + 1,500 | |
| 04 | activities: schedule/mark done on a to-do, card activity badge and column progress bar, activity view, "Add a To-Do" from anywhere (wizard + Alt+Shift+T), systray To-Do group | done | 32: 25 built (22 + 3 from 01), 4 won't, 1 postponed (files), 2 not in Odoo 20; 6 wireframes approved; UX review (6 better, 7 same, 1 worse → fixed); side by side in shots/ | 01, 03 | 4 (dialog, view, menu, add dialog) + 2 popovers / 1 new (activity_type) + 3 query tables (activity_cell, my_todo_activity, todo_activity exists) / 900 + 1,600 | |
| 05 | sharing with colleagues: assignees, @user in quick add, each assignee's own stage, assignment notice, follower visibility | done | 28: 25 built, 2 partly (avatar photos wait on files), 1 not yet (avatar card: around the request); Q-S1/Q-S2 answered; UX review (3 better, 3 same, 1 bug fixed) | 01, 03 | 0 (fields on 01/02) / 0 new / 500 + 400 | |
| 06 | tags: picker with recently-used first, #tag create in quick add, tag colours (click to recolour), own-tag edit rule | done | 31: built except 2 in chunks 08/09; Q-T1..T10 answered; My tags approved; 149 scenarios + 132 access green, also on server 1.16.6; UX review not run (the reviewer was stopped) | 01 | 1 dialog (My tags) / 0 new (expr columns on person and tag; session.lang) / 450 + 800 | #4 |
| 07 | my columns: add, rename, fold, reorder, delete (Odoo To-do has no move-or-archive wizard for personal columns: delete moves the cards to the previous column, Q-C4) | done | 23: 21 built, 2 won't (wizard, archive: Q-C4); wireframe approved; all tests green incl. 1.16.6; UX review not run | 01 | 2 dialogs / 0 new (name_local on personal_stage) / 300 + 500 | #5 |
| 08 | calendar: to-dos by deadline, day/week/month/year, quick create on a date, popover | reviewing | 29: 24 built (2 gaps in features.md), 3 reuse built actions, 1 won't (resize, Q-K6), 1 won't apply; Q-K1..K7 answered; 3 wireframes approved; 172 scenarios + 142 access green, also on 1.16.6; UX review not run | 01 | 1 (+ dialog, popover, phone day list) / 1 query table (unusual_day) / 60 + 1,300 (FullCalendar) | #6 |
| 09 | convert to a project task: dialog (project, assignees, tags), company set from project; the email service; the first task screen | building (email service PR, then "Convert to task" PR) | 29: 24 built, 3 partly, 1 won't (create project, Q-V4), 1 won't apply; Q-V1..V8 answered; 2 wireframes approved; convert_to_task writes what Odoo wrote for 224-226 (compared row by row on 227-229), save_task, /task/:id; scenarios green incl. convert_nodo.yaml (18 steps), strict CI exit 0; access green. Left for a follow-up PR: the task chatter for readers who aren't assignees (7 chatter read rules), Follow / follower and message editing on tasks | 02 | 1 dialog + 1 page (task) / 8 new (project, task, task_user, task_tag, sale_line, mail_template, email_out, action_log; mailer datasource) / 1,300 + 1,100 | |
| 10 | card colour and cover image: colour picker in card menu, set cover from an attached image | built (branch part-10-colour) | 22: 19 built (2 of them by earlier chunks: duplicate and conversion keep the colour), 3 postponed (cover image: files rule, 2026-11-28). Q-L1..L3 answered (left-edge line; line + picker on list rows; calendar dot); wireframe approved. set_color writes only color/write_uid/write_date as Odoo (nothing when unchanged); colour.yaml green incl. set-colour and 3 what-ifs (206 scenarios / 357 steps green, strict 1.16.6 exit 0); 187 access cases green; web 128 unit tests + tsc green; checked end to end on to-do 230 (board, list, key C, phone sheet, calendar month/week/year/phone, live between tabs). Odoo's own ⋮ tick not looked at (the agent may not sign in to Odoo) | 01, 03 (attachments, cover only) | 0 new screens (card menu grid, list row menu, phone sheet, calendar dot) / 0 new tables / 25 + 450 | |

Order: 01 board first (what the user asked to see), then 02 form, 03 chatter (complement needs
the chatter side effects early), 04 activities, 05 sharing, 06 tags, 07 columns, 08 calendar,
09 conversion, 10 colour/cover. 05-08 are independent of each other after 01.

What 01 folds in at Vantage's minimum (no spec round of its own):
- sign-in: `session:` over `res_users` (login, `password` in passlib `$pbkdf2-sha512$600000$...`
  format), only active internal users (`share = false`, `active = true`); stock sign-in screen.
- who I am: `res_users.partner_id` -> `res_partner.name` (avatar initials).
- my columns: on first need, create the seven default personal stages for me (Inbox, Today, This
  Week, This Month, Later, Done (folded), Cancelled (folded)) exactly as Odoo does.
- row rule: I see a to-do only if I am in its `project_task_user_rel` (to-dos: `project_id IS
  NULL`, `parent_id IS NULL`, `is_template = false`).

## Around the request

Not in any chunk; ask the user once, recommendation "leave it out":

- Onboarding "Welcome <name>!" to-do generated for each new internal user from the
  `project_todo.todo_user_onboarding` template (the three existing ones stay as data).
- Digest email tip "Create to-dos from anywhere".
- Outgoing email: sending the assignment / follower notification emails (Odoo's mail queue and
  cron). We can write the chatter rows; actually sending mail is the platform's job.
- Discuss / Messages systray, the inbox of notifications, chat windows.
- The global Activities systray for other apps (we only rebuild the To-Do group, chunk 04).
- From chunk 04's study: the command palette's "Activity" (a personal activity on no record),
  "View all activities", activity plans (only HR has them here), the Activity Types settings
  screen, calendar events from the Meeting type (Q-A2).
- Odoo shell: app switcher, command palette (beyond the Alt+Shift+T shortcut), company switcher
  ("My Company (San Francisco)"), user menu, preferences, language, time zone settings,
  password change, two-factor sign-in, API keys.
- User administration: creating users, groups (`base.group_user_regular`, project roles).
- PWA share target "share to To-Do" from the phone's share sheet.
- Collaborative real-time editing and the whiteboard in the description editor.
- Export to spreadsheet from the list's action menu; "Save search" favourites; custom filter
  builder and custom group-by over any field.
- The Project app itself (projects, project tasks, portal/customer sharing, ratings, timesheets,
  sales order links): only reached through chunk 09.
- Odoo's portal notification button rule (`_notify_get_recipients_groups`: no portal access
  button on to-do mails) matters only if we send emails.

## Project

Scope: Odoo 20's Project app (`addons/project` and the parts of `rating`, `mail` and
`hr_timesheet` it shows), on the same database, complement mode. Survey:
`agents/project-survey.md`; questions before P01: `agents/project-questions.md`. Sizes count
what is left after Vantage's pieces and after what To-do and the architecture PRs already
share (project and task tables with Odoo's rules, the follower/notice/assignee writers, the
task screen, the chatter, the email path). Lines: backend + frontend (`web/nodo/`).

| # | chunk | status | features | depends on | size (screens / tables / lines) | PR |
|---|---|---|---|---|---|---|
| P01 | projects and a project's task board: Projects kanban (cards: favourite, customer, dates, task count, tags, manager, status dot, rating, milestone n/m, remaining hours) and list; favourite toggle; open a project → its board by the project's stages (folded columns, counts, state progress bar, Open filter, search); cards as Odoo's (customer, milestone, deadline, hours, tags, priority, state icon, sub-task count, assignees); drag between stages (stage, date_last_stage_update, duration_tracking, state reset, tracking message); priority and state from the card; quick add per column (Task Created, followers incl. project followers, assignee notices, token on portal projects) | built (2026-12-02, branch project-01-boards, one PR: overview, board on the shared Board, side panel, move/state/priority/colour/quick add/star, events in SQLite; 393 scenario steps, 208 access cases, 150 web tests green; repeating tasks' next occurrence; architecture review fixes applied; UX review not run yet) | survey § 2; folds in: the Project area in the web Shell (area switcher, `/project`), project users/managers only (session flags from PR D), the generic board (Q-P3) | To-do 01 (board), 09 (task table, rules) | 2 (projects, board) + quick add / 2 new (task_stage over project_task_type + rel, project_favorite) + project tags link / 800 + 1,800 | |
| P02 | the full task form: extend `/project/task/:id` (no replacement): clickable stage bar, state menu, project (transfer notice), milestone (pick existing), assignees, tags, customer, Sales Order Item (rule as now), deadline, allocated time (read-only hours), description editor, Extra Info (managers), pager, ⋮ duplicate / archive / delete; New task from the board's New button, landing on it; explicit Save | built 2026-12-02 (Q-F1..F5 answered; `useRecordForm` shared with the to-do panel, field appliers in lib/task/write.rhai, lib/task/move.rhai and copy.rhai, 6 new actions; 31 task_form steps and 12 new access cases green, strict test exit 0; e2e on throwaway tasks 252-255 checked against Odoo's 250; milestone picking moved to P09; architecture and UX reviews not run yet) | `useRecordForm` and `lib/task/write.rhai` (review #10), tracked fields map per model | P01 | 1 page + New dialog / 0 new / 900 + 1,200 | |
| P03 | customer emails on stage changes and ratings: stage template (New → Request Acknowledgment), rating request on entering Done (`rating_rating` row, token, template 29), rating smiley on cards and the task's rating button, project rating average; the customer's reply page is the Customer portal's; nodo's sender (the event processor: retries, giving up, audit) | built 2026-12-02 (Q-E1..E3 answered: no schedule, a desktop "Send pending emails" button on Pending events with Send again / Try again / Skip per event; rating emails held; sender Mitchell in lib/mail/sender.rhai. lib/mail/templates.rhai renders 28 and 29 byte for byte as Odoo's 5339 / 5335; rating rows as Odoo's 9; Convert to Task emits the stage event; send_email retired into send_pending_emails; card smiley, Last rating chip and list, API without tokens. 271 scenario steps, 232 access cases, 174 web tests, strict test exit 0; e2e: 6 emails delivered to the Mailtrap sandbox, rating 11 on throwaway task 256; architecture and UX reviews not run yet) | email path (Decisions, "Email"), `mail_template` rendering | P01, P02 | 0 new screens (rating list on task) / 2 new (rating, stage templates) / 600 + 400 | |
| P04 | My Tasks and All Tasks: My Tasks = my personal columns with my to-dos and project tasks together (Q-P4); All Tasks list/kanban grouped by project and stage, filters (mine, followed, unassigned, late, blocked, open/closed) | built 2026-12-02 (Q-M1..M3 answered: to-dos reorder, tasks snap back; no drag on All Tasks; board and list only. Shared pieces: AppHeader + Project nav, CardMenu, useOptimistic, Avatar/AvatarStack, KindLine, useMyColumns, useCardLookups, lib/cardActions.ts, lib/board/order.rhai, rec::delete_links. Table `work_card`, action `move_my_card`, `quick_add_task` stage optional + `personal_stage_id`; pages /project/my-tasks (board, list, panels) and /project/tasks (list 80 a page, board by project). 278 scenario steps, 245 access cases, 190 web tests, strict test exit 0; e2e: to-do 260, 262 and task 261 quick-added and moved, rows as Odoo's 257-259; architecture and UX reviews not run yet) | personal columns of To-do 07, `delete_column`'s project-task exception; new read-only table `work_card` (both kinds), new action `move_my_card`, `quick_add_task` gains `personal_stage_id`; the reviews' "later (P04)" items (AppHeader, CardMenu, board order) | P01, To-do 07 | 2 / 1 new (work_card) / 350 + 1,100 | |
| P05 | chatter and followers on projects: chatter generalised to `(model, res_id)` (review #8: `project_record`, actions on the record table, `Chatter` takes `{ model, resId }`), follow a project with its subtypes (Task Created, Stage Changed, Update Created…), activities and file list on tasks and projects | built 2026-12-02 (Q-H1..H7 answered as recommended. Groundwork: board_task folded into work_card (4 card actions on it), model ids from ir_model, per-model message builders, the 21 chatter/activity/file actions top-level with model + res_id (lib/mail/records.rhai `chatter` / `require`), task follows take the project's preferences; P04 #9 task-rule spike left for later. New table project_record (Odoo's project read rule), raw-SQL "task OR project" rule in message + lib/access/chatter_rule.rhai (follower, attachment, activity), task_activity folded into activity; project follow / unfollow / remove / preferences reach the project's active tasks; page /project/:id/about. 285 scenarios run, 249 access cases, 195 web tests, strict test exit 0; e2e: messages 5444/5445 on R&D as Odoo's 5442/5443, Renovations preferences and unfollow as Odoo's rows; architecture and UX reviews not run yet) | review #8, #11 (lib split) | P02 | 1 page (project about) / 1 new (project_record) + rule change on 4 chatter tables / 900 + 600 (~55 files, 2-3 PRs) | |
| P06 | create and edit projects (managers): project form (name, customer, tags, manager, planned dates, description, Settings tab: task label, company, visibility, team members, feature toggles), create (analytic account when timesheets on, mail alias row, customer collaborator, Project created message), archive (tasks too), delete, colour, land on the new project; also convert's "create a project" (Q-V4) | built 2026-12-02 by the implementer, not committed (create_project, save_project, archive/unarchive/delete_project; New project dialog, editable project page with Settings, Archived chip, convert's "+ New project…"; project_edit.yaml 40 steps green, tests/access/project_edit.yaml 21 cases green; duplicate → P15, colour won't (Q-P6-4/6); architecture review's 9 pre-PR fixes applied, UX review not run) | survey § 6 | P05 | 1 page + New dialog / 4 new (collaborator, allowed users rel, analytic account, mail_alias) / 800 + 1,000 | |
| P07 | columns on a project board (managers): add, rename, fold, reorder, delete (wizard: archive or move the tasks), stage settings (email template, rating) | built 2026-12-02 by the implementer, not committed (add/save/move/delete/archive/unarchive_stage with a server-side Undo token; the project board reuses To-do's column UI through lib/useColumnTools.tsx; project_columns.yaml 44 steps green, whole suite 618 steps green; tests/access/project_columns.yaml 19 cases green, all 293 green; architecture review's 7 pre-PR fixes applied (one shared undo store, counts table, archived stages skipped server-side); checked against Odoo on project 20; Q-P7-4 won't, sharing and the archived-columns list wait for P17; task can_* verdicts and form-value helpers left for their own PR; UX review not run) | To-do 07 dialogs and `ColumnsGallery` | P01 | 2 dialogs / 0 new / 400 + 400 | |
| P08 | sub-tasks: Sub-tasks tab (add, open, close), card counter n/m, parent link and breadcrumb, sub-tasks inherit followers and milestone, closing the parent closes them, `display_in_project` | not started | | P02 | 1 tab / 0 new / 400 + 600 | |
| P09 | milestones: per-project list (add, rename, deadline, reached), milestone on tasks, card flag, project's Milestones n/m button, tracking on the project chatter | not started | | P02, P06 | 1 dialog + field / 1 new (milestone) / 350 + 500 | |
| P10 | task dependencies: Blocked By tab, Waiting state (`04_waiting_normal`) and unblocking, blocked-tasks button, no cycles | not started | | P02 | 1 tab / 1 new (rel) / 300 + 400 | |
| P11 | recurring tasks: Repeat every … until …, next occurrence when one closes, recurring tasks button | not started | | P02 | fields on form / 1 new (recurrence) / 400 + 300 | |
| P12 | project status and updates: status dot, Project Updates list, New update (status, progress, generated description), status change writes an update, Update Created message | not started | | P06 (P09 for the milestone part of the description) | 2 (updates, form) / 1 new (update) / 450 + 700 | |
| P13 | other task views of a project: list (inline edits), calendar, activity view | not started | To-do 08 calendar, To-do 04 activity view | P01, P05 | 3 views / 0 new / 150 + 600 | |
| P14 | sharing a project (internal side): Share project wizard (invite portal users read-only or edit), collaborators list, share a task link; what the customer then sees is the Customer portal's | not started | | P06 | 1 wizard / 0 new (collaborator from P06) / 300 + 400 | |
| P15 | project and task templates: convert a project to a template and back, create a project from a template (role → people), task templates | not started | | P06, P07 | 2 dialogs / 2 new (role, role rel) / 600 + 500 | |
| P16 | reporting (managers): Tasks Analysis (pivot / graph), Burndown, Time by stage, Customer Ratings | not started | query tables over Odoo's views' SQL | P01 (P03 for ratings) | 4 / 3 query tables / 400 + 900 | |
| P17 | configuration (managers): project tags (reuse To-do's tags), project roles, activity types for projects | not started | | P01 | 2 lists / 0 new / 150 + 300 | |

Order: P01 first (what the user asked to see: projects and their boards), then P02 (the task
form everyone opens next), P03 (stage emails: until it lands, P01 handles stages that email
the customer as Q-P2 decides), P04, then P05 before P06 (the project form shows its chatter).
P07-P17 depend only on what the table lists; P08-P11 are independent of each other after P02.

What P01 folds in at Vantage's minimum: sign-in and session facts as To-do (PR D's
`is_project_manager`, `is_project_user`, `company_ids`, `partner_id`); the Project app shown
to project users and managers only (Monica reads tasks she follows, as now, but gets no
Project area); `/` goes to the last area used.

**Other areas, not in Project** (shown read-only in Project where Odoo shows them):
- **Timesheets**: Timesheets tab and logging time, allocated time editing, the hour totals on
  tasks (`effective_hours`, `remaining_hours`, `progress`), the project Timesheets button,
  leaves (`project_timesheet_holidays`), timesheet dashboard.
- **Sales**: editing or creating the Sales Order Item, Make Billable, Sales Order and Sales
  Items buttons, projects and tasks from confirmed orders, milestone invoicing, the employee
  rate map, profitability (Estimated / Real Costs), the Invoicing tab.
- **Customer portal**: `/my/projects`, `/my/tasks`, project sharing in edit mode, task share
  links, the rating reply page, portal chatter.
- **CRM**: project from a lead's quotation.

### Around the request (Project)

Not in any chunk; ask the user once, recommendation "leave it out":
- Project Stages (stages for projects themselves; the setting is off in this database) and
  the Project Stages configuration and "Project Completed" email.
- Each project's incoming email alias (mail gateway creating tasks from emails); P06 only
  writes the alias row Odoo writes.
- The Map tab (Google Maps) on the project form.
- Task properties (custom fields per project; none used here).
- Import / Export, spreadsheet export, saved favourite filters, custom group-by.
- SMS on stages (`project_sms`), the mail plugin (`project_mail_plugin`), skills on roles
  (`project_hr_skills`).
- Smart buttons and profitability lines from Purchase, Manufacturing, Inventory and Expenses.
- Activity Plans for projects (none defined here), the onboarding tour, digest tips.
- Rotting (stage `rotting_threshold_days`; 0 everywhere here).
- Periodic rating requests by the daily cron (no stage uses them here).
