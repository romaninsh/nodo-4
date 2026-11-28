# First sign-in: my columns, and who may use To-do

Studied 2026-11-28 in `project/models/res_users.py`, `project/models/project_task.py`,
`base/models/res_groups.py` and the database (groups of the 7 demo users). No UI change made.

## What Vantage already does

- Sign-in, session, who is signed in: `session:` with `identity: odoo_user`,
  `password_schemes: [pbkdf2_sha512]`, `valid:` (active, not portal); `sign_in` action. Nothing
  to build but one more condition and one write.
- Creating the seven default columns: `lib/odoo_mail.rhai:default_stages` (round 1, used by
  `quick_add` for a new assignee).

## When Odoo creates a person's seven columns

1. **When the user is created** as an internal user (`share = false`):
   `project/models/res_users.py:create` → `_onboard_users_into_project` →
   `project.task._get_default_personal_stage_create_vals(user.id)` in the user's language. (The
   `project_todo` override also creates the "Welcome <name>!" to-do: "Around the request", left
   out.)
2. **When the user is first given a to-do** and has no active personal stage:
   `project_task.py:_populate_missing_personal_stages` (round 1; Joel Willis got stages 34-40).
3. **Never on opening To-do.** The kanban's `group_expand`
   (`project_task.py:_read_group_personal_stage_type_ids`) only reads them. A user who existed
   before the Project app was installed, or who was turned from portal into internal later
   (no `write` override), opens a board with **no columns** and the empty-state text, until a
   to-do is assigned to them.

In this database all four internal users (OdooBot 1, admin 2, demo 5, light 6) have their seven
stages; no one is in case 3 today.

## Who may use To-do

The menu is `project_todo/views/project_todo_menus.xml` `groups="base.group_user_regular"`
(group id 2, new in Odoo 20). `res_groups_users_rel(uid, gid)` holds only the groups given
directly; a user has group 2 when any of their groups implies it, through
`res_groups_implied_rel(gid → hid)`, transitively. `base/models/res_groups.py:_apply_group_regular`
keeps that table up to date: every "regular" (non-light) group's lowest level implies group 2;
light groups (`_get_light_group_xmlids`: Internal User (1), Portal, Public, multi-company,
multi-currency, …) do not.

Seen in the database (recursive query below):

| user | share | internal (group 1) | regular (group 2) | To-do menu |
|---|---|---|---|---|
| admin (2) | false | yes | yes (via e.g. 51 Project Administrator → … → 2) | yes |
| demo, Marc (5) | false | yes | yes | yes |
| light, Monica (6) | false | yes | **no** (groups 1, 23, 95 only) | **no** |
| portal, Joel (7) | true | no | no | no |

```sql
WITH RECURSIVE g(uid, gid) AS (
  SELECT uid, gid FROM res_groups_users_rel
  UNION SELECT g.uid, r.hid FROM g JOIN res_groups_implied_rel r ON r.gid = g.gid)
SELECT EXISTS (SELECT 1 FROM g WHERE g.uid = $1 AND g.gid = 2);
```

Group ids are database ids; look group 2 up by its XML id (`ir_model_data` where
`module = 'base' AND name = 'group_user_regular'`, `model = 'res.groups'`) rather than
hard-coding it.

Odoo gates only the menu: Monica can still open `/odoo/to-do` by URL and use it (the access
rules are on group 1). She also has stages and can be assigned to-dos.

## Anti-patterns

- **A permission in the menu, not in the data** (`anti-patterns.md`): Monica is kept out of the
  menu but not out of the records. We check it at sign-in instead: Monica is refused (Q11,
  answered 2026-11-28). She can still be named as an assignee by others (she is internal), as in
  Odoo.
- **A board with no columns** for users in case 3. We create the seven columns at the first
  sign-in (ours; Q12, answered 2026-11-28: yes).

## Our design

- `odoo_user` table: a read-only column `is_regular` (bool), computed by the recursive query
  above as a query table `odoo_user_regular` (postgres `rhai:`; id = user id) or an
  `EXISTS (…)` expression column, implementer's choice; one query per sign-in.
- `session.valid` (application.yaml) and `sign_in`: refuse a user who is not regular with
  "Your Odoo account doesn't include the To-do app. Ask your administrator." (same words for
  every refusal reason that isn't a wrong password; Q11 answered: refuse).
- New action `ensure_my_columns` (`kind: script`, `atomic: true`: the seven stages land together
  or not at all; no params, acts on `session.uid`): if I have no active personal stage, insert
  the seven `default_stages(uid, now)` rows (create/write uid = me), the same rows Odoo writes;
  else write nothing. Returns `#{ created: n }`. `sign_in` calls it once the session exists
  (outside any atomic block); the board also calls it when it loads with no columns.

## How it is checked

- Sign-in refusals per user (admin in, Marc in, Monica out (Q11), Joel out): access checks on
  the live app (`vantage-verification`: sign-in as each user), not scenarios.
- First-sign-in columns: a scenario (business logic: what `sign_in` writes).

## Scenario

`tests/scenarios/board.yaml`, scenario `first-sign-in` (session: Sam, uid 8): "Sam opens
To-do for the first time" (`ensure_my_columns` creates 7 stages), "Sam opens it again" (nothing
written).
