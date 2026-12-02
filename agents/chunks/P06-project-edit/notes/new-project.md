# New project: the dialog and what creating a project writes

Studied 2026-12-02 in Odoo 20 as Mitchell (isolated tab, closed after), in
`refs/odoo-source/odoo/addons/{project,hr_timesheet,sale_project,sale_timesheet,mail}`, and in
the database before and after (projects 16, 17, 18: agents/README.md "Test records").
Shots: `shots/02`-`04`, `16`, `17`.

## What Vantage already does
- Dialogs, the date range and the pickers are the web app's own components (`ChipFields`,
  `DeadlineField`'s calendar, the customer picker of the task form, P02). Nothing to build in
  Vantage.
- One `kind: script` action with `atomic: true` writes every row of the create, or none.
- `session.is_project_manager` (PR D) says who may create; the project table's write-only rule
  and `lib/access/body_checked_actions.yaml` keep everyone else out.
- Navigation to the new record is a route change in the web app (Decision "land on new entities").

## What Odoo shows

**Projects › New** is a split button: "New Project", then "Project Templates" (Kitchen Assembly,
Product Launch Campaign, Sales Order: P15's). The same menu sits on Configuration › Projects.
Managers only (project users get no New).

"New Project" opens **Create Project** (`project_project_view_form_simplified_footer`, action
`open_create_project`, context `{"default_type_ids": []}`):
- **Name** (big, required, placeholder "e.g. Office Party");
- **Customer** ("Select who to bill...": companies and contacts, "Create …", "Search more...",
  plus a "Search Worldwide" company lookup);
- **Planned Date**: a start → end range; if one is given the other is required;
- **Project's Email**: alias name @ alias domain (no domain is configured here, the list is empty);
- buttons **Create project** (hotkey Q) and **Discard**.

"Create project" saves and opens the new project's **task board** (`action_view_tasks`). The
board of a new project is EMPTY: "No stage yet, let's create some!", an inline "Stage…" input
and "See examples" (13 ready-made column sets: Software Development, Agile Scrum, …). Shot 17.

## What creating writes (project 16 at 14:28:38, 18 at 14:35; all rows one timestamp, Mitchell)

Order inside Odoo's create: analytic account, alias, project, collaborator, messages.

| row | values |
|---|---|
| `account_analytic_account` (when Timesheets is on, the default, and not a template; hr_timesheet `create`) | `name` = the project's name jsonb, `plan_id` = `ir_config_parameter` `analytic.project_plan` (1), `root_plan_id` = the plan's root (1), `company_id` = the project's (NULL), `partner_id` = the customer (10 on 16; NULL on 18), `code` NULL, `active` true, stamps |
| its chatter | message "Analytic Account created" (`<p>Analytic Account created</p>`, model `account.analytic.account`, `notification`, subtype 2, internal, notify message id, no company, no signature, author Mitchell); follower Mitchell (partner 3) with subtype {1} |
| `mail_alias` (NOT NULL `project_project.alias_id`) | `alias_model_id` 2146 (project.task), `alias_parent_model_id` 2149 (project.project), `alias_parent_thread_id` = project id, `alias_defaults` `{'project_id': 16}` (Python repr, single quotes), `alias_contact` `everyone`, `alias_status` `not_tested`, `alias_incoming_local` false, `alias_domain_id` = the company's alias domain (none here: NULL), `alias_name` / `alias_full_name` NULL unless typed (16 had "AnalystP06 Quick" → `analystp06-quick`), stamps |
| `project_project` | `name` {"en_US": …}, `label_tasks` {"en_US": "Tasks"}, `privacy_visibility` `portal`, `user_id` = me, `sequence` 10, `active` true, `last_update_status` `to_define`, `stage_id` 1 (the first project stage "To Do", even with Project Stages off), `date_last_stage_update` now, `duration_tracking` `{"d": "<now>", "s": 1}`, `allow_timesheets` true, `account_id`, `alias_id`, `timesheet_product_id` 200 (sale_timesheet's default "Service on Timesheets", always on create), `billing_type` `not_billable`, `allow_billable` true when a customer was picked (the dialog's onchange) else false; `partner_id`, `date_start`, `date` as given; `company_id`, `color`, `description`, `allow_milestones`, `allow_task_dependencies`, `allow_recurring_tasks`, `is_template`, `access_token`, `allocated_hours`, `sale_line_id`, `reinvoiced_sale_order_id` all NULL |
| `project_collaborator` (visibility portal or invited_users AND a customer) | `partner_id` = the customer, `access_mode` `view` (collaborator 7 on 16, 8 on 18) |
| message "Project created" | `<p>Project created</p>` on project.project, `notification`, subtype 2, internal, notify message id, no company, no signature, no subject |
| follower | the **project manager** (Odoo creates with `mail_create_nosubscribe`, so the creator follows only because the dialog makes them manager), subtype {1} |
| NOT written | no `project_task_type` / `project_task_type_rel` rows (the dialog's `default_type_ids: []`), no favourite, no access token, no notification, no email |

Odoo's model default (`_default_type_ids`) creates four NEW stages for a project created any
other way (a many2one "Create …", e.g. the to-do conversion's project picker, Q-V4): New (seq 5),
In Progress (10), Done (15), Cancelled (20, folded), each its own `project_task_type` row with
the rel row. From the code, not tried (it would have needed a conversion in Odoo).

## Anti-patterns left behind
- **A new project opens on an empty board** whose only action is "create stages": the manager
  lands on a dead end until P07 (columns) exists in nodo. Q-P6-1.
- **The customer field means "who to bill"**: picking a customer silently switches Billable on
  (sale_project's onchange) and, on a shared project, invites the customer as a collaborator,
  without a word. nodo writes the same rows but says so under the field once a customer is
  picked: "Acme Corporation is invited to see this project, and it is marked billable."
- **"Project's Email"** asks for an alias with no domain configured: a field that does nothing.
  Left out (around the request).
- "Search Worldwide" (company lookup through Odoo's IAP service): left out.

## Our design

**Where**: the Projects overview's toolbar gets **New project** (managers only; Marc and
Monica don't see it). Keyboard: `N` on the overview. Phone: a full-screen sheet.

**Dialog "New project"** (mockups/new-project.html): Name (required, autofocus), Customer
(the task form's customer picker: companies and contacts; no create), Planned dates (start and
end together, end not before start), Create project (primary, Ctrl+Enter) / Cancel. Errors:
"Give the project a name", "Pick both dates, or neither", "The end date can't be before the
start date". After create: land on the new project (Q-P6-1 says where).

**Action `create_project`** (new, `kind: script`, `atomic: true`, no `table:`):
args `name` (string), `partner_id` (int, optional), `date_start`, `date` (ISO dates, optional,
both or neither). Returns `#{ id }`.
1. Refuse unless `session.is_project_manager`: "Only project managers can create projects".
2. Refuse an empty name: "Give the project a name"; one date without the other: "Pick both
   dates, or neither"; end before start: "The end date can't be before the start date"; a
   customer that isn't a partner nodo knows (`partner`): "Pick a customer from the list".
3. Analytic account (`analytic_account`, new table over `account_analytic_account`) as above,
   then its "Analytic Account created" note and Mitchell-as-creator follower
   (`lib/odoo_mail.rhai` new builder `logged(model, res_id, text, author, at)`: the shape of
   "Project created" / "Analytic Account created"; `fl::subscribe`).
4. Alias (`alias`, new table over `mail_alias`): inserted first with `alias_parent_thread_id`
   NULL and `alias_defaults` `{}`, then patched with the project id once the project row exists
   (Odoo's two-step, same timestamps).
5. Project row as above (`stage_id` 1 = the first `project_project_stage` by sequence, id;
   `timesheet_product_id` = the `sale_timesheet.time_product` id from `ir_model_data`, 200 here).
6. Collaborator (`collaborator`, new table over `project_collaborator`) when portal/invited and
   a customer is given.
7. "Project created" note; the manager (me) follows the project with the default subtypes.
8. Columns: as Q-P6-1 decides.
9. One event in nodo's SQLite (`project_created`) for symmetry with the other notices? No:
   nobody is notified on create (the manager is me), so no event. An event appears only with the
   manager-changed notice (project-form.md).

Shared with the convert dialog (Q-P6-5): the same writer in `lib/project/create.rhai`
`create_project(h, vals, author, at)`, so a project made from the conversion is written the
same way.

## How it is checked
Scenario `project_edit.yaml#manager-creates-a-project`, `#create-without-a-customer`,
`#project-user-cannot-create`. After building: create one in nodo and compare its rows with
project 18 (`AnalystP06: new project, no columns`) row by row, then open it in Odoo.
