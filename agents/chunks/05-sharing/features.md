# 05 sharing with colleagues: features

Odoo has no "Share" button for a to-do: a to-do is shared by **adding someone as an assignee**
(the form's Assignees field, `@user` in the quick add, the list's Assignees column). The empty
board says so: "Your to-do items are private by default, but you can choose to share them with
others by adding them as assignees." Studied 2026-11-28 as Mitchell Admin on to-dos 210-212
(screens in `shots/`, git-ignored), in `addons/project/models/project_task.py`,
`addons/project_todo/security/ir.access.csv`, `odoo/orm/domains.py`, the web list's
`dynamic_list.js:_multiSave`, and the database.

Most of sharing was built in chunks 01-03; this inventory points at where. What was left:
editing Assignees from the list (one row, and several at once), "colleagues only" for
assignees, and what a follower who isn't an assignee may see.

## Who can see a to-do in Odoo (the rule)

`project_todo/security/ir.access.csv` (Odoo 20's new rule file; rules of one group add up):

- `task_visibility_rule` (every employee, **read**): `project_id` readable **or I follow it**
  **or I am an assignee**. For a to-do `project_id` is empty, and the `access` operator on an
  empty many2one is false (`orm/domains.py:_operator_access_rule_domain` returns
  `project_id != False` or `any!`), so it comes down to **follower or assignee**.
- `task_visibility_rule_project_user` (Project users, **create/write/delete**): the same domain.
  Marc (Project user) and Mitchell (Project manager) may therefore **edit** a to-do they only
  follow. Seen: Mitchell, removed from to-do 210 but still a follower, opened it by its URL and
  saved a star (`write_uid 2`, tracking message 5242). Monica (plain employee) could only read.
- `task_edition_rule_internal` (every employee, all operations): private, no parent, I am an
  assignee.
- `project_task.py:_mail_post_access = 'read'`: whoever can read it can post messages and notes.
- The To-do menu's action domain is `user_ids in [uid]`: a follower never sees the to-do on their
  board, list, calendar or activity view, only by a link (a notification, a URL).

nodo-4 today: every table's row rule is "I am an assignee" (`table/todo.yaml`,
`todo_detail.yaml`, `chatter_message.yaml`, `follower.yaml` invariants). A follower who isn't an
assignee sees nothing. That is the gap in `notes/follower-visibility.md` (Q-S1).

## Inventory

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Share from the form: add a colleague in Assignees, saved with the form | /odoo/to-do/<id> Assignees | project_task.py:write (`user_ids`) | project_task_user_rel | built | form.yaml#save-fields | chunk 02, notes/assignees-and-tags.md; explicit Save (binding) |
| Share from the quick add with `@user` | quick create | project_task.py:_extract_tags_and_users | project_task_user_rel | built | board.yaml#keywords | chunk 01, notes/quick-add-keywords.md; preview line is ours |
| Share when creating from the full form | /odoo/to-do/new | project_task.py:create | as above | built | form.yaml#create-from-form | chunk 02, notes/open-and-save.md |
| A new assignee's to-do lands in **their own first column** (Inbox), never in the sharer's column | (their board) | project_task.py:_populate_missing_personal_stages (`project.task.type` search `user_id`, limit 1, order sequence, id) | project_task_user_rel.stage_id | built | form.yaml#save-fields (Marc → 12) | chunk 02, notes/assignees-and-tags.md. Seen again 2026-11-28: quick add in Mitchell's This Week with @Marc (to-do 210) → Mitchell in This Week (7), Marc in his Inbox (12). nodo-4 does the same (quick_add, save_todo, create_todo all use `b::first_stage`) |
| An assignee with no columns gets Odoo's seven default columns | (their board) | _populate_missing_personal_stages, _get_default_personal_stage_create_vals | project_task_type | built | form.yaml#new-assignee-without-columns, board.yaml#assignee-without-columns | chunk 01, notes/first-sign-in-columns.md |
| Each assignee moves the card in their own columns only | board | personal_stage_type_id inverse | project_task_user_rel.stage_id (own row) | built | board.yaml#move-and-priority | chunk 01, notes/move-and-priority.md |
| Everything else is shared: title, done, stars, deadline, tags, description, activities, chatter | board, form | one project_task row | project_task | built | board.yaml, form.yaml | chunks 01-04 |
| A new assignee follows the to-do (subtype Discussions) | chatter followers | _message_auto_subscribe_followers | mail_followers + subtype rel | built | form.yaml#save-fields | chunk 01, notes/create-side-effects.md |
| Assignment notice "You have been assigned to <title>" to each added colleague but me | (Odoo inbox) | _task_message_auto_subscribe_notify, template project.task_message_user_assigned | mail_message (user_notification), mail_message_res_partner_rel, mail_notification | built | form.yaml#save-fields, sharing.yaml#multi-edit-assignees | chunk 01 Q1/Q2: **inbox only**, written once with the clean title (Odoo's quick add writes it twice: 5238 with "@Marc" in the subject, 5240 without) |
| Notices are not shown in the chatter | chatter | _message_fetch | | built | (display) | chunk 03, notes/message-list.md |
| What the notice looks like in the colleague's Odoo | Odoo: Discuss → Notifications, systray Messages | mail Notifications tab | mail_notification | built | (display; tests/access/shared_notice.yaml) | Q-S2 A built 2026-11-28: cards and list rows shared with me that I haven't opened show "New · shared by <name>" (table/shared_notice.yaml, my unread inbox "You have been assigned to" notices; API `shared_notices`); opening the panel calls todo_detail.mark_read. Checked as Marc on to-do 214 (notice 5254 read on open). Our rows show exactly as Odoo's: notice 5029 (written by nodo-4) appears as "★★ Order printer toner (2 boxes) · Marc Demo: Dear Mitchell Admin, You have been assigned…" and opens the task (shots/05, 06). Gap: the Notifications tab exists only for users whose preference is "In Odoo"; all four users here are "By Emails", so they never see an inbox-only notice (only the unread counter). notes/assignment-notice-visibility.md, Q-S2 |
| Tracking line "Assignees" (old → new) in the save's message | chatter | mail tracking (`user_ids` tracking=3) | mail_message | built | form.yaml#save-fields, #remove-myself | chunk 02; makes chunk 01's "Tracked changes … assignees with chunk 05" built |
| `date_assign` set when the first assignee is added, cleared when none | | project_task.py:write | project_task.date_assign | built | form.yaml#save-fields | chunk 02 (both cases unreachable: one assignee is required) |
| Remove an assignee: their column row goes, they stay a follower, no notice | form chip × | write, m2m unlink | project_task_user_rel (deleted) | built | form.yaml#save-fields | chunk 02. Seen again on 210: rel row deleted, follower 664 kept, tracking 5241, no notification |
| Remove yourself (the to-do leaves your board) | form chip × | write | project_task_user_rel | built | form.yaml#remove-myself | chunk 02 Q-F2: ours asks first; Odoo does it silently |
| Re-added later: back in the first column, not the old one | | _populate_missing_personal_stages | | built | (form.yaml) | chunk 02 |
| At least one assignee | form `required` | | | built | form.yaml#no-assignee | chunk 02 |
| Only colleagues can be assigned (active, internal, with the To-do app) | Assignees picker, `@user`, list | user_ids domain: `share = False` (any internal user) | res_users, res_groups | built | sharing.yaml#colleagues-only-assignees, #quick-add-light-user, #create-with-light-user, #multi-edit-light-user | Built 2026-11-28: `b::assignable` = `m::colleague` (save_todo, create_todo, multi_edit); quick_add matches `@words` against colleagues only; the web pickers and the quick add preview offer colleagues only (`is_regular`). Portal users refused (chunk 01 Q3, built). Was: Monica Light (internal, not `base.group_user_regular`, no To-do menu, can't sign in to nodo-4) is still assignable; the binding "colleagues only" rule says no. notes/colleagues-only-assignees.md |
| Edit Assignees in one list row (inline cell) | list, Assignees column (optional, hidden) | list `editable="bottom"`, many2many_avatar_user | as the form | built | (save_todo, form.yaml) | Built 2026-11-28: the cell opens the form's picker in a popover (components/AssigneeCell.tsx); ✓ Save or Enter saves through save_todo, Esc or a click outside discards; removing myself asks first. Checked as Marc on to-do 214 (message 5255). notes/list-assignees-edit.md |
| Multi-edit Assignees over ticked rows: "Field: Assignees / Add: … / Remove: …", Update | list, multi_edit="1" | dynamic_list.js:_multiSave (x2many commands LINK/UNLINK on every ticked row), list_confirmation_dialog.xml | rel rows, followers, notices, tracking per row, one write | built | sharing.yaml#multi-edit-assignees (+ 6 what-ifs) | Built 2026-11-28: multi_edit `field: user_ids` with `add_user_ids` / `remove_user_ids`, atomic, every row checked first; per row what save_todo writes; default columns once per person. Web: an Assignees edit on a ticked row asks Odoo's confirmation (Add / Remove, plus a line when I remove myself). Seen on 211/212: Marc added to both in one Update (Marc's Inbox 12, followers 667/668, notices 5245/5246, tracking 5247/5248, same write_date). notes/list-assignees-edit.md |
| Assignees in the list: avatar + name for one, avatars for several | list | many2many_avatar_user | | partly | (display) | Name beside a single assignee built 2026-11-28; initials instead of photos. Photos are files (postponed, binding). notes/list-assignees-edit.md, "Display" |
| Assignees on the card: avatars only when more than one; 1 + "+N" over 2 | kanban card | o_todo_hide_avatar | | partly | (display) | chunk 01, notes/card-details.md: initials, not Odoo's photos (files postponed) |
| Avatar click: the user card (name, email, "Send message" chat) | avatar | avatar_card popover (Discuss) | | not yet | | the chat is Discuss, on the "Around the request" list; tooltip with the name is built. Left for the user to decide with that list |
| A follower who isn't an assignee: opens the to-do by link, reads it and its chatter, may post; Project users may even edit | /odoo/to-do/<id> | task_visibility_rule, task_visibility_rule_project_user, _mail_post_access | | built | sharing.yaml#follower-cannot-save, tests/access (todo, todo_detail, chatter: Marc follows 213), tests/api/follower_write.mjs | Q-S1 A built 2026-11-28: read rules on todo_detail and the chatter tables are "assignee or follower of a to-do" (`todo` stays assignee only, so never on their board); post_message, react, toggle_bookmark, mark_read, mark_unread and unfollow run on `todo_detail` and accept a follower; everything else stays assignee only (23 API writes refused as Marc). The panel opens read-only with the strip; chatter without edit, pin, follower changes, file removal or activities. Not on their board in Odoo either. notes/follower-visibility.md, Q-S1 |
| A removed assignee keeps the old notices; in Odoo they still open the to-do (follower) | Odoo inbox | as above | mail_notification | built | (tests/access/chatter.yaml: Marc reads his old notice 5250 on 213) | Q-S1 A: a removed assignee stays a follower, so their old notice's link opens the to-do read-only |
| Activities only for the to-do's assignees | schedule dialog | (Odoo: any user, who then follows) | mail_activity | built | activities.yaml | chunk 04 Q-A1 |
| Live: a shared to-do appears on the colleague's nodo-4 board without reload | board | (ours) | NOTIFY on project_task | built | | chunk 01 live updates; every assignee change writes the to-do row (binding rule) |
| Portal / customer sharing (project sharing, Share action, portal links) | | portal.mixin, project.privacy_visibility, project_sharing_portal_user_ids | | built (left out) | | To-do doesn't use it: the form's ⋮ menu has no Share (todo_form_cog_menu.js, chunk 02 row "No Share, Print"); portal links need a project. Project app is on "Around the request" |

Status counts (2026-11-28, after the build): 28 rows: 25 built (incl. the portal row, left out
by design), 2 partly (list and card avatars: initials, photos wait on files), 1 not yet (the
avatar card, with the "Around the request" list).
