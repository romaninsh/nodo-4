# The project page becomes editable (`/project/:id/about`) and `save_project`

Studied 2026-12-02 on project 16 (renamed, manager Mitchell → Marc, tag Internal, description,
visibility portal → Team members only; then billable off; then timesheets off) and project 18
(Billable on, customer Ready Mat, planned dates): agents/README.md "Test records". Code:
`project/models/project_project.py` `write` (721-824), `_compute_allowed_internal_user_ids`,
`_change_privacy_visibility`; `hr_timesheet` `write`; `sale_project` `_compute_partner_id`,
`_onchange_partner_id`, `write`; `mail/models/mail_track_mixin.py` (tracking order 413-451).
Shots `05`-`09`, `18`.

## What Vantage already does
- The page, the chatter, live updates (NOTIFY on `project_project`), `useRecordForm` (P02:
  dirty state, Save / Discard, Ctrl+S / Alt+S, the "Save / Discard / Keep editing" prompt) and
  the field components (ChipFields for tags and people, the customer picker, the date range,
  `DescriptionEditor`): reused, nothing new in Vantage.
- One `atomic: true` script per save; the API refuses actions to sessions the body refuses.
- `lib/odoo_mail.rhai` `tracking_line`, `user_notice`; `lib/mail/notify.rhai` (the notice's
  inbox/email notification row per preference and the SQLite event); `lib/mail/followers.rhai`
  `subscribe`; `lib/tags.rhai`; `lib/html_history.rhai` is NOT used (the project description has
  no version history in Odoo).

## What Odoo shows (project form, managers)
Header: name (big), favourite star. Left: Customer with its address, **phone and email (editable,
they write the customer's contact)**, Tags. Right: Project Manager (read-only when archived),
Planned Date (range). Tabs: Map (Google Maps, only with an address), Description (HTML),
Settings (Name of Tasks, Project's Email, Company, Analytic account (accounting group only),
Allocated Time, Sales Order, Sales Order Item; Visibility (4 radio options) + Team Members +
"Invite Portal Users" + an explanation; Tasks Management: Recurring Tasks, Task Dependencies,
Milestones; Time Billing: Timesheets, Billable), Invoicing (Sales). Smart buttons (Estimated
and Real Costs, Tasks n/m, Status, Sales Order / Make Billable, Timesheets, Burndown Chart, More
› Milestones, Sales Items, Rating, Customer View). Autosaves on leaving; a cloud icon saves.

The **Customer field is hidden while Billable is off** (shot 17/18: project 18 showed no
Customer until Billable was ticked in Settings).

## What a save writes (Odoo's rows)

`project_project` changed columns, `write_uid` me, `write_date` now; then:

| field | side effects in Odoo | tracked as (label, sequence) |
|---|---|---|
| name | renames the analytic account when no other project uses it (`account_analytic_account.name`, and a tracking note on the ACCOUNT: `old → <b>new</b> <i>(Analytic Account)</i>`, message 5452) | Name (100) |
| customer (`partner_id`) | `allow_billable` → true (form onchange); on portal/invited_users: a collaborator for the new customer if missing; the account's partner is NOT changed. The form also re-saves the customer's phone and email, bumping `res_partner.write_uid/write_date` (partner 10 at 14:29:47, 12 at 14:39:54) | Email (1), Phone (2): the customer's email and phone, old → new; Customer (100) |
| tags | `project_project_project_tags_rel` rows | not tracked |
| manager (`user_id`) | the new manager follows (default subtypes {1}); a notice "You have been assigned to the Project X" to them unless it is me (user_notification, see below); on followers/invited_users visibility they become a team member; the old manager stays follower and team member | Project Manager (100) |
| planned dates | both or neither: one cleared clears both; end ≥ start (DB check) | Expiration Date (100), the END date only, shown "Dec 31, 2026" |
| description | HTML stored as is | not tracked |
| label_tasks | `{"<lang>": …}`; empty → "Tasks" | not tracked |
| company | visibility.md / settings.md | not tracked |
| visibility, team members | visibility.md | Visibility (100) |
| feature toggles | settings.md | not tracked |

**One tracking message per save** on the project (`tracking`, subtype 2 Note, internal, notify
message id, no company, no signature), lines sorted by (sequence, field name): Email, Phone,
Expiration Date, Name, Customer, Visibility, Project Manager. Format per line
`old → <b>new</b> <i>(Label)</i>` joined by `<br>`, wrapped `<div>…\n</div>`; an EMPTY value
prints **`None`** on either side (`None → <b>Ready Mat</b>`, `Acme Corporation → <b>None</b>`):
not the to-do's "leave the old part out". Values: names for people and customers, Odoo's
visibility labels ("All internal users and invited portal users" → "Team members only"), dates
"Dec 31, 2026" (`%b %-d, %Y`).

**The manager notice** (message 5450 on project 16): `user_notification`, subtype 2, internal,
layout `mail.mail_notification_layout`, subject `You have been assigned to <name>`,
`record_company_id` = my company, signature on, partner rel row for the new manager, body
exactly
`<span><span>Dear Marc Demo,</span>\n    <br><br>\n    <span style="margin-top:8px">You have been assigned to the Project AnalystP06: edited.</span>\n    <br></span>`
(the project's NEW name). Notification per the manager's preference (Marc: email, Odoo's
mail_mail failed without SMTP); nodo writes the notification row and an event, as the task
assignment notice (P01 Decisions "Notifications"). Posted BEFORE the tracking message (5450,
then 5451).

## Anti-patterns left behind
- **Autosave**: Odoo saves when you leave the form. nodo: explicit Save / Discard (binding).
- **Editing the customer's phone and email from the project** writes the customer's contact
  record, from a screen about something else; and every customer change re-saves that contact.
  nodo shows phone and email read-only under the customer and never writes `res_partner`
  (the only Odoo difference: the contact's `write_date` isn't bumped).
- **The customer field vanishes when Billable is off**, and switching Billable off silently
  clears the customer (tracked as Email/Phone/Customer → None, shot 09). nodo always shows
  Customer; Billable is the Sales area's (Q-P6-3).
- **Smart buttons with zeroes and "Make Billable"** belong to other areas; the page links only
  what exists (Tasks n, Status from P12 later).
- **Map tab** (Google): around the request.

## Our design (mockups/project-page-edit.html)

Same page, same places as P05's approved read-only page; for a project manager the left side
becomes a form (Save / Discard appear once something changes). For everyone else it stays
read-only as now. Archived projects are read-only for everyone, with a banner "This project is
archived" and Unarchive (managers) (archive-and-delete.md).

Left column, top to bottom:
1. Name (large input).
2. Customer (picker) with phone and email read-only under it; a hint once a customer is picked
   on a shared project: "Acme Corporation is invited to see this project."
3. Project manager (people picker, internal users of the project's company; "No manager"
   allowed).
4. Planned dates (start → end).
5. Tags (ChipFields over project tags, colours as everywhere; create a tag by typing, as the task
   form).
6. Tabs **Description** (DescriptionEditor, the same round-trip guard as tasks) and **Settings**:
   - Name of the tasks ("Tasks", "Tickets", …);
   - Company (only for people with more than one company; "All companies" when empty);
   - Who can see it (visibility.md), team members;
   - Task features: Recurring tasks, Task dependencies, Milestones (settings.md);
   - Time: Timesheets (switch), Allocated time (read-only, Timesheets area), Billable (Q-P6-3),
     Sales order item (read-only, Sales area).
Header (P05): breadcrumb, star (the P05 "partly" item: now here too), Tasks n, Follow, and a
**⋮ menu** (managers): Archive / Unarchive, Delete.

**Action `save_project`** (new, `kind: script`, top-level like the P05 record actions, not a
row action: `project`'s rule hides archived projects and templates, so the body reads the
project by `id` and checks with `lib/project.rhai` `writable`; `atomic: true`): args `id`, then
only the changed fields:
`name`, `partner_id` (0 clears), `user_id` (0 = no manager), `date_start`, `date` ("" clears
both), `tag_ids` (array), `new_tags` (array of names), `description`, `label_tasks`,
`company_id` (0 = all), `privacy_visibility`, `member_ids` (array of user ids),
`allow_recurring_tasks`, `allow_task_dependencies`, `allow_milestones`, `allow_timesheets`.
Returns `#{ id, write_date, events }`.
1. Refuse unless a project manager who can read the project ("Only project managers can change
   projects"); refuse on an archived project ("This project is archived: unarchive it to change
   it"); the date rules as in new-project.md; a manager outside the project's company:
   "Pick a manager who works for <company>".
2. Apply in Odoo's order: dates, name (+ account rename), customer (+ billable on, collaborator),
   manager (+ follower, team member, notice), visibility and team (visibility.md), company,
   toggles (settings.md), tags, description, label.
3. One project tracking message (lines as above), one account tracking message when renamed.
4. Writers in `lib/project/write.rhai` (new; `fields(h, p, args, ctx)` → the changed columns and
   tracking lines, `apply(h, …)`), the tracking line builder generalised in `lib/odoo_mail.rhai`
   (`tracking_note(model, res_id, lines, author, at)` with the `None` rule for projects; the
   task's builder unchanged).

Web: `useRecordForm` over `project_records` with `save_project`; the fields come from
`project_record` (new columns: `partner_phone`, `partner_email`, `allow_milestones`,
`allow_recurring_tasks`, `allow_timesheets`, `allow_billable`, `allocated_hours`,
`sale_line_label`, `company_name`, `can_edit`, `can_delete`), live.

## How it is checked
Scenarios `project_edit.yaml#manager-edits-a-project`, `#customer-on-an-internal-project`,
`#planned-dates-both-or-neither`, `#project-user-cannot-edit`, `#archived-project-is-read-only`.
Display (read-only for Marc, Settings tab, hints): by looking, as the mockup. After building:
edit a throwaway project in nodo and compare the tracking message byte for byte with 5451 / 5459.
