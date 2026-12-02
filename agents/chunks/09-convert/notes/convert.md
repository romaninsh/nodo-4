# Convert to Task: the dialog and the rows it writes

Studied 2026-11-29 04:13-04:18 as Mitchell Admin in an isolated browser tab
(`shots/01` to `08`, git-ignored). Throwaway to-dos 224, 225, 226, created from Odoo's form and
converted (now project tasks in Office Design, AGR - S00035 and Research & Development; kept as
the reference rows).

**The user's answers (2026-11-29, README Decisions):** nodo-4 converts, as **one action**
writing exactly what Odoo's conversion writes (Q-V1; the "never write project tasks" rule is
retired); the customer email is **sent** by nodo-4 through its own HTTP email API (Q-V2,
`email.md`); the sales order item follows Odoo's rule (Q-V3, `sale-line.md`); only existing
projects (Q-V4); afterwards you **land on the new task** (Q-V5, `task-screen.md`).

## What Vantage already does

- The dialog is a plain form over existing tables (`todo`, `todo_user`, `todo_tag`, `person`,
  `tag`) plus a new read-only `project` table.
- A `kind: script` body with an `atomic { … }` block writes the task row, the link rows and the
  chatter rows together, as `save_todo` does; the email is sent **after** the block by calling
  the `send_email` action (`actions.*` can't run inside `atomic`; a failed email must never undo
  the conversion: `vantage-faq/references/follow-up-work.md`, "Don't").
- Tracking HTML, follower, notice and inbox-notification helpers exist in `lib/odoo_mail.rhai`
  (`tracking`, `assigned`, `inbox_notification`); assignee and tag changes reuse `save_todo`'s
  helpers in `lib/board.rhai`.
- Live: the card leaves every assignee's board by itself (`todo` listens to `project_task`; the
  row rule drops rows with a project).
- The audit log: `application.yaml` `log_events:` records every action run (who, when, key,
  args); `send_email` is logged there.

## What the user sees in Odoo

- To-do form, ⋮ menu: Duplicate, Archive, Delete, Version History, a divider, **Convert to
  Task** (`shots/01-actions-menu.png`). Only for users in Project's "User" group
  (`project.group_project_user`; Mitchell (manager) and Marc, not Monica) and only on a to-do.
  Not in the list's, board's or calendar's menus.
- Opening the ⋮ menu **saves** the form's unsaved changes first (to-do 225's priority and done
  tick were written when the menu opened).
- A medium modal **"Convert to Task"** (`shots/02-dialog.png`) on the same task record:
  - **Project** (required, red label, focused, empty);
  - **Assignees**: the to-do's assignees as avatar chips, a picker to add more;
  - **Tags**: the to-do's tags; the picker lists **the chosen project's tags first** (those on
    its last 1000 tasks: Office Design → Bug, Design, External, Interior, New Feature), then
    every other tag by name, "Search more…" (`shots/06-tags-dropdown.png`); typing a new name
    offers `Create "…"`; clicking a chip recolours the tag; placeholder "Choose tags from the
    selected project";
  - footer **Convert to Task** (primary), **Discard**; × in the header.
- **Convert with no project**: the field turns red, toast "Missing required fields"
  (`shots/03-empty-project.png`). Nothing written.
- **Project picker** (`shots/04-project-dropdown.png`): 8 projects then "Search more…", by
  sequence then name: ACME - S00037…, After-Sales Services, AGR - S00035…, DPC - S00036…, Home
  Construction, Office Design, Renovations, Research & Development. Not offered: templates
  (Kitchen Assembly, Product Launch Campaign, Sales Order), the archived Home Make Over, the
  three companies' "Internal" timesheet projects. A name that matches nothing offers
  `Create "…"` / `Create and edit…` (`shots/05`): out of scope (Q-V4).
- After converting, Odoo opens the **project task's form** (`/odoo/to-do/224/project.task/224`,
  `shots/07-after-convert.png`); the to-do is gone from the To-do app for everyone.

## What the original's code does

- Menu: `project_todo/static/src/views/todo_form/todo_form_controller.js:actionMenuItems`
  (`user.hasGroup("project.group_project_user")` and `!project_id`) runs
  `project_todo.project_task_action_convert_todo_to_task` (`views/project_task_views.xml`:
  `target new`, `dialog_size medium`, view `project_task_view_todo_conversion_form`).
- The dialog edits the **same `project.task` row**: `company_id` (invisible), `project_id`
  (required, `default_focus`), `user_ids`, `tag_ids` (`context {'project_id': project_id}` →
  `project/models/project_tags.py:name_search`, project's tags first; `no_create_edit`). Its
  button `action_convert_to_task` first **saves the form** (one `write` of the changed fields:
  `project_id`, `user_ids` / `tag_ids` when changed, plus the onchange's `state`), then
  `project_todo/models/project_task.py:action_convert_to_task` writes `company_id =
  project_id.company_id` and returns the task's form.
- **Projects offered** (`hr_timesheet/models/project_task.py`, `project_id` domain, plus the
  record rules in `project/security/ir.access.csv`):
  - `active`, `is_template` false, not a company's `internal_project_id`;
  - company empty or one of mine (`project_comp_rule`);
  - readable: a project manager reads every project (`project_project_manager_rule`); anyone
    else reads projects with `privacy_visibility` `employees` or `portal`, or where they are a
    **team member** (`project_allowed_internal_users_rel`; Research & Development is
    "followers" with Mitchell its only member, so Marc doesn't see it);
  - order `project.project._order = "sequence, name, id"`.
- **On the write** (`project/models/project_task.py`, `sale_project`, `sale_timesheet`):
  - `stage_id` (`_compute_stage_id`): the project's first stage, `_get_default_task_stage` =
    the stages linked to the project (`project_task_type_rel`) ordered by `fold, sequence, id`
    (every demo project: New, id 1).
  - `company_id` (`_compute_company_id`, then `action_convert_to_task`): the project's company,
    empty when it has none.
  - `partner_id` (Customer; `sale_project`'s `_compute_partner_id`): the project's customer
    **only when the project is billable** (`allow_billable`), else empty; `partner_phone` =
    that customer's phone.
  - `sale_line_id` / `sale_order_id`: `sale-line.md`.
  - `state`: `_onchange_project_id` sets `01_in_progress` when the to-do is not done, cancelled
    or waiting, so `write` stamps `date_last_stage_update = now` (line 1445); a done to-do stays
    `1_done` and keeps its stamp.
  - `duration_tracking` (`mail/models/mail_tracking_duration_mixin.py`): the old map with
    `"0"` += whole minutes since its `d`, then `s` = the new stage id, `d` = now (a to-do's map
    is `{"d": <created>, "s": 0}`; 224 gave `{"0": 0, "d": now, "s": 1}`).
  - Followers (`_message_auto_subscribe`, policy `update`): each **project follower** becomes a
    task follower; their subtypes mapped through `mail_message_subtype.parent_id` (project
    "Task Created" 40 → task 29 etc.) plus the generic ones (Messages 1); a project follower
    with no subtypes is added with none. Existing followers gain missing subtypes, lose none.
  - "Task Converted from To-Do": project followers with the project's "Task Created" (40) get a
    `message_notify` (none in the demo).
  - Assignees: portal assignees who don't follow the project are removed; after `company_id`
    is set, assignees outside that company are removed. New assignees: notice, follower,
    `date_assign` (when the to-do had none), personal stage row, as `save_todo` writes.
  - Tracking (one message for the save): subtype **Stage Changed (30)** (`stage_id` changed),
    threaded under the task's last message (`parent_id`), `record_company_id` 1, signature
    true. Lines in tracking order: Assignees (3) when changed, Project (4), Stage (6),
    Customer (10) when set, Sales Order Item when set. Tags and company aren't tracked.
  - `_track_template`: stage New has `mail_template_id` 28 "Project: Request Acknowledgment" →
    the "Reception of <title>" message and email (`email.md`).
  - `access_token` (portal mixin): set when the email renders the customer's link (224, 225;
    not 226, which had no recipient): a random UUID4.
- Odoo's To-do action domain (`user_ids in [uid], project_id = False, parent_id = False,
  is_template = False`): the converted task leaves board, list, calendar and activities.

## What the database shows

Before (all three): the rows `create_todo` writes (task, user rows, follower(s), "Task Created"
29; Marc's assignment notice on 224).

**224 → Office Design** (project 1: billable, no company, customer Joel Willis 8, no sales
order item; followers Mitchell (no subtypes) and Marc (Messages)); dialog: tag Design added:

| table | change |
|---|---|
| project_task 224 | project_id 1, stage_id 1, partner_id 8, partner_phone "(683)-556-5104", company_id NULL, date_last_stage_update now (was NULL), duration_tracking `{"0": 0, "d": now, "s": 1}`, access_token set, write_uid 2 / write_date; state, priority, sequence, display_in_project, date_assign unchanged; sale_line_id NULL (Joel has no service order line) |
| project_tags_project_task_rel | + (224, 9 Design) |
| project_task_user_rel | unchanged (225 Mitchell Inbox 5, 226 Marc Inbox 12) |
| mail_followers | + 688 Joel Willis, Messages (the email's recipient) |
| mail_message 5296 | tracking, subtype 30, parent 5294, record_company_id 1, signature true: `<div>None → <b>Office Design</b> <i>(Project)</i><br>None → <b>New</b> <i>(Stage)</i><br>None → <b>Joel Willis</b> <i>(Customer)</i>\n</div>` |
| mail_message 5297 + rel, notification 327, mail_mail 293 | "Reception of …" to Joel (`email.md`) |

**225 → AGR - S00035 - Acme Corporation - Sales Order** (project 13: billable, company 1,
customer Acme 10, sales order item 71; followers Mitchell (Messages), Joel (no subtypes)); the
to-do was done, Today, High:

| table | change |
|---|---|
| project_task 225 | project_id 13, stage_id 1, company_id 1, partner_id 10, partner_phone, sale_line_id 71, sale_order_id 35, state stays 1_done, date_last_stage_update unchanged, duration_tracking, access_token |
| mail_followers | + 690 Joel Willis **no subtypes** (from the project), + 691 Acme (Messages, the email) |
| mail_message 5300 | tracking 30, parent 5299: Project, Stage, Customer "Acme Corporation", Sales Order Item "S00035 - Senior Architect (Invoice on Timesheets) (Acme Corporation)" |
| mail_message 5301 + notification 328 + mail_mail 294 | "Reception of …" to Acme |

**226 → Research & Development** (project 2: not billable, no company, no customer; follower
Mitchell (Messages)); dialog: Marc added:

| table | change |
|---|---|
| project_task 226 | project_id 2, stage_id 1, no company, no customer, date_last_stage_update now, duration_tracking, no access_token |
| project_task_user_rel | + 229 (Marc, his Inbox 12) |
| mail_followers | + 693 Marc (Messages) |
| mail_message 5303 + notification 329 + mail_mail 295 | Marc's assignment notice (`user_notification`, as chunk 05; nodo-4 writes it inbox-only by the earlier decision) |
| mail_message 5304 | tracking 30: `Mitchell Admin → <b>Mitchell Admin, Marc Demo</b> <i>(Assignees)</i><br>None → <b>Research &amp; Development</b> <i>(Project)</i><br>None → <b>New</b> <i>(Stage)</i>` |
| mail_message 5305 | auto_comment "Reception of …", "Dear customer,", **no recipient**, no notification, no email |

No "Task Converted from To-Do" in any case; no project, stage or tag created.

## Anti-patterns

- **The menu saves your unsaved edits** by opening it. Ours ("forms save explicitly"): with
  unsaved changes, "Convert to Task" first asks Save / Discard / Keep editing.
- **"Missing required fields"** toast. Ours: "Choose a project" under the field.
- **Silent consequences**: nothing says the to-do leaves To-do or that the customer gets an
  email. Ours: one line under the project (wireframe).
- **Tags mixed** with no divider. Ours: "In this project", then "Other tags".

## Our design

Names are binding for the implementer.

- **Tables** (read-only unless said):
  - `project` (`project_project`): id, name (`name->>lang`), company_id, partner_id,
    allow_billable, sale_line_id, reinvoiced_sale_order_id, privacy_visibility, sequence,
    active, is_template, `first_stage_id` (expr: linked stage by fold, sequence, id),
    `first_stage_template_id` (that stage's `mail_template_id`). Row rule: active, not a
    template, not a company's `internal_project_id`, company empty or in my companies
    (`res_company_users_rel`), and readable (`person.is_manager`, or privacy employees/portal,
    or I am in `project_allowed_internal_users_rel`). Ordered sequence, name, id.
  - `project_follower` (query table over `mail_followers` + subtype rel for
    `res_model = 'project.project'`): partner_id, subtype ids, and the mapped task subtypes.
  - `project_tag_rank` (query table): the project's tags on its last 1000 tasks.
  - `task_stage` (`project_task_type` with `user_id IS NULL`): id, name, sequence, fold,
    mail_template_id. (`personal_stage` stays the personal one.)
  - `sale_line` (`sale_order_line` + order): see `sale-line.md`.
- **Person**: new expr `person.is_project_user` (group `project.group_project_user`, implied
  groups, as `is_manager` is built).
- **Action `convert_to_task`** (`kind: script`, `table: todo`, args `project_id` (required),
  `user_ids`, `tag_ids`, `new_tags`), body:
  1. checks: I am an assignee; the row is still a to-do ("Only to-dos can be converted"); I am a
     project user ("Only Project users can convert to-dos"); a project was given ("Choose a
     project"); the `project` table shows it to me ("That project can't be picked").
  2. `atomic { … }`: the assignee/tag changes (save_todo's helpers), the task columns above,
     `sale-line.md`'s rule (`lib/sale_line.rhai`), duration tracking, followers from the
     project, the tracking message (subtype 30), "Task Converted from To-Do" when a project
     follower has subtype 40, the stage's template message and its partner rel, follower and
     notification rows (`email.md`), `access_token` when there is a recipient.
  3. after the block: `actions.send_email(message_id)` when the message has a recipient; its
     outcome is returned, never thrown.
  4. returns `#{ task_id, email: "sent" | "failed" | "none", email_error }`.
- The `todo` hook's project-task guard: `convert_to_task` is the one caller allowed to turn a
  to-do row into a task (stored: no project; record: a project). Every other path still refuses
  (scenario `converted-in-odoo`). Project-task writes in general come with the Project area.
- **Web**: "Convert to Task" in the to-do panel's ⋮ (project users only); `ConvertDialog`
  (`web/todo/src/components/form/ConvertDialog.tsx`, `mockups/convert.html`); on success it
  navigates to `/task/:id` (`task-screen.md`) and shows the email outcome as a toast.

## Scenario

`tests/scenarios/project_tasks.yaml`: `converted-in-odoo` (green; was convert.yaml); what-ifs `nodo-converts-*` named
and unwritten until the tables and the `convert` fixture exist. Their steps are drafted in
`agents/chunks/09-convert/scenarios-draft.yaml` (Office Design with a customer = 224's rows;
AGR billable and done = 225; R&D adding Marc = 226; Home Construction (fallback sales line);
refusals; the email failing).

## How it is checked

Scenarios for the rows; in Odoo: a to-do converted in nodo-4 opens in Project with the same
chatter as 224-226 (tracking lines, "Reception of …" with a green envelope), and the Sales Order
Item Odoo would have picked.
