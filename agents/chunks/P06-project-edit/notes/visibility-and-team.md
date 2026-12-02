# Who can see a project: visibility, team members, the customer as collaborator

Studied 2026-12-02 on project 16 (portal → Team members only, manager Marc) and 18 (customer on
a portal project). Code: `project_project.py` `privacy_visibility` (137-156),
`_compute_allowed_internal_user_ids` (339-347), `write` (727-730, 761-762, 812-823),
`_change_privacy_visibility` (1190-1212), `create` (709-718); `project_collaborator.py`;
`security/ir.access.csv` 2-13.

## What Vantage already does
- The read rules: `table/project.yaml`, `table/project_record.yaml`, `lib/project.rhai`
  `readable` already say "managers every project; others employees/portal projects or those they
  are a team member of" (Odoo's `project_public_members_rule`). A visibility change takes
  effect on the next read, live; nothing to build for "who sees it".
- The task rules (`table/task.yaml`, PR D) follow the project's visibility the same way.

## Odoo's four values (and nodo's words)

| `privacy_visibility` | Odoo's label (stored in tracking) | who reads it (internal) | customers (portal) | nodo's words on screen |
|---|---|---|---|---|
| `followers` | Team members only | managers + team members | no | Team members only |
| `invited_users` | Team members and invited portal users | managers + team members | invited collaborators | Team members and invited customers |
| `employees` | All internal users | every internal user | no | Everyone in the company |
| `portal` | All internal users and invited portal users | every internal user | invited collaborators | Everyone in the company and invited customers |

`invited_users` is new in Odoo 20: no project uses it yet, nodo's `privacy_visibility` enums
(project.yaml, project_record.yaml) lack it and P05's page maps only three. P06 adds it
everywhere; the read rules already treat it right (it isn't in `('employees', 'portal')`).

## What a change writes

**Team members** (`project_allowed_internal_users_rel`, shown only for followers /
invited_users): internal users with the Project user group in the project's company. The
manager is ADDED automatically whenever the visibility is followers/invited_users (on create,
on a manager change, on a visibility change; seen: Marc became the only member of 16). A
company change drops members outside the company. Removing the manager from the team is
allowed by the field but undone by the compute on the next save of user/visibility. nodo: the
manager's chip is fixed ("manager") and can't be removed while they manage.

**Visibility → followers or employees** (from invited_users / portal): every collaborator of the
project deleted (`project_collaborator`), `access_token` cleared on the project and on ALL its
tasks (archived too), seen on 16 (collaborator 7 gone). Odoo also clears `access_token` in
`write` whenever the visibility changes at all, and on tasks whenever the new value isn't
`portal`. If that removes the LAST collaborator of the database, Odoo also deactivates the
portal access rule `project_task_rule_portal_project_sharing` (`_toggle_project_sharing_portal_rules`);
7 collaborators on 5 projects exist, so not soon. The same kind of company-wide switch as the
feature toggles (settings.md): decided together in Q-P6-2.

**Visibility → invited_users or portal** (from followers / employees): a collaborator for the
customer (`access_mode` `view`) if missing; each task with a customer gets that customer as a
FOLLOWER (`task.message_subscribe(partner_ids=task.partner_id)`, default subtypes; no notice).

**Customer change on invited_users / portal**: a collaborator for the new customer if missing
(18: collaborator 8 for Ready Mat). The old customer's collaborator stays.

Tracked: Visibility (Odoo's labels above), in the save's one tracking message.

## Anti-patterns left behind
- Odoo's labels speak of "portal users"; nodo says customers.
- The explanation under the radios repeats for each value; nodo shows one line for the chosen
  value ("Only the team members below and project managers can open it.").
- "Invite Portal Users" (the Share wizard) belongs to P14; left out until then (no dead
  buttons).

## Our design
Settings tab, "Who can see it": four radio rows with nodo's words and the one-line
explanation; Team members (people chips, the manager fixed) when followers/invited_users.
`save_project` args `privacy_visibility`, `member_ids`; writers in `lib/project/visibility.rhai`
(`change_visibility(h, p, new, at)`, `ensure_customer_collaborator`, `team_with_manager`).
New tables: `collaborator` (project_collaborator; written by nodo's actions only),
`project_member` (project_allowed_internal_users_rel, id `"<project>:<user>"`).

## How it is checked
Scenarios `project_edit.yaml#going-private-revokes-customer-access`,
`#sharing-with-customers-invites-the-customer`, `#manager-edits-a-project` (team member). Who
then reads it: access cases (Marc reads a followers project only as a team member), already in
tests/access for project_record; add one for `invited_users`.
