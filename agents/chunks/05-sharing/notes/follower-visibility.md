# What a follower who isn't an assignee can see

Studied 2026-11-28. To-do 210 "Analyst5: shared from This Week": Mitchell quick-added it with
`@Marc`, then removed himself on the form (he stays a follower). Screens:
`shots/01-follower-only-opens.png`, `shots/02-follower-edit-saved.png`.

## How someone ends up following without being assigned

- They were an assignee and were removed, or removed themselves (they stay followers).
- Someone added them with "Add Followers" in the chatter (chunk 03, colleagues only).
- In Odoo, someone gave them an activity (ours: only assignees, chunk 04 Q-A1).

## What the user sees (Odoo)

- The to-do is **not** on their board, list, calendar or activity view: the To-do action's domain
  is `user_ids in [uid]`.
- By a link (their notifications, a URL `/odoo/to-do/210`) the form **opens**: title, Assignees
  (Marc only), tags, deadline, description, the chatter. The stage bar shows my columns with
  none selected (I have no row). Nothing marks it read-only.
- Mitchell (Project manager) clicked a star and Save: **saved** (`priority 1`, `write_uid 2`,
  tracking message 5242). He could also have sent messages and notes.
- Clicking an assignment notice in Odoo's Notifications opens the project-task form
  (`/odoo/discuss/project.task/140`, "Project: Private"), not the To-do form (shots/06).

## What the original's code does

- `project_todo/security/ir.access.csv`:
  - `task_visibility_rule` (base.group_user, read): `project_id access read` OR
    `message_partner_ids in [my partner]` OR `user_ids in [me]`. With no project the first term
    is false (`odoo/orm/domains.py:_operator_access_rule_domain`), so: **follower or assignee
    reads**.
  - `task_visibility_rule_project_user` (project.group_project_user, create/write/delete): the
    same domain, so **a follower who is a Project user can edit and delete**. Marc (5) and
    Mitchell (2, via Project manager) are Project users; Monica (6) is not and only reads.
  - `task_edition_rule_internal` (base.group_user, all): private, no parent, assignee.
- `project/models/project_task.py:_mail_post_access = 'read'`: any reader may post.
- So Odoo's real sharing model is "assignees work on it; followers read it, and Project users
  among them can change it", which looks unintended for private to-dos (the rule's comment is
  about follower-only **projects**, and the help text says to-dos are private).

## What the database shows

After removing myself from 210: `project_task_user_rel` (210, 5, 12) only; `mail_followers`
663 (Marc), 664 (me) kept; message 5241 tracking `Marc Demo, Mitchell Admin → <b>Marc Demo</b>`.
After my star as a follower: `project_task.priority '1'`, `write_uid 2`, message 5242 tracking
`Low priority → <b>Medium priority</b>`, subtype 2, no notifications.

## nodo-4 today

Every read rule is "I am an assignee": `table/todo.yaml`, `todo_detail.yaml`,
`chatter_message.yaml`, `follower.yaml`, `message`/`activity` tables. A follower who isn't an
assignee gets "not found" on `/todo/<id>`, and every action refuses ("You are not on this
to-do", proved by `sharing.yaml#follower-cannot-save`). nodo-4 has no inbox, so the only way to
reach such a to-do there is a pasted link (Copy Message Link, chunk 03).

## Is it a gap?

Yes for reading: in Odoo a removed assignee or an added follower can open the to-do from their
notifications; in nodo-4 they can't. Writing by followers is Odoo's project rules leaking into
to-dos; copying it would make "private" mean less in nodo-4 than its own help text says.
Q-S1 asks the user.

## Our design (for the recommended answer, A)

- **What Vantage already does**: row rules (`invariants:` with `with_condition`, OR of two
  conditions in one SQL expression, `vantage-queries/references/multi-tenant.md`); the actions'
  own "I am an assignee" checks stay as they are.
- Read rule on `todo_detail`, `chatter_message`, `follower`, `follower_subtype`, the activity
  list and attachments list: assignee **or** follower (`res_id IN (SELECT res_id FROM
  mail_followers WHERE res_model = 'project.task' AND partner_id = <my partner>)`; the session
  needs `partner_id`, already on `person`). `todo` (the board's table) keeps "assignee only", so
  boards and lists don't change, as in Odoo.
- Web: `/todo/<id>` for a follower opens the panel **read-only** with a strip "You follow this
  to-do but aren't on it. Only its assignees can change it." No stage bar, no Save, stars and
  check disabled; chatter readable; Send message / Log note: per Q-S1.
- If the user picks posting for followers: `post_message`, `react`, `toggle_bookmark`,
  `mark_read`, `mark_unread` and `unfollow` accept "assignee or follower" (Odoo's
  `_mail_post_access = 'read'`); everything else stays assignee only.
- Option B (Odoo parity for Project users): every board action would accept a follower with
  `group_project_user`. Not recommended.
- Option C (keep as is): nothing to build; the row is closed as `won't` by the user.

## How it's checked

Access tests, not scenarios: `tests/access/todo_detail.yaml` and `chatter.yaml` get cases
"Sam (follower of 195, not assignee) reads 195: allowed" (A) and "Sam reads Marc's errand 95
(neither): refused"; `tests/access/todo.yaml` "Sam lists 195 on the board: not returned". Writes:
`sharing.yaml#follower-cannot-save` stays green under A and C.
