# Following a project, its notification preferences, and what they do to its tasks

## What Vantage already does
- Nothing specific: atomic script actions write the rows. The follower writers exist in
  `lib/mail/followers.rhai` (`add_follower`, `subscribe`, `subscribe_adding`, `default_subtypes`,
  all already taking `model`), and the followers dialog and preferences dialog exist in the web
  (`components/chatter/Followers.tsx`). P05 adds the project side effects only.

## Odoo (UI, code, database; studied 2026-12-02 as Mitchell in an isolated tab)
Screens: the project form's chatter has Send message, Log note, Activity, search, paperclip and
the followers button (shots/odoo-project-form.png). The followers menu: Follow / Unfollow (with a
bell to my own preferences), Add Followers, the other followers with pencil (preferences) and ×.
The preferences dialog on a project (shots/odoo-project-subtypes.png) lists: Messages, Important
Notification, Notes, Activities, Task Created, Task Stage Changed, Task In Progress, Changes
Requested, Task Approved, Task Canceled, Task Done, Task Waiting (only when the project uses task
dependencies: `project_project.py:_mail_get_message_subtypes`), then All Notifications, with the
hint "This sets default notifications for all future records under this project." Hidden ones
(Project Stage Changed 39, Task Rating 42, Update Created 43) are not listed.

Subtypes (DB, `mail_message_subtype`): project subtypes 40-49 each have `parent_id` = the task
subtype (40→29 Task Created, 41→30 Stage Changed, 44→31, 45→32, 46→33, 47→34, 48→35, 49→36,
42→37, 43→38 project.update) and `relation_field = project_id`. Generic: 1 Messages (default),
2 Notes, 3 Activities, 4 Important Notification (internal).

Rules (code, `project/models/project_project.py:848-870`, `mail/models/mail_thread.py:4877-4930`,
`mail/models/mail_followers.py:465-524`):
1. **Follow (myself)**: `message_subscribe` without subtypes → a follower row with the model's
   defaults: default, not hidden, for the model or generic → Messages (1) only. Nothing else.
   DB: Renovations' follower 786 {1}.
2. **Add Followers** (others; managers): the same, no subtypes → {1} per partner; optional
   invite notice as on tasks (`m::invite` with the project's name).
3. **Change preferences** (`message_subscribe(partner, subtype_ids)`), self or (managers) others:
   the project follower's subtypes are REPLACED by the chosen ones, and for every task in
   `project.task_ids` that this partner already follows, its subtypes are REPLACED by the task
   subtypes = parents of the chosen project subtypes + the chosen ones that are internal or
   default (generic Messages/Notes/Activities/Important). `task_ids` is declared with
   `domain=[('is_closed','=',False)]` but the domain is not applied in Python: DB shows done
   and cancelled tasks changed too, archived ones not (R&D: 51 done, 57 done, 59 cancelled all
   changed; 61 archived untouched). The project's updates get the same (P12). Every changed
   follower row gets write_uid/write_date. No message.
   Choosing NO subtype = removing the follower (the dialog calls remove), see 4.
4. **Unfollow / remove a follower** (`message_unsubscribe`): the project follower goes AND the
   partner is unsubscribed from every task in `task_ids` (all active tasks, any state; archived
   kept) — DB on Renovations: 787-790 removed (64 done included), 232 (archived 66) kept, nothing
   else. Also `project.collaborator` rows of that partner on the project are deleted (portal
   sharing, P14: write it then; today no collaborator rows to remove for internal people). No
   message.
5. **New tasks**: a person following the project with "Task Created" (40) or any project
   subtype follows each new task with the mapped subtypes and gets its "Task Created" notice.
   Already built in P01 (`project.follower_map`, `fl::subscribe_adding` in quick_add_task,
   create_task, convert_to_task); DB check: task 263 created in R&D while Mitchell had {1,40,41}
   → his follower 785 got {1,29,30}.

## Our design
Actions (top-level, record-table.md): `follow`, `unfollow`, `add_followers`, `remove_follower`,
`set_follower_subtypes` gain the project branch, in `lib/mail/followers.rhai`:
- `fl::task_subtypes(subtypes, chosen)` → parents of chosen project subtypes + chosen generic
  internal/default ones (the same mapping `follower_map` does in SQL; one Rhai copy).
- `fl::replace_subtypes(follower_subtypes, fid, ids)` (exists in set_follower_subtypes' body today:
  move it).
- `fl::project_tasks_followed(followers, tasks, project_id, partner_id)` → follower rows of
  ACTIVE tasks of the project (any state, sub-tasks with that project_id included).
- `set_follower_subtypes` on a project: replace on the project follower, then
  `replace_subtypes` on each task follower above with `task_subtypes`; empty list = unfollow
  (as Odoo's dialog).
- `unfollow` / `remove_follower` on a project: delete the project follower (and its subtype
  rows), then each task follower above (and their subtype rows).
- Stamps: write_uid/write_date on every follower row changed (follower table's normalise hook).
- Notices: Add Followers with "notify" writes the invite notice on the project
  (`m::invite(model, id, project label, …)`), notification per preference + event, as on tasks.
- The preferences dialog on a project lists generic + `project.project` subtypes, not hidden,
  Task Waiting only when `allow_task_dependencies`; the hint in our words (Q-H3).
- Unfollowing a project, or removing a follower from it, asks first (ours, Q-H2).

## Anti-patterns
- Odoo's hint says the preferences set "defaults for all future records", but the save also
  rewrites the person's existing task preferences silently. Ours says what happens (Q-H3).
- Unfollowing a project silently unfollows all of its tasks (Q-H2).

## Scenarios
project_chatter.yaml: project-preferences-reach-my-tasks, task-follow-takes-project-preferences,
unfollow-project-leaves-its-tasks, manager-adds-a-project-follower,
manager-removes-a-project-follower.
