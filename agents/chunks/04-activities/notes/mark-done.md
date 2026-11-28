# Mark an activity done (feedback, Done & Schedule Next, Mark Done in the dialog)

Studied 2026-11-28 16:40-16:42 as Mitchell Admin on to-do 205: activity 98 (Call, overdue,
mine, with a note) done with two-line feedback through **Done & Schedule Next** (message 5216,
next activity 99), 99 done plainly (5217), 100 created and done at once from the dialog (5218),
101 created for Marc and done at once by me (5219). Screenshots `shots/17`, `18`, `19`.

## What Vantage already does

- The message, the archived activity and any notifications in one transaction: `atomic: true`.
- The parent of the posted message: `lib/board.rhai:post_parent` (exists; Odoo's rule).
- Notifying followers by subtype: the recipient rule `post_message` already uses (followers
  subscribed to the subtype, internal subtypes to internal users only, minus the author), inbox
  only.
- The chatter's "Activities" filter (chunk 03) already selects subtype 3: done messages show
  under it with nothing new.

## What the user sees

- **✓ Done** on an activity (chatter row, or ✓ in the card popover) opens a small popover
  "Mark Done" with a "Write Feedback" box (multi-line) and **Done & Schedule Next**, **Done**,
  **Discard**.
- **Done**: the activity leaves Planned Activities; a message appears at the top of the chatter,
  authored by me: the type icon and the summary on the first line, the note in italics, then the
  feedback lines. When the activity was someone else's: "(originally assigned to Marc Demo)"
  after the summary.
- **Done & Schedule Next**: the same, then **Schedule Activity** opens with the type's suggested
  next type (none set here, so the default To-Do), the summary of that type and a due date counted
  from the done activity's deadline (Nov 27 + 5 days = Dec 2), assigned to me. Discarding it
  leaves the first one done.
- **Mark Done** in the schedule dialog creates the activity and marks it done at once (a quick
  "log what I just did").

## What the original's code does

- `mail_activity.py:action_feedback(feedback, attachment_ids)` → `_action_done`:
  - for each activity whose to-do exists: `message_post_with_source('mail.message_activity_done',
    author_id = me, render_values = {activity, feedback, display_assignee: activity.user_id != me},
    mail_activity_type_id = the type, subtype_xmlid 'mail.mt_activities')`: a `notification`
    message with subtype 3 "Activities" (internal), `subject` none;
  - attachments on the activity move to the message (none in To-do today);
  - then `action_archive()`: `active = false`; `_compute_date_done` sets `date_done` =
    `fields.Datetime.now()` (UTC) into a date; `feedback` stored as typed.
- `action_feedback_schedule_next`: the same, then the dialog with context
  `activity_previous_deadline` = the done activity's deadline and `default_activity_type_id` =
  `suggested_next_type_id` when set; `mail_activity_type.py:_get_date_deadline` counts from the
  previous deadline when `delay_from = 'previous_activity'`, else from today.
- `mail_activity_schedule.py:action_schedule_activities_done` = create, then `action_done`.
  Observed: no "assigned to you" notice when the activity is created for someone else and done
  at once (101 for Marc wrote only the done message 5219).
- Template `mail/data/mail_templates_chatter.xml:message_activity_done`: icon span with
  `data-icon` = the type's icon; the summary span only when there is a summary; "(originally
  assigned to <name>)" when the assignee isn't me; the note block only when the note isn't empty
  HTML; the feedback block only when there is feedback, its lines escaped and joined by `<br>`.

## What the database shows

98 after **Done & Schedule Next** (16:41:04): `active false`, `date_done 2026-11-28`, `feedback`
`Called <him> & agreed⏎second line` (raw text), `write_uid 2`, `write_date` now; every other
column unchanged. 99 (new): type 4, summary "Analyst4: next step" (typed over "To-Do"), deadline
2026-12-02, me, note NULL.

Message 5216: `model 'project.task'`, `res_id 205`, `message_type 'notification'`,
`subtype_id 3`, `mail_activity_type_id 2`, `author_id 3`, `email_from`/`reply_to` mine,
`is_internal` NULL, `subject` NULL, `parent_id 5214` (the "Task Created" message: the notice
5215 is a `user_notification`, skipped), `record_company_id 1`, `email_add_signature true`,
`email_layout_xmlid` NULL, `message_id <…-openerp-205-project.task@…>`, `date` 16:41:04. Body
exactly (`·` space, `\n` newline):

```
<div>\n····<p·class="o_mail_activity_title·mb-1">\n········<span·class="oi·oi-fw·oi-filled"·data-icon="phone"></span>\n········<span>Analyst4:·call·the·plumber</span>\n····</p>\n····<div·class="o_mail_activity_note·pb-2">\n········<div·class="fst-italic"><div·data-oe-version="2.0">Ask·about·&lt;the&gt;·leak·&amp;·price</div></div>\n····</div>\n····<div>\n············Called·&lt;him&gt;·&amp;·agreed\n············<br>\n············second·line\n····</div>\n</div>
```

5217 (99, no note, no feedback): `<div>\n····<p·class="o_mail_activity_title·mb-1">\n········<span·class="oi·oi-fw·oi-filled"·data-icon="check"></span>\n········<span>Analyst4:·next·step</span>\n····</p>\n</div>`,
`mail_activity_type_id 4`, `parent_id 5216`.

5219 (101, Marc's, done by me): `…<span>Analyst4:·Marc's·to-do·done·by·me</span>\n·········(originally·assigned·to·<span>Marc·Demo</span>)\n····</p>\n</div>`
(nine spaces before the bracket), `parent_id 5218`; activity 101 `user_id 5`, `user_tz
'Europe/Brussels'`, `active false`, `date_done 2026-11-28`.

No `mail_notification` for any done message: nobody follows "Activities" (default followers
have Messages only). `project_task` 205 untouched (`write_date` 16:37:18).

## Anti-patterns

- **Two buttons that look alike in one popover** ("Done & Schedule Next" and "Done", both
  primary): ours keeps both, with Done as the primary and "Done & schedule next" secondary.
- **"Done & Schedule Next" commits before the next dialog**, so Discard leaves a half-finished
  step. Same in ours (the first activity really is done); the dialog's title says "Schedule the
  next activity" so it's clear.
- Not anti-patterns, kept: feedback box, message shape, the "(originally assigned to …)" line.

## Our design

Helpers (pure, `lib/odoo_mail.rhai`, names binding):
- `activity_done_body(icon, summary, note, feedback, originally)`: the body above. `icon` the
  type's icon (attribute left out when ()); the summary line only when `summary` isn't empty
  (escaped); `originally` = the assignee's name when not me, else () → `\n         (originally
  assigned to <span>NAME</span>)`; the note block only when `note` has text (`note` inserted as
  stored HTML, it is already sanitised); the feedback block only when `feedback` has text: each
  line escaped, lines joined by `\n            <br>\n            `, the block
  `\n    <div>\n            ` + lines + `\n    </div>`.
- `activity_done(task_id, activity, icon, feedback, originally, author, parent_id, at)`: the
  `message` map: `model 'project.task'`, `res_id`, `message_type 'notification'`,
  `subtype_id 3`, `mail_activity_type_id`, `body` (above), author fields, `record_company_id`,
  `email_add_signature true`, `message_id(res_id)`, `parent_id`, `date seconds(at)`;
  `is_internal` and `subject` left NULL.

Action `mark_activity_done` (`kind: script`, `table: todo`, `atomic: true`):

| args | writes / refuses |
|---|---|
| `activity_id` (required), `feedback` (text), `schedule_next` (bool) | refuses an activity not on this to-do ("That activity is not on this to-do") and a done one ("This activity is already done"); any assignee of the to-do may mark any of its activities done (Odoo: anyone who can write the to-do). Posts `activity_done(...)` with `parent_id` from `post_parent` over the to-do's messages; notifies, inbox only, followers subscribed to subtype 3 who are internal users, minus me (none by default). Archives the activity: `active false`, `date_done` = today (UTC date), `feedback` (() when empty), `write_*`. Returns `#{ message_id }`, plus `next: #{ activity_type_id, summary, date_deadline, user_id: me }` when `schedule_next` (type = the suggested next type, else `default_type`; values from `activity_defaults(type, <done deadline>, today in my time zone)`); the web opens `ScheduleActivityDialog` prefilled with it |

`schedule_activity` with `done: true` (the dialog's Mark Done): inserts the activity as in
`schedule-edit-cancel.md` **without** the assignment notice (as observed; the follower is still
added), then does what `mark_activity_done` does in the same transaction (`feedback` arg).

`schedule_activity` takes `note_text` (Q-A5), stored with `note_html`; for one line that is
exactly the note Odoo wrote on 98, so the done message matches 5216 byte for byte.

Web (wireframe `mockups/activity-list.html`, popover state): `MarkDonePopover` (feedback textarea, **Done** primary, **Done & schedule next**,
**Discard**; Ctrl/Cmd+Enter = Done), used by `ActivityList` and `ActivityPopover`. The chatter's
`MessageItem` draws the `<span class="oi … " data-icon="X">` as the matching icon (check, mail,
phone, calendar_today, upload, warning; else a dot), so Odoo's and our done messages look alike.

## How the rest is checked

- The rows: `tests/scenarios/activities.yaml`, `activities` steps 3-4 and scenario
  `done-at-once`; what-ifs named there.
- In Odoo: mark one done from nodo-4 on to-do 205, then open it in the Odoo tab: the message with
  the phone icon, the italic note, the feedback lines; the activity gone from Planned Activities.

## Scenario

`tests/scenarios/activities.yaml`: `activities` steps "Mitchell marks Marc's To-Do done with
feedback" (the "originally assigned to" line) and "Mitchell marks his To-Do done and asks for the
next one"; scenario `done-at-once` (the dialog's Mark Done, body = Odoo's 5216 byte for byte)
with what-if `done-at-once-for-marc`; what-ifs `done-twice`, and, settled from Odoo's code:
- `activities-follower-notified`: a follower subscribed to Activities (internal user) gets an
  inbox notification (`mail_thread.py:_notify_get_recipients`, reached by
  `message_post_with_source`);
- `one-feedback-line`: `\n    <div>\n            Called him\n    </div>` (template
  `message_activity_done`: `<br>` only between lines; spacing taken from the two-line 5216);
- `suggested-next-type`: the next type comes from `suggested_next_type_id`
  (`mail_activity.py:action_feedback_schedule_next`). **A type with delay 0 is due today, not on
  the done activity's deadline**: `mail_activity_schedule.py:_compute_date_deadline` calls
  `_get_date_deadline` only when `delay_count` is set, else keeps today;
- `delay-from-today`: `delay_from = 'current_date'` counts from today (Dec 3 = Nov 28 + 5);
  only `'previous_activity'` counts from the done activity's deadline
  (`mail_activity_type.py:_get_date_deadline`).

Multi-line notes in the done message (checked on 105 → message 5222): the note block holds the
stored note unchanged: `<div class="fst-italic"><div data-oe-version="2.0">Line one &amp;
&lt;a&gt;</div><div>Line two<br>Line two b</div><div>Line three</div></div>`, the rest as
above.
