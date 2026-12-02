# Survey: Odoo 20 Project (2026-12-02)

Source: `refs/odoo-source/odoo/addons/project` (models 5,156 lines; `project_task.py` 2,414,
`project_project.py` 1,441) plus the installed modules that extend it. Database: `odoo3-db`,
read-only SELECTs. UI: http://localhost:8070 as Mitchell Admin in an isolated tab; screenshots in
`agents/chunks/project-survey/shots/` (01 projects, 02 a project's board, 03 project ⋮ menu,
04 task form, 05 project form, 06 My Tasks, 07 All Tasks, 08 project Settings tab, 09 project
smart buttons). Nothing was created or changed in Odoo.

Complement mode applies as for To-do: every write equals Odoo's, side effects included.

## 1. Installed modules that touch Project

| module | what it adds to Project | area it belongs to |
|---|---|---|
| `project` | projects, tasks, stages, milestones, updates, collaborators, recurrence, dependencies, sub-tasks, templates, roles, reporting, sharing wizards, portal pages | **Project** (portal pages: Customer portal) |
| `project_todo` | private tasks (to-dos), personal stages | To-do (done) |
| `rating`, `portal_rating` | `rating_rating`, rating requests by email, the customer's rating page | Project (requests, display); Customer portal (the reply page) |
| `hr_timesheet` | timesheets on tasks (`account_analytic_line`), allocated/effective/remaining hours, Task Logs setting, project analytic account | **Timesheets** (read-only figures shown in Project) |
| `sale_project` | Sales Order Item on tasks and projects, project/task from a confirmed SO, "Make Billable", SO smart buttons, milestones invoicing | **Sales** (the task's SO item rule already in `lib/sale_line.rhai`) |
| `sale_timesheet`, `sale_timesheet_margin`, `project_account`, `sale_project_margin` | billing types, employee rate map (`project_sale_line_employee_map`), profitability panel (Estimated / Real Costs) | Sales / Timesheets |
| `project_hr_expense`, `project_purchase`, `project_mrp*`, `project_stock*`, `project_sale_expense` | smart buttons and profitability lines for expenses, POs, MOs, pickings | their own apps |
| `project_timesheet_holidays` | timesheet lines for leaves | Timesheets |
| `project_sms` | SMS templates on task and project stages | around the request |
| `project_mail_plugin` | Outlook/Gmail plugin creating tasks | around the request |
| `project_hr_skills` | skills on project roles / templates | around the request |
| `crm_sale_project` | project from a lead's quotation | CRM / Sales |
| `spreadsheet_dashboard_hr_timesheet` | timesheet dashboard | Timesheets |

## 2. Screens and menus (Project app, groups project user / manager)

- **Projects** (`open_view_project_all`): kanban of project cards (favourite star, name,
  customer, planned dates, "N Tasks" (the label is the project's `label_tasks`), rating smiley
  n/5, remaining allocated hours, tags, ⏱ activity, milestone flag "1/3", manager avatar, status
  dot colour = last update status), list view, favourites first. Card ⋮ menu (managers): view
  Tasks / Milestones / Updates, Reporting, colour, Share (read-only / edit), Settings.
  Shot 01. With "Project Stages" on (it is OFF here) the kanban groups by project stage.
- **A project's tasks** (`action_view_tasks`): kanban by the project's stages (columns from
  `project_task_type_rel`; folded Cancelled), per-column count and state progress bar (green
  done/approved, orange changes requested, red cancelled), "+" quick add per column, "Open"
  filter by default. Card: title, customer, milestone ("Final Phase - 11/28/2028"), deadline
  (relative, red when late), remaining hours ("-35h"), rating smiley, tags, activity clock,
  priority star(s), sub-task count "↳ 0/1", state icon (✓ approved, ! changes requested, ✉
  email received), assignee avatars. Views: kanban, list, calendar, activity, pivot, graph.
  Top ⋮: Configure Project, Convert Project to Template, Import, Export (shots 02-03).
- **Task form** (shot 04, `view_task_form2`): stage bar (clickable), title, priority stars,
  state button (In Progress / Changes Requested / Approved / Cancelled / Done; Waiting when
  blocked), Project, Milestone, Assignees | Tags, Customer, Sales Order Item, Deadline (+
  recurrence toggle), Allocated Time "0h (0%)"; tabs Description, Timesheets, Sub-tasks,
  Blocked By (with dependencies), Extra Info (managers: company, dates, working times);
  smart buttons Sales Order, parent task, recurring tasks, blocked tasks, rating; chatter;
  pager; ⋮ Duplicate, Archive, Delete, Share task, Convert to template.
- **Project form** (shots 05, 08, 09): name, favourite, customer (address, phone, email), tags,
  Project Manager, Planned Date range; tabs Map (Google), Description, Settings (Name of
  Tasks, Project's Email alias, Company, Visibility: Team members only / Team members and invited
  portal users / All internal users / All internal users and invited portal users, Invite
  Portal Users; Allocated Time, Sales Order, Sales Order Item; Tasks Management toggles
  Recurring Tasks, Task Dependencies, Milestones; Time Management: Timesheets, Billable),
  Invoicing tab; smart buttons Estimated Costs, Real Costs, Tasks n/m, Status, and under More:
  Sales Order / Make Billable, Timesheets (hours), Milestones (n/m), Burndown Chart, Sales
  Items, Rating, Customer View; chatter.
- **Project dashboard / updates**: the Status button opens Project Updates (kanban of updates
  with status on_track / at_risk / off_track / on_hold / done, progress %, the right-hand
  panel with milestones, profitability and timesheet totals); New update form with a generated
  description.
- **Tasks › My Tasks** (shot 06): kanban by **personal stages** (Inbox, Today, …): the same
  columns as the To-do board, showing to-dos (lock icon) and my project tasks together.
- **Tasks › All Tasks** (shot 07): list/kanban of every readable task, grouped by project and
  stage, with filters (My Tasks, Followed, Unassigned, Open/Closed, Late, Blocked, …).
- **Reporting** (managers): Tasks Analysis (pivot/graph over SQL view
  `report.project.task.user`), Customer Ratings; per project Burndown Chart and Time by Stage.
- **Configuration** (managers): Settings (Project Stages, Task Logs; shown here, the rest of
  the project feature toggles moved onto each project), Projects (list), Project Templates,
  Project Roles, Project Stages (only with the setting), Task Stages (debug mode only), Tags,
  Activity Types, Activity Plans.
- **Wizards**: share project (collaborators view/edit), share task, delete task stage (archive
  or move tasks), delete project stage, create project from template (map roles to users).

## 3. Models and tables (row counts 2026-12-02)

| Odoo model | table | rows | notes |
|---|---|---|---|
| project.project | `project_project` | 15 | 3 templates (6, 7, 11); 1 archived (4); visibility: portal 12, followers 2, employees 1; 3 company-specific "Internal" projects (8-10) |
| project.task | `project_task` | 162 | 119 with a project (43 to-dos); 13 sub-tasks, 25 in template projects, 2 recurring, 27 with a milestone, 10 archived; states 01_in_progress 97, 02_changes_requested 5, 03_approved 7, 1_done 9, 1_canceled 1 |
| project.task.type | `project_task_type` | 40 | 5 project stages (New, In Progress, Done, Cancelled; Internal for 8-10) + 35 personal stages |
| (rel) | `project_task_type_rel` | 46 | stage ↔ project (stages are shared across projects) |
| (rel) | `project_task_user_rel` | 142 | 85 on project tasks; also holds each assignee's personal stage |
| (rel) | `project_tags_project_task_rel` / `project_project_project_tags_rel` | 44 / 10 | 15 tag links on project tasks |
| project.tags | `project_tags` | 21 | shared with To-do |
| project.milestone | `project_milestone` | 11 | on 4 projects; `sale_line_id`, `quantity_percentage` from sale_project |
| project.update | `project_update` | 11 | status, progress, description (HTML), allocated/timesheet time |
| project.collaborator | `project_collaborator` | 6 | portal partners per project, access_mode view / advanced_edit |
| project.task.recurrence | `project_task_recurrence` | 2 | interval, unit, type, until |
| (rel) | `task_dependencies_rel` | 22 | task ↔ depends-on task |
| (rel) | `project_allowed_internal_users_rel` | 1 | team members for private projects |
| (rel) | `project_favorite_user_rel` | 6 | favourite projects per user |
| project.project.stage | `project_project_stage` | 4 | unused: setting off |
| project.role | `project_role` / `project_role_project_task_rel` | 9 / 19 | template roles |
| rating.rating | `rating_rating` | 8 | all on project.task, 6 consumed, average 2.5 |
| account.analytic.line | `account_analytic_line` | 813 | 802 on projects, 41 tasks, 3,341.5 h; 141 linked to SO lines (Timesheets) |
| account.analytic.account | `account_analytic_account` | 34 | a project with timesheets gets one on create |
| project.sale.line.employee.map | same | 6 | Sales |
| mail.* on project models | `mail_message` | 471 task, 20 project, 12 milestone, 11 update | `mail_followers`: 380 task, 13 project |
| mail.activity | `mail_activity` | 16 task, 2 project | |
| mail.template | `mail_template` | 3 | 28 Request Acknowledgment (on stage New), 29 Task Rating Request (on stage Done), 30 Project Completed |
| mail.message.subtype | | 21 | task: Task Created, Stage Changed, In Progress, Changes Requested, Approved, Cancelled, Done, Waiting, Rating; Update Created; Project Stage Changed; and 10 project-level relation subtypes (parent → task subtype, `relation_field` project_id) |
| ir.cron | | 1 | 38 "Project Stage: Send rating" daily (periodic rating requests) |
| mail.alias | `mail_alias` | 15 for project.task | each project's incoming email alias |

Stored computed columns a task write must keep as Odoo does: `date_last_stage_update`,
`date_end` (folded stage), `date_assign`, `duration_tracking` (JSON time per stage),
`working_hours/days_open/close`, `display_in_project`, `has_template_ancestor`,
`rating_last_value`, `partner_phone`, `email_from`, `sale_order_id`, `sale_line_id`, the hours
columns from hr_timesheet (`effective_hours`, `remaining_hours`, `progress`, `total_hours_spent`,
`overtime`, `subtask_effective_hours`), `state` (`04_waiting_normal` from dependencies).
Project: `last_update_id`, `last_update_status`, `date_last_stage_update`.

## 4. Settings in this database

- Global (Settings › Project): Project Stages OFF (`group_project_stages` not implied); Task
  Logs (timesheets) ON. `base.group_user` implies Milestones, Task Dependencies and Recurring
  Tasks (groups 55, 54, 53), so those are on; each project switches them on itself
  (`allow_milestones`, `allow_task_dependencies`, `allow_recurring_tasks`, `allow_timesheets`,
  `allow_billable`).
- Stage settings: every project stage has `rating_status = stage`; Done (3) has
  `rating_active` and template 29 (rating request on entering Done); New (1) has
  `mail_template_id` 28 (acknowledgement on entering New). `rotting_threshold_days` 0 (off).
- Task properties (`task_properties_definition`): used on no project.

## 5. Roles, groups and record rules (`security/ir.access.csv`; Odoo 20 `ir.access`)

People: Mitchell (2) Project Administrator + Timesheets Administrator; Marc (5) Project User +
"own timesheets"; Monica (6) employee with no project group; Joel (7) portal.

- **Projects**: manager all (crud); employees read `privacy_visibility in (employees, portal)` or
  team member (`allowed_internal_user_ids`; the manager of a private project is added
  automatically); portal: collaborators of invited_users/portal projects; company rule.
  Only managers create, edit, archive and delete projects.
- **Tasks**: manager all tasks with a project, own, templates (crud); project user cud and
  employee read where the project is readable OR I follow OR I am assigned; private tasks read
  for project users; portal: follower or collaborator on invited_users/portal projects
  (Customer portal); company rule. These are already in `table/task.yaml` (chunk 09 + PR D).
- **Stages** (`project.task.type`): everyone reads; managers crud; project users cud only their
  own personal stages.
- **Milestones / updates**: read when the project is readable or I am a team member/manager;
  project users crud the same; managers all.
- **Tags**: employees read, managers crud (already in To-do's tag rule).
- **Collaborators**: managers crud, users read. **Recurrence**: project users crud.
- **Reporting**: managers only.

## 6. Side effects of saves (what complement must write)

- **Task create**: `Task Created` message (subtype 29) by the author, followers: the creator
  (unless OdooBot), assignees (with notice "assigned to you", email/inbox per preference),
  the parent task's followers (sub-tasks), the customer when the stage template mails them
  (follower 700 Acme on task 228, chunk 09); project followers whose subtypes include the
  relation subtype "Task Created" (40) get that subtype on the task and are notified; an
  `access_token` on portal / invited_users projects; personal stage
  rows for each assignee (`_populate_missing_personal_stages`); `date_assign`;
  `display_in_project`; stage's `mail_template_id` (New → template 28 "Request
  Acknowledgment" emailed to the customer, as a message on the task); company from project.
  Already written by `convert_to_task` for one case (lib/convert.rhai, lib/mail/*).
- **Stage change**: `date_last_stage_update`, `date_end` when folded, `duration_tracking`,
  state reset to 01_in_progress unless closed/waiting, tracking message "Stage" (subtype
  Stage Changed 30) notifying followers of it, stage template email, rating request when the
  new stage has `rating_active` and `rating_status = stage` (creates `rating_rating` with an
  access token and emails template 29 to the customer).
- **State change**: tracking with its own subtype (In Progress 31 … Waiting 36); closing a
  recurring task creates the next occurrence (copy with recurrence); unblocks dependants;
  sub-tasks follow when the parent closes (`_inverse_state`).
- **Assignees**: notice per new assignee, personal stages, `date_assign`, follower.
- **Project change** ("transfer"): notice "Task Transferred from Project X to Y" to the new
  project's Task Created followers; stages reset to the new project's first; sub-tasks move.
- **Milestone change**: sub-tasks inherit it; reaching a milestone (all its tasks done
  optional) is tracked on the project chatter.
- **Project create**: analytic account when timesheets are on (hr_timesheet), mail alias,
  collaborator row for the customer on portal visibility, "Project created" message, creator
  follows; favourite rel. Write: archive cascades to tasks; visibility change clears access
  tokens; status change creates a `project.update`; switching off dependencies/recurrence
  resets tasks.
- **Project update create**: message on the project (Update Created subtype 38/43), sets
  `last_update_id`/`last_update_status`, description from a template (milestones, timesheets).
- **Cron**: periodic rating requests (stage `rating_status = periodic`; none here).
- Emails: assignment, Task Created to followers, acknowledgement, rating request, project
  completed. All go through nodo-4's HTTP email path (Decisions, "Email").

## 7. What other areas touch (and are not Project)

- **Timesheets**: logging time on the task's Timesheets tab and in Timesheets app; the stored
  hour totals on the task; allocated time on project; the timesheets smart button; leaves.
  Project shows the hours read-only until the Timesheets area.
- **Sales**: Sales Order Item on task/project (editing beyond the rule already in
  `lib/sale_line.rhai`), "Make Billable", SO and Sales Items smart buttons, projects and tasks
  generated from confirmed SOs, milestone invoicing, profitability (Estimated / Real Costs).
- **Customer portal**: `/my/projects`, `/my/tasks`, project sharing in edit mode for
  collaborators, task share links (`access_token`), the rating reply page (`/rate/<token>`),
  portal chatter.
- **CRM**: project from a lead's quotation (crm_sale_project).

## 8. Shared nodo-4 pieces each part reuses

| Project part | reuses |
|---|---|
| projects list, board | `table/project.yaml` (rule incl. visibility, session `company_ids`, `is_project_manager`), `table/task.yaml` (Odoo's task rule), `task_user`, `task_tag`, `tag`; web `Board.tsx`/`TodoCard.tsx` (columns, drag, quick add, live updates), `PriorityStars`, `palette.ts`, `lib/people.ts`, `lib/task.ts` (`CLOSED_STATES`), `routes.ts` (`/project/...`) |
| task create / quick add | `lib/task/assignees.rhai` (`add_assignee`, personal columns), `lib/mail/followers.rhai` (`subscribe`, `subscribe_adding` for project followers), `lib/mail/notify.rhai`, `lib/tags.rhai`, `lib/convert.rhai` (company, project followers, the create pattern), `lib/sale_line.rhai` |
| task form | `TaskPage.tsx` (route `/project/task/:id`, chunk 09), `ChipFields`, `DeadlineField`, `DescriptionEditor` + `lib/html_history.rhai`, `SaveChangesPrompt`, `save_task.yaml`; review #10 (`useRecordForm`, `lib/task/write.rhai`) lands here |
| stage changes, tracking | `lib/board.rhai` `apply_*` + `lib/odoo_mail.rhai` `tracking` (to move to `lib/task/` per review #11) |
| chatter on tasks and projects | `Chatter.tsx`, 15 chatter actions on `todo_detail`, `lib/task_access.rhai` (`chatter_context`, `require_chatter`); review #8 generalises to `(model, res_id)` and adds `project_record` |
| activities on tasks | chunk 04 actions (now on `todo`), activity view; move to the record table (#8) |
| emails to customers | `lib/email.rhai`, `send_email`, `deliver_email`, `mail_template` table, `email_out`, Mailpit |
| My Tasks | personal stages (`personal_stage`, chunk 07 column dialogs, `delete_column`'s exception for project tasks) |
| calendar / activity views | chunk 08 calendar, chunk 04 activity view |
| access | `tests/access/task.yaml`, session facts from PR D |
| desktop admin | `page/tasks.yaml`, `page/projects.yaml`, menu section Project |
