# Create side effects (quick add, with and without @assignee)

Studied 2026-11-28 on the Odoo demo (Mitchell Admin, uid 2, partner 3), by quick adding
to-dos 137, 138 and 139 and diffing every table before and after. The title keywords
themselves are in `quick-add-keywords.md`; this note is about the rows a create writes.

## What Vantage already does

- Writing several tables at once: a `kind: script` action with `atomic: true`; nothing to build.
- Audit columns (`create_uid`, `write_uid`, `create_date`, `write_date`): the existing
  `normalise` hooks on `todo` and `todo_user`; extend the same pattern to the new tables.
- Who may create: the `todo` invariant with its `quick_add` exception, and the datasource
  `user_id` rule; nothing new except the exceptions listed under "Our design".
- Escaping text that Odoo renders as HTML: no built-in escape function, so one small helper in
  `lib/` (below). `html::sanitize` is for rich text, not for plain titles.
- Ids: every Odoo table has a serial id (`flags: [id, auto]`); Postgres assigns it.

## What the user sees

/odoo/to-do, "+" in a column header (or "New" in the toolbar, which opens it in the first
column): a quick create card with "To-do Title" (placeholder "e.g. Send Invitations", required:
Add with an empty title only marks the field red) and "Deadline" (date and time picker, red when
in the past). Buttons Add, Edit (opens the form, chunk 02), discard. Add creates the card at the
top of that column and keeps the quick create open for the next one.

## What the original's code does

- `project_todo/views/project_task_views.xml:project_task_view_todo_quick_create_form`: fields
  `display_name` (required) and `date_deadline`. The kanban passes
  `default_personal_stage_type_id` = the column's stage.
- `project/models/project_task.py:default_get`: no project and no `default_user_ids` → adds the
  current user to `user_ids`. In quick create the form has no `user_ids` field, so the creator
  arrives through `_default_user_ids` inside the ORM create, *after* `create()` looked at
  `vals['user_ids']`. Result: **`date_assign` stays NULL** on a quick add (it is set only when
  `user_ids` is in the create values, i.e. from the full form).
- `project_task.py:create`: `name` from `display_name`; `additional_vals['personal_stage_type_id']`
  = the column; no `stage_id` → no `date_end`, no `date_last_stage_update` (both stay NULL);
  `mail_create_nosubscribe`, then `_populate_missing_personal_stages`, then
  `_task_message_auto_subscribe_notify` for assignees other than the creator, then subscribes the
  creator's partner if not yet a follower.
- `project_task.py:_populate_missing_personal_stages`: an assignee row without a stage gets the
  user's first active personal stage (`project_task_type` order `sequence, id`); a user with no
  active personal stage first gets the 7 defaults of `_get_default_personal_stage_create_vals`
  (Inbox 1, Today 2, This Week 3, This Month 4, Later 5, Done 6 fold, Cancelled 7 fold), named in
  the user's language.
- `project_task.py:_message_auto_subscribe_followers`: each assignee's partner becomes a
  follower with the default subtypes (in this database only subtype 1 "Discussions/Messages").
- `project_task.py:_creation_subtype` = `project.mt_task_new` (id 29 "Task Created"),
  `_creation_message` = "This new task is not part of any project."
- `project_task.py:_task_message_auto_subscribe_notify` → `message_notify` per new assignee
  (not the creator), template `project/data/mail_template_data.xml:project_message_user_assigned`.
- `mail/models/mail_thread.py:_message_compute_author`, `_notify_thread` (notification rows,
  `mail.mail` for email recipients), `odoo/tools/mail.py:generate_tracking_message_id`.

## What the database shows

### `project_task` (to-do 137, plain quick add in Today, 2026-11-28 08:17:32)

| column | value | prototype today |
|---|---|---|
| name | as typed after keyword parsing | same |
| sequence | 10 | same |
| priority | '0' (or from `!`) | same |
| state | '01_in_progress' | same |
| active | true | same |
| display_in_project | true | same |
| has_template_ancestor | false | same |
| is_template, recurring_task, allocated_hours | **NULL** (not false / 0) | NULL, ok |
| date_assign, date_last_stage_update, date_end | **NULL** | prototype sets date_assign and date_last_stage_update: wrong |
| date_deadline | from the Deadline field (UTC timestamp, whole seconds) | same |
| company_id, color, stage_id, project_id, parent_id, partner_id, description, html_field_history, task_properties, access_token, email_from, partner_phone, milestone_id, recurrence_id, displayed_image_id, sale_order_id, sale_line_id | NULL | NULL |
| working_hours_open, working_hours_close | 0.00 (numeric) | prototype leaves NULL |
| working_days_open, working_days_close | 0 | 0 |
| rating_last_value, remaining_hours, effective_hours, total_hours_spent, progress, overtime, subtask_effective_hours | 0 (written by installed rating/timesheet modules) | prototype leaves NULL |
| duration_tracking | `{"d": "2026-11-28 08:17:32", "s": 0}` (create time to the second, `s` = no project stage) | prototype leaves NULL |
| create_uid, write_uid | 2 | same |
| create_date = write_date | 2026-11-28 08:17:32.7427 (microseconds) | same |

Datetime fields (`date_*`, `duration_tracking.d`, `mail_message.date`) are whole seconds;
`create_date` / `write_date` keep microseconds.

### `project_task_user_rel`

One row per assignee: `task_id, user_id, stage_id`, **`create_uid` and `create_date` NULL**
(Odoo inserts the many2many pair, then writes the stage), `write_uid` = creator, `write_date` =
the create time. Creator's `stage_id` = the column clicked (Inbox when from "New"). A co-assignee's
`stage_id` = their first active personal stage by `sequence, id` (Marc: 12 Inbox).

### `project_task_type` (only when an assignee has no active personal stage)

Assigning Joel Willis (user 7, who had none) created ids 34-40, one per default stage:
`name {"en_US": "Inbox"}` (plus the user's language key when it isn't English), `sequence` 1-7,
`fold` **false** for 1-5 and true for 6-7 (explicit, not NULL), `user_id` 7, `active` true,
`rating_status 'stage'`, `rating_status_period 'monthly'`, `rotting_threshold_days 0`,
`auto_validation_state false`, `rating_active` NULL, `rating_request_deadline` = now + 30 days
(whole seconds), `mail_template_id`, `rating_template_id`, `sms_template_id` NULL,
`create_uid`/`write_uid` = creator (2). No `project_task_type_rel` rows.

### `mail_followers` + `mail_followers_mail_message_subtype_rel`

- 137 (no @user): one follower, partner 3 (the creator), one subtype row: 1.
- 138 (@Marc): partner 6 (Marc) id 557 first, then partner 3 (creator) id 558; each with
  subtype 1 only.
- `res_model 'project.task'`, `res_id`, `partner_id`, create/write uid = 2, dates = create time.
- OdooBot (partner 2) is **not** added; it follows the demo to-dos only because demo data was
  loaded as the superuser.

### `mail_message`: "Task Created" (every create)

| column | value |
|---|---|
| model, res_id | 'project.task', the to-do id |
| message_type | 'notification' |
| subtype_id | 29 (Task Created) |
| body | `<div><p>This new task is not part of any project.</p></div>` |
| author_id | creator's partner (3) |
| email_from, reply_to | `"Mitchell Admin" <admin@example.com>` (partner name and email) |
| record_company_id | creator's company (res_users.company_id = 1), although the to-do has none |
| message_id | `<283689423262423.1795853852.772241115570068-openerp-137-project.task@e17464b76795>`: `<15 random digits>.<unix time with 15 decimals>-openerp-<res_id>-project.task@<host>` |
| email_add_signature | true |
| is_internal, subject, parent_id, email_layout_xmlid | NULL |
| date | create time, whole seconds |
| create/write uid and date | creator, create time |

No `mail_notification` for it (no follower subscribes to subtype 29; the author is never notified).

### Assignment notice (each assignee other than the creator)

`mail_message`:

| column | value |
|---|---|
| message_type | 'user_notification' |
| subtype_id | 2 (Notes) |
| is_internal | true |
| subject | `You have been assigned to <title>` |
| body | `<div>\n    Dear <assignee name>,\n    <br><br>\n    <span style="margin-top:8px">You have been assigned to the Task <title>.</span>\n</div>` (name and title HTML-escaped) |
| email_layout_xmlid | 'mail.mail_notification_layout' |
| message_id | `<…-openerp-message-notify@<host>>` |
| author_id, email_from, reply_to, record_company_id, email_add_signature | as the creation message (author 3, company 1, signature true) |
| parent_id | NULL |

`mail_message_res_partner_rel`: (message, assignee's partner).

`mail_notification`: `author_id` creator's partner, `mail_message_id`, `res_partner_id` assignee's
partner, `notification_type` = the assignee's `res_users.notification_type` (all demo users:
'email'). For 'email' Odoo also writes a `mail_mail` (state 'outgoing', `auto_delete` true,
`is_notification` true, full HTML layout in `body_html`, `headers`
`{'X-Odoo-Objects': 'project.task-138', 'X-Odoo-Tags': 'Office,AnalystNewTag'}`) and
`mail_mail_res_partner_rel`, and the notification row gets `mail_email_address` = partner email,
`is_read` true, `read_date` now; here the send failed (no SMTP) so status is 'exception' with
`failure_type 'mail_smtp'`. For 'inbox' it would be status 'sent', `is_read` false.

**Odoo writes the notice twice** on an @user quick add: once while parsing (subject and body
with the raw title, "You have been assigned to Analyst: keywords #office #AnalystNewTag @Marc
!!"), before the "Task Created" message, and once after, with the clean title. Message order for
138: 5016 notice (raw), 5017 Task Created, 5018 notice (clean). With no @user there is no notice.

### Also written, not ours to copy

- `bus_bus`: `mail.record/insert` frames for Odoo's open browser tabs. Odoo's own live channel;
  we write none (an Odoo tab shows our rows after a reload).
- `mail_mail` and `mail_mail_res_partner_rel`: Odoo's email queue. We write none (Q1, answered).

## Anti-patterns

- **Duplicate assignment notice** (an Odoo bug: the keyword inverse assigns users before the name
  is cleaned, and create notifies again). We write one notice, with the clean title (Q2,
  answered 2026-11-28).
- **Emails sent as a side effect of a save.** Sending mail is left out of the copy; the notice
  goes to the history and Odoo's inbox only, never to Odoo's mail queue (Q1, answered
  2026-11-28).
- **`date_assign` depends on which screen created the to-do** (NULL from quick add, set from the
  form). A field nobody sees on the board; we write what Odoo writes (NULL from quick add) so both
  apps' rows look alike, and note it for the form (chunk 02).
- **A customer (portal user) can be assigned through @name** and gets personal columns created.
  Ours matches internal users only (Q3, answered): see `quick-add-keywords.md`.

## Our design

Tables (all on `datasource: odoo`, structure unchanged, names binding):

| key | Odoo table | columns we write |
|---|---|---|
| `todo` (exists) | project_task | add: `working_hours_open`, `working_hours_close` (float, Postgres numeric: declare `decimal` or write through a cast, implementer's check), `rating_last_value`, `remaining_hours`, `effective_hours`, `total_hours_spent`, `progress`, `overtime`, `subtask_effective_hours` (float), `duration_tracking` (json), `recurring_task` (bool), `allocated_hours` (float) |
| `todo_user` (exists) | project_task_user_rel | as now; hook stamps only `write_uid`/`write_date` on insert (create_* stay NULL like Odoo's) |
| `personal_stage` (exists) | project_task_type | add `rating_status`, `rating_status_period`, `rotting_threshold_days`, `auto_validation_state`, `rating_request_deadline`, audit columns |
| `person` (exists) | res_users | add `company_id`, `notification_type`, `partner.email` (read only) |
| `follower` (new) | mail_followers | id auto, `res_model`, `res_id`, `partner_id`, audit columns |
| `follower_subtype` (new) | mail_followers_mail_message_subtype_rel | link table, id from the pair (as `todo_tag`): `mail_followers_id`, `mail_message_subtype_id` |
| `message` (new) | mail_message | id auto, `model`, `res_id`, `message_type`, `subtype_id`, `author_id`, `email_from`, `reply_to`, `subject`, `body`, `is_internal`, `email_layout_xmlid`, `email_add_signature`, `record_company_id`, `message_id`, `parent_id`, `date`, audit columns |
| `message_partner` (new) | mail_message_res_partner_rel | link table, id from the pair: `mail_message_id`, `res_partner_id` |
| `notification` (new) | mail_notification | id auto, `author_id`, `mail_message_id`, `res_partner_id`, `mail_email_address`, `notification_type`, `notification_status`, `failure_type`, `is_read`, `read_date` |

Each new table gets a `normalise` hook for the audit columns, `deny: { actions: [delete,
delete_all] }`, and a row rule: rows on to-dos I can see (`model`/`res_model` =
'project.task' and `res_id` in my to-dos), writes only from the board actions. None is exposed
in `api/todo.yaml` in this round (the chatter is chunk 03); each gets a plain desktop admin page.

Shared helpers in `lib/odoo_mail.rhai` (imported by every board action):

- `escape(text)`: `&` `<` `>` `"` `'` to entities.
- `message_id(res_id)`: `<${random 15 digits}.${unix seconds with 15 decimals}-openerp-${res_id}-project.task@nodo>`;
  `notify_message_id()`: the same with `message-notify` in place of `<res_id>-project.task`.
- `email_from(partner)`: `"<name>" <<email>>` (just the name when there is no email).
- `post_created(task_id, me)`: the "Task Created" row above.
- `follow(task_id, partner_id)`: a `follower` row plus its `follower_subtype` (1), skipped when
  the partner already follows the to-do (Odoo's UNIQUE(res_model, res_id, partner_id)).
- `notify_assigned(task_id, title, user, me)`: once per co-assignee, with the clean title: the
  notice `message`, its `message_partner` row and one `notification` row with
  `notification_type 'inbox'`, `notification_status 'sent'`, `is_read false`, `read_date` NULL,
  `mail_email_address` NULL, `failure_type` NULL, whatever the person's email setting (Q1:
  history and Odoo's inbox only). No `mail_mail` row, ever.
- `ensure_stages(user_id, me)`: returns the user's first active stage id, creating the 7 defaults
  first when they have none.

`quick_add` (existing action, extended; `atomic: true`: the to-do, its assignee rows, stages,
followers and messages must land together, or Odoo shows a to-do without its chatter or a
co-assignee without a column). Params: `name` (required), `stage_id`, `date_deadline` (optional).
Steps, in Odoo's order:

1. Refuse an empty title after trimming: `fail("Give the to-do a title")` (Odoo's field is
   required; the prototype's "Untitled to-do" is for the form, chunk 02).
2. Check the column is mine (as now).
3. Parse keywords (`quick-add-keywords.md`) → name, priority, tag ids to link, names to create,
   user ids to add.
4. Insert `todo` with exactly these values (the prototype's `date_assign: now` and
   `date_last_stage_update: now` must go; Odoo leaves both NULL on a quick add):
   - set: `name`, `priority` ('0' or parsed), `state '01_in_progress'`, `active true`,
     `sequence 10`, `display_in_project true`, `has_template_ancestor false`,
     `working_hours_open 0`, `working_hours_close 0`, `working_days_open 0`,
     `working_days_close 0`, `rating_last_value 0`, `remaining_hours 0`, `effective_hours 0`,
     `total_hours_spent 0`, `progress 0`, `overtime 0`, `subtask_effective_hours 0`,
     `duration_tracking #{ d: "<now, YYYY-MM-DD HH:MM:SS UTC>", s: 0 }`, `date_deadline` when
     given (whole seconds), `create_uid`/`write_uid` me, `create_date`/`write_date` now;
   - left NULL (not written): `date_assign`, `date_last_stage_update`, `date_end`,
     `is_template`, `recurring_task`, `allocated_hours`, `company_id`, `color`, `stage_id`,
     `project_id`, `parent_id`, `partner_id`, `description` and every other column.
5. `todo_user` for me (stage = the column), then for each parsed user (stage =
   `ensure_stages(user)`).
6. Tags: create missing `tag` rows (`name #{ en_US: … }`, `color random_int(1, 11)`), then
   `todo_tag` links.
7. Followers: each co-assignee's partner, then mine.
8. Messages: "Task Created", then one notice per co-assignee (clean title, inbox notification,
   no email).
9. Return `#{ id }`.

## Backfilling the prototype's to-dos 135 and 136

The prototype created 135 "Prototype quick add test" and 136 "Call the plumber (nodo quick
add)" (both Marc Demo's) without followers or a "Task Created" message, and with
`date_assign` / `date_last_stage_update` set. In Odoo they open but show an empty chatter and
no followers. Yes, reuse the helpers: they take the task id and the author as arguments and read
nothing from the quick add, so a one-off `kind: script` action `backfill_created` (desktop
only, not in the API, `atomic: true`) can call `follow(task_id, partner_of(create_uid))` and
`post_created(task_id, create_uid)` with `date` = the to-do's `create_date` to the second, for
each to-do id it is given that has no message yet (skip one that already has a "Task Created"
message, so a second run writes nothing). Leave `date_assign` and `date_last_stage_update` as
they are: those values are harmless, and clearing them would invent a history. Run it once on
135 and 136 after the board actions pass their scenarios; check both in a second Odoo window
signed in as Marc. No scenario: a one-off data fix, checked on the live rows.

Access exceptions this needs (datasource rule and `todo_user` rule): `quick_add` inserts
`todo_user` rows and `personal_stage` rows for other users; widen the existing `quick_add`
exception to cover them, with the body doing the checks.

## How the rest is checked

- Reads and display (the new card shows up in the right column): on the live board.
- That Odoo opens our rows: after `test_run` passes, quick add a to-do from nodo-4 as admin and
  open it in the Odoo tab: card in the same column, chatter shows "Task Created" and, with
  @user, one "You have been assigned" notice; followers list as in Odoo.
- Access (no one but assignees reads the follower and message rows): `access_test_run`.

## Scenario

`tests/scenarios/board.yaml`, scenario `quick-add`, steps "Mitchell quick adds a plain to-do in
Today" and "Mitchell quick adds a to-do for Marc"; what-ifs `empty-title`, `not-my-column`,
`assignee-without-columns`, `assignment-email` (Q1), `odoo-duplicate-notice` (Q2).
