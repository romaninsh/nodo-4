# Colleagues only, for assignees

## What Vantage already does

- The definition of a colleague exists: `lib/odoo_mail.rhai:colleague(person)` = active,
  internal (`share` false) and `person.is_regular` (has `base.group_user_regular`, through
  implied groups: `table/person.yaml` column `is_regular`). The chatter's mentions and followers
  use it (chunk 03 Q-C3); sign-in uses the same group (chunk 01 Q11).
- Refusing in an atomic action: `fail(...)`, nothing written.

## What the user sees (Odoo)

- The Assignees picker (form, list) offers every active internal user: Mitchell, Marc and
  Monica Light. `@light` in the quick add assigns Monica (login match) too.
- Monica has only `base.group_user` (no `group_user_regular`): the To-do menu is hidden from her
  (`menu groups=base.group_user_regular`) and nodo-4 refuses her sign-in ("Your Odoo account
  doesn't include the To-do app", chunk 01 Q11). She has to-do 93 and seven columns from Odoo's
  onboarding, but can't open the app.

## What the original's code does

- `project_task.py:user_ids` domain: `share = False` (or a project-sharing portal user), active,
  company. No group check. Quick add: `res.users.name_search` over active users (portal too;
  ours already excludes portal users, chunk 01 Q3).
- Assigning her writes the rel row, seven columns when she has none, a follower and the
  "assigned" notice, like anyone.

## What the database shows

`res_users` 6 "light": `share f`, `active t`, groups: only `base.group_user` (id 1) and no
`group_user_regular` (id 2, implied). `project_task_user_rel`: only to-do 93. 7 personal
stages. Today nodo-4 writes the same rows as Odoo for her (scenario run 2026-11-28: save_todo
with `user_ids [2, 6]` created her rel row, a notice and, in the fixture, seven columns).

## Anti-pattern

Sharing a to-do with someone who can't open the app: she gets a notice and a column she never
sees. The binding rule (README: colleagues only) and chunk 03's Q-C3 already chose colleagues;
assignees were the one path left on the older "internal and active" check.

## Our design

- `lib/board.rhai:assignable(person)` becomes `m::colleague(person)` (active, internal,
  `is_regular`). Refusal text unchanged: `"<name> can't be assigned"` (save_todo, create_todo,
  multi_edit through `apply_users`).
- `action/quick_add.yaml`: the `people` list it matches `@words` against keeps only colleagues
  (filter with `m::colleague` after loading active internal users). A non-colleague's `@word`
  then stays in the title like an unknown name (the existing rule for portal users).
- `create_todo_from_anywhere` assigns me only: unchanged.
- Web: the `AssigneePicker` searches `people` where `is_regular` (the API entity `people`
  already carries the column for the chatter's picker; filter on it).
- Existing assignees who aren't colleagues (Monica on her own welcome to-do) stay; the rule
  checks only added users.

## How the rest is checked

- Picker contents: on the web screen (Monica not offered).
- Quick add preview: "@light" shown as unresolved.

## Scenario

`tests/scenarios/sharing.yaml`: `colleagues-only-assignees` (save_todo adds Monica → refused),
what-ifs `quick-add-light-user` ("@light" stays in the title, no rows for her),
`create-with-light-user`; and `multi-edit-light-user`. Red today (they prove the gap).
