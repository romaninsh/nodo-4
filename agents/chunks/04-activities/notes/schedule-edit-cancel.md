# Schedule, edit and cancel an activity (chatter, card popover)

Studied 2026-11-28 16:38-16:42 as Mitchell Admin (uid 2, partner 3, tz Europe/London) on to-do
205 "Analyst4: wizard to-do", with Marc Demo (uid 5, partner 6, tz Europe/Brussels, preference
"By Emails"). Activities 98 (Call for Marc, edited, then done), 99, 100, 101 (`mark-done.md`), 97
(deleted). Screenshots `shots/10`-`16`, `19`, `20`.

## What Vantage already does

- One schedule = the activity, the follower and the notice in one transaction: `kind: script`
  with `atomic: true`; nothing to build.
- Who may act: the `activity` table's row rule (to-dos I am on) plus "I am an assignee" in each
  body, as every chunk 01-03 action; one rule exception per new action on `activity`, `message`,
  `message_partner`, `notification`, `follower`, `follower_subtype` (the pattern in
  `table/message.yaml`).
- Live updates: `mail_activity` already has the `app_notify` trigger and `todo_activity` listens
  to it; new query tables listen to `mail_activity` too.
- Audit columns (`create_uid`, `write_uid`, `create_date`, `write_date`): a `normalise` hook on
  `activity`, as on `message`.
- Escaping: `lib/odoo_mail.rhai:escape`; colleagues: `odoo_mail.rhai:colleague`; follower rows:
  `follower_row`, `default_subtypes`; notices: `inbox_notification` (all exist).
- The note box: a plain textarea (Q-A5); Odoo's formatted notes are displayed with the chatter's
  existing HTML renderer, never edited.

## What the user sees

- **Activity** (chatter top bar, hotkey Shift+A with Odoo's modifier) opens **Schedule
  Activity**: a row of type chips (To-Do, Email, Call, Meeting, Document, with their icons), then
  Summary (tag icon), Due date (calendar icon, "Dec 3"), Assigned to (avatar picker, internal
  users who aren't "light" users), Role, and "Log a note" (rich editor). Footer **Save**
  (primary), **Mark Done**, **Discard**. The same dialog opens from the card popover's "Schedule
  an activity" and the activity view.
- Picking a chip resets the summary to the type's summary ("To-Do", "Call"…) and the due date to
  today + the type's delay (To-Do 5 days → Dec 3, Call 2 days → Nov 30, Email/Meeting 0 → the
  date already there). Call adds "Phone number". Meeting replaces the form with "Pick a date and
  time" and **Schedule Meeting** (calendar module; Q-A2).
- After Save, the chatter shows **Planned Activities** (collapsible header) above the messages,
  sorted by due date: the assignee's avatar with a round badge of the type icon coloured by state
  (green planned, amber today, red overdue); "Due in 2 days:" (green) / "Tomorrow:" / "Today:"
  (amber) / "Yesterday:" / "3 days overdue:" (red), the summary in bold (else the type name),
  "for Marc Demo", an ⓘ tooltip (Activity type, Created on, Created by, Assigned to, Due on), the
  note, then **✓ Done** and **✎ Edit** (plus "Send" on Email types, "Call" on a phone, an upload
  button on Document types).
- **Edit** opens the same dialog filled in, titled "Schedule Activity", with **Delete** (bin icon,
  right). Delete removes the activity at once: no confirmation, no message.
- The card's activity icon opens a popover: a header per state ("Overdue", "Today", "Planned")
  with a count badge, each item with the summary (else type name), an envelope (Email types:
  compose), ✓ (mark done, inline feedback form), ✎ (edit), the assignee's avatar and name; then
  "+ Schedule an activity". With no activity: "Schedule activities to help you get things done."

## What the original's code does

- `mail/wizard/mail_activity_schedule.py:_action_schedule_activities` → `mail_activity_mixin.py:activity_schedule`
  → `_activity_schedule_create_vals`: `activity_type_id`, `summary`, `note`, `user_id`,
  `date_deadline`, `res_model_id` (2146), `res_id`, `automated false` (the dialog passes it).
- `mail_activity.py` stored computes: `res_model` from `res_model_id`; `res_name` = the to-do's
  display name; `user_tz` = the assignee's `tz` (related, stored, follows `user_id`);
  `technical_usage 'none'`; `active true`.
- `mail_activity.py:create`: when the assignee isn't me, `action_notify` posts the
  "assigned to you" notice (`message_notify`, template `mail.message_activity_assigned`, subject
  `"<res_name>: <summary or type name>" assigned to you`); then the assignee's partner is
  subscribed to the to-do (`message_subscribe`, default subtypes).
- `mail_activity.py:write`: a new `user_id` other than me → `action_notify` for that user and
  subscribe them; other changes write nothing else.
- Cancel: the Edit dialog's Delete is `unlink` (`mail_activity_views.xml:mail_activity_view_form_popup`);
  `activity_attachment_rel` rows go by cascade. No message.
- Assignee choices: `[('share','=',False), ('role','!=','light_user')]` (the field's domain).
- Due date defaults: `_compute_date_deadline` → `mail_activity_type.py:_get_date_deadline`
  (today in the user's time zone + `delay_count delay_unit`; from the previous deadline when
  `delay_from = previous_activity` and there is one, see `mark-done.md`).

## What the database shows

Schedule (16:39:37), Call, summary "Analyst4: call the plumber", due Nov 30, Marc, note typed
`Ask about <the> leak & price`:

| column | 98 |
|---|---|
| res_model_id, res_model, res_id | 2146, 'project.task', 205 |
| res_name | 'Analyst4: wizard to-do' |
| activity_type_id | 2 |
| user_id, user_tz | 5, 'Europe/Brussels' |
| summary | 'Analyst4: call the plumber' |
| note | `<div data-oe-version="2.0">Ask about &lt;the&gt; leak &amp; price</div>` |
| date_deadline | 2026-11-30 (date) |
| automated, technical_usage, active | false, 'none', true |
| phone, role_id, activity_plan_id, activity_template_id, calendar_event_id, date_done, feedback | NULL |
| create_uid, write_uid, create_date = write_date | 2, 2, 16:39:37.46 |

- `mail_followers` 657 (Marc, partner 6) with subtype 1 (Messages).
- `mail_message` 5215: `message_type 'user_notification'`, `subtype_id 2`, `is_internal true`,
  `author_id 3`, `email_from`/`reply_to` `"Mitchell Admin" <admin@example.com>`, `subject`
  `"Analyst4: wizard to-do: Analyst4: call the plumber" assigned to you`,
  `email_layout_xmlid 'mail.mail_notification_layout'`, `record_company_id 1`,
  `email_add_signature true`, `parent_id` NULL, `mail_activity_type_id` NULL, `message_id`
  `<…-openerp-message-notify@…>`, body exactly (`·` = space, `\n` = newline):
  `<div·style="margin:0px;·padding:0px;·font-size:13px">\n····\n····Dear·<span>Marc·Demo</span>,\n····<br><br>\n····<p>\n········<span>Mitchell·Admin</span>\n········has·just·assigned·you·the·following·activity·on·document\n········"Analyst4:·wizard·to-do"·(Task):\n········</p><ul>\n············<li>\n················<span>Analyst4:·call·the·plumber</span>\n················-·deadline:·<span>11/30/2026</span>\n············</li>\n········</ul>\n····\n</div>`
  (the date in the assignee's language format, en_US `MM/DD/YYYY`; "(Task)" is the model's name).
- `mail_message_res_partner_rel` (5215, 6).
- `mail_notification` 306: Marc, `notification_type 'email'`, failed (`mail_mail` 280), because
  his preference is email. **Ours: inbox only** (Q1/Q-C1): `author_id 3`, `mail_message_id`,
  `res_partner_id 6`, `notification_type 'inbox'`, `notification_status 'sent'`, `is_read` NULL.
- `project_task` 205 untouched (`write_date` stays 16:37:18).

Edit (16:40:38): due Nov 27, assignee Mitchell: `user_id 2`, `user_tz 'Europe/London'`,
`date_deadline 2026-11-27`, `write_uid 2`, `write_date` now; summary and note unchanged; no
message, no notification (reassigned to myself); Marc stays a follower.

Cancel of 97 (16:41:44, the wizard's To-Do activity, via Edit → Delete): the row is gone; no
message; nothing else changed.

## Anti-patterns

- **Delete hidden in the Edit dialog, with no confirmation** (a bin button right of Save). Ours:
  "Cancel" next to Done/Edit on the row and in the popover, with Odoo's immediacy but an Undo
  toast (Q-A6).
- **The note is an email-grade editor** (Odoo's full HTML editor in a small dialog). Ours: a
  plain text box (Q-A5); a formatted note Odoo wrote is shown read-only and kept untouched.
- **Anyone internal can be made responsible**, even someone who can't see the to-do: Marc
  became a follower of a private to-do he isn't on, which in Odoo gives him read access. Ours:
  only the to-do's assignees (Q-A1).
- **The assignment notice is an email** for "By Emails" users. Ours: inbox only (binding).
- Not anti-patterns, kept: the type chips, their defaults, the field order, the due labels and
  colours, "for <name>", the tooltip.

## Our design

Answers applied (2026-11-28, `questions.md`):
- Q-A1: the assignee must be **one of the to-do's assignees** (the picker lists only them; the
  actions refuse anyone else with "<name> isn't on this to-do").
- Q-A2: **no Meeting**: the chips are To-Do, Email, Call, Document (`offered_types` leaves out
  `category = 'meeting'`; the actions refuse it like a type of another model).
- Q-A3: Email, Call and Document are **plain activities**: no email composer, no phone box, no
  upload button (files are postponed, standing rule in `agents/README.md`).
- Q-A4: **no Role** field (`role_id` never written; it stays NULL).
- Q-A5: the note is a **simple text box** with line breaks. The actions take `note_text`;
  `lib/odoo_mail.rhai:note_html(text)` stores it exactly as Odoo's editor does, checked
  2026-11-28 on activity 105 (three lines typed with Enter, plus one Shift+Enter):
  `<div data-oe-version="2.0">Line·one·&amp;·&lt;a&gt;</div><div>Line·two<br>Line·two·b</div><div>Line·three</div>`.
  So: each line (split on `\n`) is escaped and wrapped in its own block, the first block
  `<div data-oe-version="2.0">`, the rest plain `<div>`, joined with nothing between them; no
  newline characters. Enter starts a block, Shift+Enter is `<br>` inside one; our plain box
  can't tell them apart, so every line break counts as Enter. An empty line becomes
  `<div><br></div>` (the editor's empty block; not observed). Empty text → no note (NULL).
  `plain_note(html)` turns a note back into text only when `note_html(plain_note(html)) ==
  html` (our own shape, so an Odoo note with a `<br>` inside a block counts as formatted);
  anything else is formatting Odoo wrote: the dialog shows it read-only with "This note has
  formatting from Odoo and is kept as it is", `edit_activity` refuses `note_text` for it with
  that message, and without `note_text` never touches `note`.
- Q-A6: **Cancel** on each activity (chatter row and popover), immediate, toast "Activity
  cancelled · Undo". `cancel_activity` returns the deleted row; Undo calls `restore_activity`.
- The binding rule: the dialog saves explicitly; closing with changes asks "Save / Discard /
  Keep editing".

Tables (names binding):
- `activity` (exists, `mail_activity`): add columns `res_model_id` (int), `res_name`, `note`
  (string, HTML), `feedback`, `date_done` (date), `automated` (bool), `technical_usage`, `phone`,
  `create_uid`, `write_uid`, `create_date`, `write_date`; `activity_type_id` gets
  `references: activity_type` with dotted `activity_type.label`, `activity_type.icon`. Hook
  `normalise`: stamp `create_uid`/`create_date` on insert, `write_uid`/`write_date` on every
  write, `res_model_id 2146` and `res_model 'project.task'`, `technical_usage 'none'` when empty,
  `active true` on insert. Rule exceptions for `schedule_activity`, `edit_activity`,
  `cancel_activity`, `mark_activity_done`, `create_todo_from_anywhere` (and `delete_todo` stays).
- `activity_type` (new, `mail_activity_type`, read-only, `deny` insert/update/delete): `id`,
  `name` (json, hidden), `label` (`nested_path: name.en_US`), `summary_label`
  (`nested_path: summary.en_US`), `sequence`, `active`, `delay_count`, `delay_unit`,
  `delay_from`, `icon`, `category`, `res_model`, `suggested_next_type_id`, `default_user_id`,
  `default_note`, `decoration_type`. Exposed as API entity `activity_types` (`load: instant`,
  filter `active`, sort `sequence`), the web filters to `res_model` NULL or 'project.task'.

Helpers (pure, `lib/odoo_mail.rhai`):
- `us_date(d)`: `MM/DD/YYYY` (the en_US format; other languages: Q not needed, every user is en_US).
- `activity_assigned(task_id, res_name, summary, assignee, author, deadline, at)`: the notice map
  above (`message_type 'user_notification'`, `subtype_id 2`, `is_internal true`, subject, body,
  `email_layout_xmlid`, `record_company_id`, `email_add_signature true`, `notify_message_id()`,
  author fields, `date seconds(at)`). `summary` is the activity's summary, else the type label;
  names and title escaped.

Helpers (pure, `lib/board.rhai`):
- `offered_types(types)`: active, `res_model` () or "project.task", by `sequence, id`.
- `default_type(types)`: the first of `offered_types` (To-Do, 4).
- `activity_defaults(type, previous_deadline, today)`: `#{ summary, date_deadline, user_id,
  note }`: summary = `type.summary_label`, else `type.label`; date = (`previous_deadline` when
  `delay_from == "previous_activity"` and given, else `today`) + `delay_count` days / weeks /
  months, or `today` when `delay_count` is 0; `user_id` = `type.default_user_id` (else ());
  `note` = `type.default_note` (else ()). The web dialog fills itself from the same rule (it
  reads `activity_types`); the action fills only what the caller left empty.

Actions (`kind: script`, `table: todo` row actions, `atomic: true`, each refusing a to-do I am
not on with "You are not on this to-do" and a project task with the existing check):

| action | args | writes / refuses |
|---|---|---|
| `schedule_activity` | `activity_type_id` (int, required), `summary`, `date_deadline` (date text YYYY-MM-DD), `user_id` (default me), `note_text` (plain text), `done` (bool, the dialog's Mark Done; see `mark-done.md`), `feedback` | refuses a type not offered on to-dos (another model, archived, or Meeting): "Pick an activity type for to-dos"; an assignee who isn't one of the to-do's assignees (`todo_user` rows): "<name> isn't on this to-do" (Q-A1). A missing date takes the type's default (`activity_defaults`). Inserts the `activity` (defaults from `activity_defaults` for what is empty; `res_name` = the to-do's name; `user_tz` = the assignee's `partner.tz`; `automated false`; `note` () when empty). Assignee ≠ me: a `follower` (+ `default_subtypes`) when they don't follow yet, then the notice `message` (`activity_assigned`), its `message_partner`, and an **inbox** `notification` (never `mail_mail`). Does not write the to-do row. Returns `#{ id }` |
| `edit_activity` | `activity_id`, then the same fields (only those sent change) | refuses an activity not on this to-do: "That activity is not on this to-do"; a done one (`active false`): "This activity is already done"; same checks as above. Writes the changed columns, `user_tz` with a new assignee. New assignee ≠ me and ≠ the old one: follower + notice + inbox notification as above. Returns `#{ id }` |
| `cancel_activity` | `activity_id` | same two refusals; deletes the row (and its `activity_attachment_rel` rows, none today). No message. Returns `#{ id, restore }`, `restore` = the deleted row's columns (for Undo) |
| `restore_activity` | `activity` (the `restore` map) | Undo of a cancel (Q-A6): refuses a row for another to-do ("That activity is not on this to-do") and an id that exists again ("That activity is already there"); re-inserts the row with its own id and columns (`create_uid`/`create_date` kept, `write_*` now), with no notice and no follower change (the cancel removed neither). Returns `#{ id }` |

API: the three as row actions of `todos`; read entity `todo_activities` over `activity`
(columns `res_id, activity_type_id, activity_type.label, activity_type.icon, summary, note,
date_deadline, user_id, user.partner.name, user_tz, create_uid, create_date, active`; filter
`res_id, active, user_id`; default sort `date_deadline`), active rows only by default.

Web:
- `ScheduleActivityDialog` (wireframe `mockups/schedule-activity-dialog.html`): the chips To-Do,
  Email, Call, Document from `activity_types`, Summary, Due date (date picker), Assigned to (the
  to-do's assignees only, Q-A1), Note (a plain multi-line box, Q-A5; read-only for a formatted
  Odoo note). No phone, no role. Footer **Save** (Alt+S / Ctrl+S), **Mark Done**, **Discard**;
  editing adds **Cancel activity**. Explicit save (binding): closing with changes asks "Save /
  Discard / Keep editing". Chip change resets summary and date as Odoo does.
- `ActivityList` in the chatter (wireframe `mockups/activity-list.html`): "Planned Activities"
  section with the rows above; ✓ Done opens `MarkDonePopover` (`mark-done.md`); ✎ Edit;
  ✕ Cancel (immediate, Undo toast).
- `ActivityPopover` on the card icon (wireframe `mockups/activity-popover.html`): sections
  Overdue / Today / Planned with counts, items with ✓ / ✎ / ✕ (no envelope), "Schedule an
  activity".
- The chatter's "Activity" button (built disabled in chunk 03) opens the dialog.

## How the rest is checked

- The rows: `tests/scenarios/activities.yaml`, scenario `activities` (steps 1-2 and 5) and
  what-ifs.
- That Odoo shows ours as its own: schedule from nodo-4 on to-do 205, open it in the Odoo tab:
  the Planned Activities entry, the tooltip, Marc's follower chip; Marc's Odoo inbox (second
  window signed in by the user as Marc, preference "In Odoo") lists the notice.
- Access: Marc can't schedule on Mitchell's to-do 195 (`tests/access/board_actions.yaml`, one
  case per new action).
- Display (labels, colours): side by side with Odoo's chatter and popover on the same to-do.

## Scenario

`tests/scenarios/activities.yaml`: `activities` steps "Mitchell schedules a Call for Marc",
"Mitchell hands his next step to Marc and moves it to Nov 30", "Mitchell cancels the next step
he gave Marc", "Mitchell clicks Undo on the "Activity cancelled" toast"; written what-ifs
`type-for-other-model`, `inactive-type`, `meeting-type`, `assignee-not-on-todo`,
`reassign-to-someone-not-on-todo`, `not-on-todo`, `schedule-for-myself`, `reassign-to-myself`,
`edit-done-activity`, `edit-other-todos-activity`, `date-only`, `cancel-done-activity`,
`restore-twice`, and, settled from Odoo's code: `no-due-date` (a type with no delay and no date
is due today: `mail_activity_schedule.py:_compute_date_deadline`), `note-on-two-lines` (activity
105's shape), `edit-keeps-odoo-note`, `restore-other-todo`. No branch is left unwritten.
