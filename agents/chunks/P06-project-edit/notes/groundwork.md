# P06 groundwork: tables, rules, the server's verdicts for the web, the convert dialog

## What Vantage already does
- Tables over existing Postgres tables (no structure change), row rules with `invariants:` and
  the shared exception list `lib/access/body_checked_actions.yaml` (Decisions "Rule
  exceptions"), `expr:` columns for counts and verdicts, NOTIFY live updates
  (`tests/notify.sql` already covers `project_project`; add the new tables' triggers under the
  2026-11-28 consent: no tables or columns).
- Access tests (`tests/access/*.yaml`) for who reads the new tables.

## New tables (all `datasource: odoo`, written by nodo's actions only: `deny` insert/update/
delete except the body-checked actions)

| key | Postgres table | id | read rule | notes |
|---|---|---|---|---|
| `alias` | `mail_alias` | `id` (auto) | project managers, rows of `alias_parent_model_id` = project.project only | create / delete with the project; nothing else reads it |
| `analytic_account` | `account_analytic_account` | `id` (auto) | project managers; rows referenced by a project | name jsonb, plan, root plan, company, partner, code, active |
| `collaborator` | `project_collaborator` | `id` (auto) | as the project (project_record's rule through `project_id`) | P14 (sharing) reuses it |
| `project_member` | `project_allowed_internal_users_rel` | `"<project>:<user>"` | as the project | team members |
| `project_tag` | `project_project_project_tags_rel` | `"<project>:<tag>"` | as the project | project tags (the overview reads them through `project_tag_ids` today) |

`table/project.yaml`: `before_update throw "Projects can't be changed here yet"` goes; project
writes come only from `create_project`, `save_project`, `archive_project`,
`unarchive_project`, `delete_project`, `toggle_favorite` (listed in
`body_checked_actions.yaml`); `deny` stays for direct insert/delete. `privacy_visibility` enums
gain `invited_users` (project.yaml, project_record.yaml) and the web's `PRIVACY` map its words.

## project_record: the server's verdict per action (architecture review P05 #7)
The page decides from columns, not from a role worked out in TypeScript:
- `can_edit`: readable AND `session.is_project_manager` AND `active` (an archived project is
  read-only; Unarchive is `can_unarchive` = manager AND NOT active).
- `can_delete` + `delete_blocker` ("updates" / "customers" / "timesheets" / "rates" / NULL):
  archive-and-delete.md.
- Chatter: `can_post` (exists), `can_manage_followers`, `can_files`, `can_assign_others` (all
  "project manager" for projects today). `chatterPerms` reads them for projects; the task
  entity gets the same four columns from `lib/task_access.rhai`'s rules as SQL, so
  `chatterPerms(role)` can go for tasks too (fixes the "task reader sees Edit/Cancel on others'
  activities" gap). If the task half is more than P06 should carry, do projects only and leave
  tasks as a P07 groundwork item (the review allows it: "when P06 makes the project page
  editable").
- Counts the page shows: `all_task_count` (incl. archived), `update_count`,
  `collaborator_count`, `timesheet_count`.
- Display: `partner_phone`, `partner_email`, `company_name`, `allocated_hours`,
  `sale_line_label`, the feature flags.

## Subtype rules written twice (architecture review P05 #11)
Optional in P06: a `subtypes_offered` query table over `(model, res_id)` used by both the
preferences dialog and `fl::offered`. It matters here only because the dependencies switch
changes what is offered ("Task Waiting"). Recommend doing it when Q-P6-2 is answered (a
company-wide hide of Task Waiting would change the dialog for everyone).

## The convert dialog's "New project…" (chunk 09 Q-V4, Q-P6-5)
Odoo's conversion form has the default many2one project picker, so "Create "<typed name>"" and
"Create and edit…" create a project there through `name_create`, which uses Odoo's model
default: four new stages New / In Progress / Done / Cancelled (from the code). If the user
wants it: the picker gets "New project "<typed>"…" for managers, which opens the New project
dialog prefilled, creates through the same `lib/project/create.rhai`, and returns to the
conversion with the new project picked (the conversion itself then lands on the new task, as
now).

## Library layout
`lib/project.rhai` keeps the access checks; new `lib/project/create.rhai`,
`lib/project/write.rhai`, `lib/project/visibility.rhai`, `lib/project/features.rhai`,
`lib/project/lifecycle.rhai`, `lib/project/account.rhai` (analytic account create/rename/
delete). Message builders in `lib/odoo_mail.rhai`: `logged(model, res_id, text, author, at)`,
`tracking_note(model, res_id, lines, author, at)`, `project_assigned(project_id, name,
manager, author, at)`.

## How it is checked
Access cases (`tests/access/project_edit.yaml`, new): Marc reads `collaborator` and
`project_member` rows of Renovations, not of R&D; Monica reads none of `alias` /
`analytic_account`; Mitchell reads all; a direct insert into `project`, `alias`,
`collaborator` is refused for everyone. `can_edit` true for Mitchell on R&D, false for Marc on
Renovations, false for Mitchell on archived Home Make Over (4).
