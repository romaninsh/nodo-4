# Events instead of emails in the save (the outbox)

The user (Q-P2, 2026-12-02): "in vantage emails should be built around activity -> processing
events. email must not be in a critical path, and should be event driven. So for now we emit
events - later we email those events dressed into a template." P01 writes the events; P03
builds the processor that turns them into Odoo's rows and sends them.

## What Vantage already does

- `vantage-faq` "Follow-up work after a save": the work after a save runs in a **worker
  action** started by a scheduler (`vantage-server run <worker> --as …`), reading the entries
  it hasn't handled, calling a handler per entry inside `try … catch`, ticking each one off;
  `limit` keeps runs short; one worker of each kind at a time. That is P03's processor; P01
  only writes the entries.
- `atomic: true`: an event written in the same action as the move commits or rolls back with it.
- `log_events:` (the action log in `data/sessions.db`) records every action run, but it lives
  in the container's SQLite file (lost on a restart in production) and can't share the move's
  transaction, so it is not the outbox (Q-B1).
- `postgres: listen:`: a processor page or a "pending emails" badge can update live.

## What Odoo does instead

Odoo renders and queues the mail inside the write (`message_post_with_source`, `mail_mail`
rows, `force_send=True` for ratings): the move waits for the mail server, and with no SMTP
(here) every such move leaves a failed `mail_mail` and a red envelope (mail_mail 303-306 from
the study). The rows it writes are the spec for P03's processor:

| event kind | Odoo writes (study rows) | when |
|---|---|---|
| `stage_template` | message `auto_comment`, subtype Note (2), subject "Reception of <task>", body rendered from template 28 for the customer, `parent_id` = the tracking message, partner_ids {customer}; customer follows (Messages); `mail_notification` email to the customer; `mail_mail` | task enters a stage with `mail_template_id` (New) and isn't a template; also on create in such a stage (quick add in New: 5333) |
| `rating_request` | `rating_rating` (res_model project.task, res_id, partner = customer, rated_partner = the single assignee's partner or none, parent project, token, rating 0), message `notification` subtype Note with the survey body, `rating_last_value` 0, `mail_notification`, `mail_mail` | task enters a stage with `rating_active` and `rating_status = 'stage'`, has a customer who isn't the mover |
| `notify_email` | `mail_notification` (type email) for a partner on a message already written, and the email | a follower or assignee who reads notifications by email (assignment notice 5343 to Marc; Stage Changed / Task Created followers) (Q-B2) |

## As built (2026-12-02, after Q-B1/Q-B2)

- The table is `outbox` in nodo's own SQLite file (data/sessions.db, tests/schema.sql), key
  `outbox` (table/outbox.yaml), not Odoo's Postgres (Q-B1: losses accepted). Written in the same
  atomic action as the Odoo rows; SQLite commits after Postgres.
- Kinds: `stage_template`, `rating_request`, and one channel-neutral `notify` per notice message
  (`partner_ids` all recipients, `payload.channels` inbox/email per partner), written by the one
  notice writer lib/mail/notify.rhai for To-do and Project alike (Q-B2). The `notify_email`
  kind below became `notify`.
- Project notices write Odoo's notification by the recipient's preference (email ones left
  `ready`, never mail_mail); To-do's stay inbox (chunk 01's Q1) until the user revisits it.
- Convert to Task emits `notify` for its notice and Reception instead of calling send_email;
  Send again emits a `notify` with `payload.again`.
- Desktop page "Pending events" (page/events.yaml). No API entity.

## Our design (the analyst's, before Q-B1)

### Table (Q-B1 decides where; recommended: Odoo's Postgres, own table)

`nodo_outbox` (new table, no Odoo model; Odoo ignores it), Vantage key **`outbox`**
(`table/outbox.yaml`, datasource `odoo`):

| column | type | meaning |
|---|---|---|
| `id` | bigserial | |
| `kind` | text | `stage_template`, `rating_request`, `notify_email` (P01); later kinds per area (`converted`, `assigned`, …) |
| `model` | text | Odoo model, `project.task` |
| `res_id` | int | the record |
| `template_id` | int, null | `mail_template.id` to render (28, 29) |
| `message_id` | int, null | the `mail_message` the event is about (the tracking message for a stage move; the notice for `notify_email`) |
| `partner_ids` | int[] / jsonb | recipients known at emit time (`notify_email`); the template kinds resolve theirs from the payload |
| `payload` | jsonb | a snapshot of what rendering needs, as it was at the moment: `task_name`, `partner_id`, `partner_name`, `stage_id`, `old_stage_id`, `author_uid`, `author_partner_id`, `author_name`, `signature`, `lang`, `company_id`, `tracking_message_id`, `rated_partner_id` |
| `action` | text | the action that emitted it (`move_task`, `quick_add_task`, `save_task`) |
| `dedupe_key` | text unique | `<kind>:<model>:<res_id>:<message_id or template>`: the processor and a retried action never double-send |
| `state` | text | `pending` → `done` / `failed` / `skipped` (P03) |
| `attempts` | int | 0 |
| `error` | text, null | the last failure, in words |
| `created_at`, `created_uid` | timestamp, int | |
| `processed_at` | timestamp, null | |

- Written only by actions (rule `throw` with the actions as exceptions, as other tables); read
  by project managers on a desktop page `page/outbox.yaml` ("Pending emails": kind, record link,
  template, state, error, age) with a row action "Skip" for P03.
- `postgres: listen: [nodo_outbox]`; one NOTIFY trigger (tests/notify.sql).
- `lib/outbox.rhai` (new): `emit(outbox, kind, model, res_id, fields, action, at)` builds the row
  and its `dedupe_key`; every action uses it (no copies, review #4).

### Order of rows versus Odoo

Odoo's rating message comes before the tracking message and the template message after it.
The processor (P03) writes its messages when it runs, so their ids and dates come after the
tracking message in both cases, and the template message's `parent_id` is the tracking message
(the payload keeps its id). The chatter order of a rating request differs by one position from
Odoo's; noted for P03, not a P01 question.

### Until P03

Events stay `pending`. Odoo users see the move and its tracking line, without the Reception or
rating email (and no failed `mail_mail` either). The board's toast says what is queued
(Q-B6). Convert to Task keeps its direct `send_email` until P03 moves it onto this path
(README Decisions).

## How it is checked

Scenario asserts on `outbox` rows in every move and quick add scenario
(`move-into-done-asks-rating`, `move-into-new-sends-template`, `no-rating-without-customer`,
`move-tells-stage-followers`, `quick-add-in-new`, `quick-add-with-assignee`). Access: a
project user can't read `outbox` over the API (no entity), a manager reads it on the desktop
page.
