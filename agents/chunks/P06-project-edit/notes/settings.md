# The Settings tab: task features, timesheets, billable, company, task label, email alias

Studied 2026-12-02 on project 16 (Milestones, Task Dependencies, Recurring Tasks on; Billable
off; Timesheets off) and 18 (Billable on). Code: `project_project.py` `_inverse_allow_*`
(490-528), `write` (784-788, 804-811), `_check_project_group_with_field` (907-933),
`_inverse_company_id` (355-375), `_onchange_company_id`; `hr_timesheet/models/project_project.py`
(`allow_timesheets` default True, `create`, `write`, `_check_allow_timesheet`);
`sale_project` and `sale_timesheet` `project_project.py`; `mail_alias_mixin(_optional).py`.

## What Vantage already does
- Switches, radios and pickers are the web app's components; one `atomic` save
  (`save_project`, project-form.md) writes the flag and its knock-on rows together.
- `lib/task/write.rhai` / `lib/odoo_mail.rhai` `state_tracking` already write a task state
  change as Odoo does (used below for dependencies off).

## Task features: Recurring tasks, Task dependencies, Milestones

The switch writes `allow_<feature>` on the project (no message; not tracked). Odoo then:

| switch | on | off |
|---|---|---|
| Task dependencies | open tasks of the project with an OPEN blocker → `state` `04_waiting_normal` (tracked per task: "In Progress → Waiting (State)", subtype Waiting 36) | `04_waiting_normal` tasks of the project → `01_in_progress` (tracked per task, subtype In Progress 31; Office Design has 3: 242, 243, 246) |
| Recurring tasks | nothing else | every task of the project with `recurring_task` → false (not tracked; Office Design has 8). The recurrence rows stay |
| Milestones | nothing else | nothing else (milestones stay, hidden) |

**And a company-wide switch** (`_check_project_group_with_field`, on every write of the flag
and on project delete): when the FIRST project turns a feature on, Odoo links the feature group
(Recurring 53, Dependencies 54, Milestones 55) into "Internal User" (`res_groups_implied_rel`
(1, 53…55)); when the LAST project turns it off, it removes that link and empties the group.
For dependencies it also sets `hidden` on the subtypes "Task Waiting" (36 and 49). Today:
Milestones on 6 projects, Dependencies on 2 (Office Design, R&D), Recurring on 1 (Office
Design). So switching Recurring tasks off on Office Design would hide recurring tasks in Odoo
for the whole company. Q-P6-2.

These toggles own nothing else in P06: milestones (P09), dependencies (P10) and recurrence
(P11) are their own parts; P06 only writes the switch and the knock-on rows above. The
preferences dialog's "Task Waiting" already follows `allow_task_dependencies` (P05).

## Timesheets
`allow_timesheets` (default on). Switching ON on a project without an analytic account (and not
a template) creates one first, exactly as on create (new-project.md: account row, its "Analytic
Account created" note, the creator following it), and sets `account_id`. Switching OFF writes
only the flag; the account stays (16: account 35 kept). Logging time and the hours are the
Timesheets area's; P06 shows Allocated time read-only.

## Billable (the Sales area's switch)
`allow_billable`. Picking a customer switches it on (form onchange). Switching it off:
`partner_id` cleared (sale_project's stored compute; tracked Email/Phone/Customer → None, 16),
`sale_line_id` cleared, `timesheet_product_id` cleared, products linked to the project unlinked
(`product_template.project_id` / `project_template_id`), and the project's tasks' timesheets lose
their sales order item (`account_analytic_line.so_line`). Switching on with timesheets on sets
`timesheet_product_id` to the default service (200). Most of that is Sales and Timesheets data.
Q-P6-3.

## Company
Shown only to people with more than one company (Odoo's multi-company group; Mitchell has 3).
Empty = "Visible to all" (9 of the 15 demo projects; the 3 Internal ones and the 3
sales-order projects have one). Changing it:
- refused when the customer belongs to another company ("The project and the associated partner
  must be linked to the same company.") and when the analytic account has lines or serves
  another project and the company differs;
- the analytic account's company follows;
- a manager outside the new company is cleared (`user_id` NULL, tracked);
- team members outside it are dropped;
- every task of the project takes the project's company (`project_task.company_id`, stored
  compute, archived tasks too), and each task's assignees outside the company are removed
  (`project_task_user_rel` rows deleted; no notices);
- not tracked.
nodo: the same writes, with the refusals in nodo's words ("This customer belongs to My US
Company: pick that company or another customer").

## Name of the tasks
`label_tasks` jsonb by language (`{"en_US": "Tasks"}`); empty becomes "Tasks". nodo writes the
person's language key as the tags do (`lib/tags.rhai` `lang_of`). The board, overview and page
already read `label_tasks_local`.

## Project's email (alias): around the request
The alias row is written on create (new-project.md) with no name, as Odoo writes it for every
demo project; the field isn't offered (no alias domain is configured, and incoming email is the
mail gateway's job). On delete the alias row goes (archive-and-delete.md). nodo never changes an
existing alias; renaming one stays in Odoo.

## Analytic account picker (Accounting group only)
Not shown in Odoo to Mitchell's demo groups unless analytic accounting is on. Left out.

## How it is checked
Scenarios `project_edit.yaml#dependencies-off-frees-waiting-tasks`,
`#recurring-off-stops-repeating`, `#timesheets-on-creates-the-account`. The company-wide
switch (Q-P6-2), Billable (Q-P6-3) and the company change (Q-P6-8) get their scenarios once
answered.
