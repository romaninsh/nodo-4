# P05 Chatter and followers on projects: features

Studied 2026-12-02 in Odoo 20 (an isolated tab of my own, as Mitchell Admin, closed after),
`refs/odoo-source/odoo/addons/project` and `addons/mail`, and the database (R&D and Renovations,
agents/README.md "Test records"). Notes in `notes/`, wireframe in `mockups/project-page.html`,
scenarios in `tests/scenarios/project_chatter.yaml` (built 2026-12-02: 8 scenarios, 21 steps, green; access cases in tests/access/project_chatter.yaml),
fixture `tests/fixtures/project_chatter.json`. Screenshots in `shots/` (git-ignored).

Statuses: `built`, `partly`, `not yet` (later part named), `postponed`, `won't`, `speccing`.

## Groundwork (architecture items, ours)

| feature | status | scenario | notes |
|---|---|---|---|
| One card key: board_task folded into work_card, the 4 card actions on work_card (P04 #8) | built (the board sorts by work_card's `my_rank`, the same SQL; no second rank column) | (project_board.yaml moved) | notes/groundwork.md #1 |
| Spike: `task`'s rule through `todo_detail` (P04 #9) | not yet (later: the Step C spike showed relation rules refuse task inserts; NOTES.md) | | groundwork.md #2; before project_record |
| `cv::pickable` → lib/project.rhai (P01 #13) | built (P02) | | groundwork.md #3; P05 adds readable/writable |
| Model ids from `odoo_model`, no literal 2146 (P03 #9) | built (`rec::model_id`, lib/mail/records.rhai) | | groundwork.md #4 |
| Message builders per model; no subject on project messages | built (`m::comment(model, …)`, `m::invite`, activity builders take the model) | project_chatter.yaml#manager-posts-on-a-project | groundwork.md #5 |
| Chatter on `(model, res_id)`: record table per model (`project_record`), one set of top-level chatter actions, `Chatter { model, resId }` (review #8) | built (21 top-level actions; `rec::chatter` / `rec::require`) | all of project_chatter.yaml | notes/record-table.md; Q-H6, Q-H7 |

## Project chatter

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Where it lives: a project page with details read-only and the chatter | project form + chatter | project form view | | partly (/project/:id/about, reached from the board header's name and "About", message links and a task's preferences hint; not yet: the header's star and an overview-row "About this project" entry, the row has no ⋮ menu today) | | notes/project-page.md, mockup; Q-H1 |
| Message list: newest first, days, authors, system messages ("Project created", "created from template") | thread | _message_fetch | mail_message model project.project | built | (display) | project-messages.md; P06 tracking, P12 updates add more |
| Send message / Log note on a project (managers) | composer | message_post, _mail_post_access write | mail_message (+ recipients, notifications) | built | #manager-posts-on-a-project | project-messages.md; rows as 5442/5443 |
| Readers can't post: buttons greyed with the reason | chatter.xml canPostMessage | | | built (greyed out with the reason as tooltip and a line under them) | #project-user-reads-a-project | project-chatter-access.md; Q-H5 |
| Mentions, reactions, pin, bookmark, read/unread, edit/delete own, search | (chunk 03) | | | built | (existing chatter scenarios, migrated) | same rules on project messages |
| Who reads a project's chatter: Odoo's project read rule | | ir.access project rules | | built | (access tests) | project-chatter-access.md |

## Following a project

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Follow / unfollow myself (anyone who sees the project) | followers menu | message_subscribe (read) | mail_followers {Messages} | built | #task-follow-takes-project-preferences, #project-user-reads-a-project | follow-a-project.md rule 1 |
| Unfollow a project also unfollows its active tasks | Unfollow | project.message_unsubscribe | mail_followers deleted | built | #unfollow-project-leaves-its-tasks | rule 4; Q-H2 (ask first, ours) |
| Add followers (managers), optional notice | Add Followers dialog | mail.followers.edit | mail_followers, invite user_notification | built | #manager-adds-a-project-follower | rule 2 |
| Remove a follower (managers): also from its tasks | × | message_unsubscribe | | built | #manager-removes-a-project-follower | rule 4 |
| Notification preferences on a project: project subtypes (Task Created, Task Stage Changed, states), Task Waiting only with dependencies | preferences dialog | _mail_get_message_subtypes | mail_followers_mail_message_subtype_rel | built | #project-preferences-reach-my-tasks | rule 3 |
| Changing them rewrites my preferences on the project's tasks I follow | Update | project.message_subscribe(subtype_ids) | task followers' subtypes replaced | built | #project-preferences-reach-my-tasks | rule 3; Q-H3 (true hint) |
| New tasks: project followers follow them with mapped subtypes and get "Task Created" | | _message_auto_subscribe | | built (P01) | (project_board.yaml) | follower_map; checked again on task 263 |
| Project collaborators removed on unfollow (portal sharing) | | message_unsubscribe | project_collaborator | not yet | | P14 |
| Project updates follow the project's preferences | | update_ids.message_subscribe | | not yet | | P12 |

## Tasks, seen from their project

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Follow / Add followers on a task take the person's project preferences | followers menu | project.task.message_subscribe | | built | #task-follow-takes-project-preferences | task-follow-from-project.md (a gap today) |
| Task preferences dialog: hint linking to the project | dialog hint | follower_subtype_dialog parentRecordHint | | built | (web) | task-follow-from-project.md |
| "Update All" (apply to every task of the project, following them all) | Update All | message_update_siblings_subscription | | won't (Q-H4: left out; the task dialog points to the project) | | Q-H4 (recommend leave out) |

## Activities and files

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Activities on a project: plan, edit, done, cancel (managers; mine for others) | Activity, Planned Activities | mail.activity rules | mail_activity res_model_id 2149 | built (Role field: P15) | #manager-posts-on-a-project | activities-and-files.md |
| Activities on tasks become editable: plan for yourself (anyone who reads the task); for others, and others' activities, project users (review #1) | task panel / page | | mail_activity 2146 | built | (activities.yaml migrated) | was read-only (P02 "not yet → P05") |
| Activity Role field | dialog | project roles | role_id | not yet | | P15 |
| Files list with Remove on projects and tasks | paperclip | ir_attachment unlink (write) | ir_attachment | built (project page and task chatter; Remove by write rights) | | standing files rule: no upload/open/download |
| Add / open / download files | | | | postponed | | files rule (2026-11-28) |
