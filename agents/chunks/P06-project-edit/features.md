# P06 Create and edit projects: features

Studied 2026-12-02 in Odoo 20 (an isolated tab of my own, as Mitchell Admin, closed after),
`refs/odoo-source/odoo/addons/{project,hr_timesheet,sale_project,sale_timesheet,mail,analytic}`,
and the database before and after (projects 16, 17 made and deleted, 18 kept for the questions:
agents/README.md "Test records"). Notes in `notes/`, wireframes in `mockups/`, scenario drafts
in `tests/scenarios/project_edit.yaml` (built: 17 scenarios, 40 steps green), fixture
`tests/fixtures/project_edit.json`, access cases `tests/access/project_edit.yaml`. Screenshots in
`shots/` (git-ignored). Built 2026-12-02 by the implementer (answers Q-P6-1..8 applied).

Statuses: `built`, `partly`, `not yet` (later part named), `postponed`, `won't`, `speccing`.

## Create

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| New project button (managers) on the Projects overview | New › New Project | open_create_project | | built | (display) | new-project.md |
| New project dialog: name, customer, planned dates | simplified form | | | built | #manager-creates-a-project | new-project.md, mockups/new-project.html |
| New from a template (the New menu's "Project Templates") | New › templates | project.template.create.wizard | | not yet | | P15 |
| Project's email (alias name) in the dialog | alias_name @ domain | mail.alias.mixin | mail_alias | won't (around the request) | | settings.md |
| Create writes the project as Odoo (defaults, stage 1, duration, timesheet product) | | project.create | project_project | built | #manager-creates-a-project | new-project.md |
| … the analytic account (timesheets on), its note and follower | | hr_timesheet.create | account_analytic_account, mail_message, mail_followers | built | #manager-creates-a-project | new-project.md |
| … the email alias row (no name) | | mail.alias.mixin | mail_alias | built | #manager-creates-a-project | new-project.md, settings.md |
| … the customer as collaborator on a shared project | | project.create | project_collaborator | built | #manager-creates-a-project | visibility-and-team.md |
| … customer switches Billable on | onchange | sale_project | allow_billable | built | #manager-creates-a-project | Q-P6-3 |
| … "Project created" note, the manager follows | | mail.thread | mail_message, mail_followers | built | #manager-creates-a-project, #create-without-a-customer | new-project.md |
| … the first columns | | default_type_ids | project_task_type(_rel) | built | #manager-creates-a-project | Q-P6-1: New, In Progress, Done, Cancelled (folded) |
| Land on the new project | Create project → board | action_view_tasks | | built | (web) | Q-P6-1, Decision "land on new entities" |
| Only project managers create | | ir.access | | built | #project-user-cannot-create | groundwork.md |
| Create a project from the convert dialog (chunk 09 Q-V4) | picker "+ New project…" (managers) | name_create | | built | (web) | Q-P6-5, groundwork.md |

## Edit (the project page /project/:id/about becomes a form for managers)

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Explicit Save / Discard, unsaved-changes prompt (ours: Odoo autosaves) | form | write | | built | (web, useRecordForm) | project-form.md |
| Name (+ the analytic account renamed, tracked on both) | title | write | project_project, account_analytic_account, mail_message | built | #manager-edits-a-project | project-form.md |
| Customer (+ Billable on, collaborator; phone and email shown read-only) | partner_id | write | | built | #customer-on-an-internal-project, #sharing-with-customers-invites-the-customer | project-form.md, Q-P6-3 |
| Project manager (+ follows, notice, team member) | user_id | write, auto-subscribe | mail_followers, mail_message, mail_notification | built | #manager-edits-a-project | project-form.md |
| Planned dates (both or none, end after start; end date tracked) | daterange | write | | built | #planned-dates-both-or-neither | project-form.md |
| Tags | tag_ids | | project_project_project_tags_rel | built | #manager-edits-a-project, #tags-and-team | project-form.md |
| Description | html | | description | built | #manager-edits-a-project | project-form.md |
| One tracking message per save, Odoo's order and "None" | chatter | mail.tracking | mail_message | built | #manager-edits-a-project, #customer-on-an-internal-project | project-form.md |
| Favourite star on the project page | star | is_favorite | | built | (toggle_favorite exists) | P05 "partly" item |
| Settings: name of the tasks | label_tasks | | | built | #manager-edits-a-project | settings.md |
| Settings: company (multi-company people) | company_id | write, _inverse_company_id | tasks' company, assignees | built | #company-change-moves-the-tasks, #manager-must-work-for-the-company | settings.md, Q-P6-8 |
| Settings: who can see it (4 values incl. new invited_users), team members | privacy_visibility, allowed_internal_user_ids | _change_privacy_visibility | collaborators, tokens, followers | built | #going-private-revokes-customer-access, #sharing-with-customers-invites-the-customer | visibility-and-team.md |
| Settings: Recurring tasks, Task dependencies, Milestones switches | allow_* | _inverse_allow_* | tasks' state / recurring_task | built | #dependencies-off-frees-waiting-tasks, #recurring-off-stops-repeating | settings.md |
| … the company-wide switch when the first/last project changes | | _check_project_group_with_field | res_groups_implied_rel, subtype hidden | won't | | Q-P6-2: per project only (the user) |
| Settings: Timesheets switch (creates the account when missing) | allow_timesheets | hr_timesheet.write | account_analytic_account | built | #timesheets-on-creates-the-account | settings.md |
| Settings: Billable switch | allow_billable | sale_project, sale_timesheet | partner, sale line, products, timesheets | partly | #customer-on-an-internal-project | Q-P6-3: shown read-only; a customer switches it on; switching off is the Sales area's |
| Allocated time | allocated_hours | | | not yet (read-only here) | | Timesheets area |
| Sales order / Sales order item | | | | not yet (read-only here) | | Sales area |
| Invite portal users / Share | button | share wizard | | not yet | | P14 |
| Project's email alias field | alias_name | | | won't (around the request) | | settings.md |
| Map tab | iframe | | | won't (around the request) | | chunks.md |
| Smart buttons (costs, timesheets, burndown, sales, rating, customer view) | buttons | | | not yet | | their areas; P12 status, P16 reports |
| Editing the customer's phone and email from the project | related fields | | res_partner | won't (anti-pattern: read-only) | | project-form.md |

## Archive, delete, duplicate, colour

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Archive (tasks too), confirm naming the tasks | ⋮ Archive | write active | project_project, project_task | built | #archive-and-unarchive | archive-and-delete.md |
| Unarchive (all tasks back) | ⋮ Unarchive, banner | write active | | built | #archive-and-unarchive | Q-P6-7 |
| Archived projects: a chip on the overview, read-only page with a banner | Archived filter | | | built | (web) | archive-and-delete.md |
| Delete (tasks, chatter, alias, empty account go), confirm naming them | ⋮ Delete | unlink | many | built | #delete-a-new-project | archive-and-delete.md |
| Delete refused: updates, customers, timesheets, rates (said before the confirm) | ⋮ Delete | FK restrict, hr_timesheet | | built | #delete-refused-while-shared, #delete-refused-with-updates | archive-and-delete.md |
| Duplicate | ⋮ Duplicate | copy, map_tasks | | not yet | | Q-P6-4: P15, with templates |
| Colour | card ⋮ colours | color | | won't | | Q-P6-6: no project colour (the user) |

## Groundwork (ours)

| feature | status | scenario | notes |
|---|---|---|---|
| New tables alias, analytic_account, collaborator, project_member, project_tag (write-only by nodo's actions) | built | (access tests) | groundwork.md |
| project table opens to the body-checked project actions; `invited_users` in the enums and words | built | | groundwork.md |
| project_record verdicts: can_edit, can_delete + blocker, chatter can_* (P05 review #7) | built (projects; the task entity's can_* → P07) | (access tests) | groundwork.md |
| subtypes_offered query table (P05 review #11) | not yet | | groundwork.md |
| lib/project/* writers shared by create, save, convert, later templates | built | | groundwork.md |
