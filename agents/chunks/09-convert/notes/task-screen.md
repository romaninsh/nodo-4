# The first task screen (`/task/:id`), the seed of the Project app

The user (Q-V5, README Decisions): "always navigate to the newly created entity"; after a
conversion that is the new project task, and nodo-4 has no task screen yet, so chunk 09 brings
the first one. Project (projects, tasks, stages, the full task form) is the next area after
To-do; this screen is its seed and must grow into Odoo's task form there, not be thrown away.

## What Odoo shows (task 224, `shots/07-after-convert.png`; `project/views/project_task_views.xml:view_task_form2`)

- Header: breadcrumb ("… / title"), ⋮ actions, record pager; **stage bar** (the project's
  stages: New 1m · In Progress · Done · … (folded: Cancelled)), clickable.
- Title (large, editable), **priority star(s)** (Odoo 20 task: three stars as To-do), the
  **state** button ("In Progress" with a menu: In Progress, Changes Requested, Approved,
  Cancelled, Done; Waiting when blocked).
- Left column: **Project**, **Milestone** (when the project uses milestones; "e.g. Product
  Launch"), **Assignees**. Right column: **Tags**, **Customer**, **Sales Order Item** (billable
  projects; "Non-billable" placeholder, a + to create one), **Deadline** (with the recurrence
  toggle), **Allocated Time** (0h (0%)), task properties.
- Smart buttons when relevant: parent task, recurring tasks, sub-tasks (n/m), blocked tasks,
  ratings.
- Tabs: **Description** ("Add details about this task…"), **Timesheets**, **Sub-tasks**,
  **Blocked By** (and Extra Info for project managers).
- **Chatter**: Send message / Log note / Activity, search, files, followers (3), the messages
  (224: the "Reception of …" email with a red envelope, the tracking message, Marc's notice,
  "Task Created").
- Every field is editable for a project user who can write the task; Odoo autosaves.

## Who may open it (Odoo's access, `project/security/ir.access.csv`)

Internal users only (nodo-4 signs in internal users only). A task is readable when its company
is empty or one of mine (`task_comp_rule`), and:

- a **project manager** (`project.group_project_manager`, Mitchell): every task with a project
  (`project_manager_all_project_tasks_rule`), read and write;
- a **project user** (Marc): the project is readable to me (privacy `employees`/`portal`, or I
  am a team member in `project_allowed_internal_users_rel`), **or** I follow the task, **or** I
  am an assignee (`task_visibility_rule_project_user`, read and write;
  `ir_rule_private_task`, read);
- any **other employee** (Monica): the same condition, **read only** (`task_visibility_rule`).

Readable project = the `project` table's rule (convert.md) without the "not a template / not
internal / active" picker filters. For the person who just converted, the task is always
readable (they are an assignee).

## Our design (minimal, Q-V7 decides what is editable)

- Route `/task/:id` in `web/todo`, opened after a conversion and from the converted to-do's
  old link (after-conversion.md). Page `TaskPage.tsx`, the to-do panel's layout as a full page.
- Shows, read-only unless Q-V7 says otherwise:
  - the stage bar (the project's stages by sequence, folded ones under "…", the current one
    highlighted, the time in it from `duration_tracking`), not clickable;
  - title, priority stars, state badge ("In Progress", "Done", …: Odoo's state labels);
  - Project, Assignees (avatars), Tags (coloured chips), Customer, Sales Order Item (label as
    `sale-line.md`), Deadline;
  - Description, read-only, with the to-do panel's HTML viewer (no editor);
  - **Chatter: ours (chunk 03)**, fully working: Send message, Log note, follow/unfollow, the
    followers list, the messages with the email envelope (green sent / red with reason);
    activities shown read-only (scheduling on tasks comes with Project).
  - Not shown (with the Project area): Milestone, Allocated Time, recurrence, properties,
    smart buttons, Timesheets / Sub-tasks / Blocked By tabs, ⋮ actions, pager.
  - A line under the header: "Project tasks open in nodo-4 to read and discuss; editing them
    comes with the Project area." (wording to settle on the wireframe).
- Data: API entity `tasks` over a new table `task` (`project_task`, `project_id IS NOT NULL`,
  `is_template` false) with Odoo's read rule above as its row rule (`invariants:` over
  `session.uid`, the person's groups (`person.is_manager`, `is_project_user`), companies,
  followers, assignees). No write actions in this chunk except the chatter's.
- **Chatter on project tasks**: the chatter actions (`post_message`, `follow`, `unfollow`, …)
  today check "I am an assignee of this to-do" and the `todo` guard; they gain the task case:
  allowed when the `task` table shows me the task (read access), as Odoo lets any reader post
  and follow. What they write is the same rows (subtypes, followers, inbox notifications), so
  no new rule.
- **Built (follow-up, 2026-11-29)**, from Odoo's mail code: every chatter action runs on
  `todo_detail` and asks `lib/task_access.rhai:chatter_may(t, person, assignee, follower,
  need)`. `need = "read"`: Follow / Unfollow myself, my own notification preferences, edit or
  delete my own comment (`_can_edit_message`: the author), Pin / Unpin any message
  (`set_message_pin` has no write check). `need = "write"`: Add Followers, remove or change
  someone else (`message_subscribe` / `message_unsubscribe` of others check write). A to-do
  keeps "assignees only" for all of these. The web chatter takes `task={{ canWrite }}` and
  `lib/chatter.ts:chatterPerms` decides what it offers. Files and activities on tasks: Project area.
- Access tests: `tests/access/task.yaml`: Mitchell (manager) reads every project task; Marc
  reads 224 (assignee), 225 (AGR is `portal` visibility) and 226 (assignee), but not a
  Research & Development task he neither follows nor is assigned to (R&D is team-members-only,
  Mitchell its only member); Monica reads 224 and 225 (project visibility `portal`), not 226.
  Each reader may post and follow (to confirm in Odoo as Marc and Monica when built: mail lets
  a reader post on a record it can read).

## Mockup

`mockups/task.html`: our screen beside a sketch of Odoo's 224, with what each shows.
