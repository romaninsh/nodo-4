# The event processor (nodo's sender)

> **As built (2026-12-02), binding over this note** (questions.md "Answered"): no worker, loop,
> start script, Cloud Run job or backoff. The action is `send_pending_emails`, a desktop toolbar
> button on Pending events (plus Send again / Try again / Skip per event); a passing failure is
> tried again on the next press, the 6th gives up; no `next_attempt_at`; the sender is a
> `lib/mail/sender.rhai` constant; `send_email` is retired into it.

P01 writes one `outbox` row (nodo's SQLite, `data/sessions.db`) for every notice and every
customer email Odoo would send, and nothing is sent inside a save (README Decisions,
"Notifications", "Emails are event-driven"). P03 builds the processor: it takes the pending
events, writes the Odoo rows Odoo writes when it sends (for the template and rating kinds),
hands each email to the provider and records the outcome, with retries, giving up, and an audit
trail. Templates: `templates.md`. Ratings: `ratings.md`.

## What Vantage already does

- **Worker on a schedule** (`vantage-faq/references/follow-up-work.md`): a `kind: script` action
  that reads the entries not handled yet, handles each inside `try … catch`, ticks it off,
  `limit` keeps a run short, one run of a worker at a time. Started by
  `vantage-server run <action> --as <field>=<value> --param limit=…`; exit 0/1/2, one JSON line
  on stdout. Nothing to build but the action.
- **Cron / Cloud Run job** (`vantage-deploy`, "Run a worker on a schedule"): the same image runs
  `run process_events`. BUT a job is a separate container and cannot see the service's own
  SQLite file, where the events are. Where the processor runs on Cloud Run is Q-E1.
- **`atomic { }` blocks** in a script body: the Odoo rows of one event (message, partner rel,
  follower, notification, rating, the event's own state) land together; Postgres commits, then
  SQLite. `actions.x()` can't be called inside a block, so `actions.deliver_email` is called
  after the block.
- **The provider**: `datasource/mailer.yaml` (api-client, bearer) + insert-only
  `table/email_out.yaml` (Mailtrap sandbox body, PR #18) + `action/deliver_email.yaml` (one
  insert, throws with the provider's words; stubbed in scenarios). Unchanged.
- **Retries inside one send**: the api-client retries a `429` on its own; with
  `idempotent: false` it does not retry `5xx` or transport errors, and an unreachable provider
  gives up after 180 s (FEEDBACK.md). The processor's own retries (below) are across runs.
- **Audit**: `application.yaml` `log_events:` into `action_log` (SQLite); `log_event()` from the
  worker's own body (not from a nested action: FEEDBACK.md). Add `process_events` to its
  script's list.
- **Live updates**: Odoo's `mail_message`, `mail_notification`, `rating_rating` changes reach
  open chatters through the NOTIFY triggers (`tests/notify.sql`; add `rating_rating`), so the
  envelope turns green without a reload.
- **Admin page**: the binder page `page/events.yaml` over `outbox` exists; add a toolbar action
  and two row actions.

## What Odoo does instead (and why we don't)

Odoo renders the template and creates `mail_mail` inside the write
(`mail_thread._track_post_template`, `rating_send_request(force_send=True)`,
`project_task.py:1437`); its mail queue cron (`mail_mail.process_email_queue`) or `force_send`
sends over SMTP, and `_postprocess_sent_message` marks each `mail_notification` `sent` (or
`exception` with `failure_type`) and deletes the `mail_mail` (auto_delete). With no SMTP here
every send leaves `mail_mail` in `exception` and a red envelope (mail_mail 303-306, study P01).

Anti-patterns left behind: email in the critical path of a save (a slow SMTP slows the move;
Odoo's force_send for ratings), one mail row per recipient stored with the full rendered layout,
and the queue retrying forever by cron with no backoff. We: the save writes an event only; the
processor sends; no `mail_mail` rows ever (Q-V6); bounded retries with backoff.

## Our design

### One worker action: `process_events`

`action/process_events.yaml`, `kind: script`, params `limit: int` (default 20). Not in any
API's `actions:`. Body, per event (oldest first):

```
pending events = outbox where state in (pending, retry) and (next_attempt_at is null or <= now)
                 order by id limit args.limit
for each event:
  1. re-read it; if its state is no longer pending/retry, skip it (another run took it)
  2. render + write Odoo's rows (template and rating kinds only), in one atomic block that also
     stores the written message id on the event (see Idempotency)
  3. outside the block: deliver each email recipient (actions.deliver_email), patch the
     notification, log_event the attempt
  4. set the event's state, attempts, error, next_attempt_at, processed_at
returns #{ done, retry, failed, skipped, held, sent, errors: [#{ event_id, reason }] }
```

The pure parts live in `lib/`, not in the action (reuse rule, review #12/#13):
- `lib/mail/deliver.rhai` (new): `send(handles, msg, notification, to, from, title, company)`
  → `#{ ok, kind, reason, permanent }`, the body of today's `send_email` loop (notification
  `sent` + failure cleared + Odoo's `mail_mail` removed; or `exception` with `failure_type`),
  minus the author check. `send_email` becomes a thin caller of it (or is retired: nothing in
  the app calls it since P01; the architect decides).
- `lib/mail/templates.rhai` (new, `templates.md`): rendering, moved out of `lib/convert.rhai`.
- `lib/mail/rating.rhai` (new, `ratings.md`): the rating row and request message.
- `lib/outbox.rhai`: the three event builders `notify_event`, `template_event`,
  `rating_event` with ONE payload shape (below) and `next_attempt(attempts, at)`.

### Per kind

| kind | rows written by the processor (Postgres) | emails | event ends |
|---|---|---|---|
| `notify` | none: the notice and its notification rows were written by the action | each partner whose `payload.channels` is `email` and whose `email` notification on `message_id` is `ready` or `exception` | `done` when every one was sent; `inbox`-only events are `done` with nothing sent ("push later") |
| `stage_template` | the template message (as Reception 5297/5333/5339), the customer's `mail_message_res_partner_rel`, the customer as follower (subtype Messages) when not following, the task's `access_token` when empty, an `email` notification `ready` for the customer (`templates.md`) | the customer | `done`; without a customer: the message only (as 5305 "Dear customer,"), no email, `done` |
| `rating_request` | the `rating_rating` row (or the customer's open one), the request message (as 5335), partner rel, follower, notification `ready` (`ratings.md`) | the customer, unless Q-E2 holds it | `done`, or `held` per Q-E2 |

`payload.channels` and the notification rows come from the save (the recipient's preference at
that moment, as Odoo decides it when it writes the notification); the processor doesn't look the
preference up again.

### The payload (one shape, review #12)

Every event: `model`, `res_id`, `kind`, `template_id`, `message_id`, `partner_ids`, and a
`payload` map:

| key | for | meaning |
|---|---|---|
| `author_uid`, `author_partner_id`, `author_name`, `signature`, `lang` | all | the person whose save it was: the author of the rows the processor writes, and `user.*` in templates |
| `company_id` | all | the record's company (`record_company_id`); null → the author's company |
| `record_name` | all | the record's name at the save (the email heading) |
| `channels` | notify | `#{ "<partner id>": "inbox" \| "email" }` |
| `again` | notify | Send again |
| `partner_id`, `partner_name` | template, rating | the customer at the save (rating: task's customer, else the project's) |
| `stage_id`, `old_stage_id`, `tracking_message_id` | template, rating | the stage entered and the tracking message the new message is threaded under |
| `rated_partner_id` | rating | the single assignee's partner at the save, else null (NEW: `st::stage_events` doesn't capture it yet) |

### Retries, backoff, giving up

A failure is **permanent** or **passing**:

| outcome | kind | notification | event |
|---|---|---|---|
| recipient has no email address | permanent | `exception`, `failure_type mail_email_missing`, "<name> has no email address" (as `send_email`) | `failed` if no recipient went, else `done` |
| address isn't an email (`a@b` check) | permanent | `exception`, `mail_email_invalid`, "<address> isn't a valid email address" | as above |
| provider answers `4xx` (not 408/429) | permanent | `exception`, `unknown`, the provider's words | as above |
| provider `5xx`, `408`, `429` after its own retries, unreachable ("gave up after 180s") | passing | stays `ready` (grey envelope "Email being sent") | `retry`, `attempts + 1`, `next_attempt_at` = now + backoff, `error` = the words |
| passing, 6th attempt | gives up | `exception`, `unknown`, the last words (red envelope, Send again) | `failed` |

Backoff after attempt n: 1 min, 5 min, 30 min, 2 h, 6 h; the 6th failure gives up (about 9 h
after the save). A run retries only the recipients still `ready`; the ones already `sent` are
never sent twice. A send that timed out may have gone (`idempotent: false`): a retry may
deliver it twice; accepted (Mailtrap sandbox; a provider with an idempotency key can switch
`idempotent: true` later).

**Bounces** reported later by the provider (webhooks) are **postponed**: the Mailtrap sandbox
sends none, and the webhook endpoint (`api/` REST with a key, setting `failure_type
mail_bounce` and `res_partner.message_bounce` as Odoo's gateway does) belongs with the choice of
a production provider. Synchronous refusals are handled above.

### Idempotency

- **One event, one handling**: `dedupe_key` is UNIQUE (P01), so a retried action never writes a
  second event. The run re-reads each event before handling it and skips it when it is no
  longer `pending`/`retry`. One run at a time (Q-E1's loop or `flock`), so two runs never race.
- **Rows written once**: the template and rating messages get a Message-Id built from the event
  (`<{event id}.{event epoch}.000000-openerp-{res_id}-project.task@nodo>`, Odoo's format,
  `lib/mail/templates.rhai event_message_id`). Before writing, the processor looks the message up
  by that Message-Id; when it is there (an earlier run wrote the rows and then stopped, or
  SQLite's commit failed after Postgres's), it only stores its id on the event and goes on to
  deliver. The rating row is the customer's open one (Odoo's rule), so it is never doubled.
- **Emails sent once**: only notifications in `ready`/`exception` are sent; a sent one is
  `sent`. Send again makes a new event on purpose (its key carries the moment).
- **Stale or orphaned**: the record is gone (deleted task) → `skipped`, "The task is gone"; the
  message of a `notify` event is gone → `skipped`, "The message is gone". Events are never
  deleted by the processor.

### State and columns of `outbox`

States: `pending` → `done` | `retry` → … | `failed` | `skipped` | `held` (Q-E2). New columns
in `tests/schema.sql` and `table/outbox.yaml`: `next_attempt_at TEXT`, `sent_count INTEGER
DEFAULT 0`. The SQLite `CHECK (state IN …)` can't be altered: the local file's table is rebuilt
(copy rows into a new table) by a one-off script; the image builds it fresh.
`message_id` (exists) holds the written message for template and rating events.

### Who the processor runs as (Q-E3)

`vantage-server run process_events --as uid=<n>`. The run needs a person who passes
`datasource/sessions.yaml` `valid:` (active, internal, `is_regular`) and whom the write rules
let write messages, followers, notifications and ratings: add `process_events` to
`lib/access/body_checked_actions.yaml` and to the root rules that list it (message, notification,
follower, mail_mail, task for `access_token`, the new `rating` table). The rows it writes carry
the **save's author** (`payload.author_uid` / `author_partner_id`), as Odoo's do (it writes them
in the mover's transaction): `create_uid`, `author_id`, `email_from`. Build check: whether a
`run` session passes `valid:` (it has no `expires_at`, no `partner_id` unless `--as` fills
them); if refused, `valid:` gets a narrow clause for runs, noted in the architecture review.

### Where it runs

- **Locally**: (1) a toolbar action **Deliver now** on the desktop's Pending events page runs
  `process_events` in the desktop (always works); (2) `scripts/process-events.sh` loops
  `docker run … romaninsh/vantage-server:1.16.6 run process_events` every 30 s with the project
  mounted, for hands-off local delivery. Build check: the desktop and the container share
  `data/sessions.db` through a bind mount; if SQLite locking over the mount misbehaves on
  macOS, local stays on Deliver now.
- **Cloud Run (the live demo)**: Q-E1. Recommended: inside the service's own container, a start
  script runs the server and a loop of `vantage-server run process_events` every 30 s (same
  filesystem, same SQLite; the image has `/bin/sh`, checked). Dockerfile `CMD` changes;
  `deploy-nodo.yaml` unchanged (max one instance already). Request-based billing throttles the
  CPU when nobody is connected, so an event can wait for the next visit; losses on a scale-down
  are the accepted Q-B1 trade-off.

### What the person sees (nodo's web)

Nothing new to build in the chatter; the envelope already reads Odoo's rows:
- grey "Email being sent" while the notification is `ready` (pending or retrying);
- green "Email sent" when `sent`;
- red "Email not sent" with the reason and **Send again** (the author) when `exception`.
- A stage email or rating request appears in the chatter seconds after the move, when the
  processor writes it (live).
- Screen text (README "Screen text"): no "queued", "event", "processor". The board's toast
  after a move already says "Joel Willis will be asked for a rating" / "will be emailed that the
  request was received" (`web/nodo/src/lib/project.ts:44-45`): keep. `lib/task.ts:48`
  (`r.email === "queued"`) is checked for wording.

Desktop (admin): Pending events page gets **Deliver now** (toolbar), **Try again** (row: a
`failed`/`held` event back to `pending`, attempts 0) and **Skip** (row: `pending`/`retry`/`held`
→ `skipped`, "Skipped by <name>"); columns `next_attempt_at` ("Next try", relative) and
`sent_count`; state labels add Retrying, Held.

### Audit

`log_events` script adds `process_events`: one `action_log` row per run (who: `run
process_events as <name>`), plus `log_event` per attempt from the worker's body:
`email_sent` / `email_failed` / `email_retry` (`mail_message_id`, `partner_id`, `event_id`,
summary). The event row keeps the last error and attempts.

### Convert to Task

Convert renders and writes the Reception inside its own save today (`convert_to_task.yaml:74`,
`cv::render`) and refuses a project whose first stage's template it can't render. P03 moves it
onto the path every other save uses (README Decisions): convert emits a `stage_template`
event (as `lib/task/create.rhai` does), the processor writes the Reception; the refusal goes,
and an unrenderable template fails the event instead (`templates.md`). The dialog's preview
line stays ("Joel Willis is emailed …"). `convert_nodo.yaml` changes: its Reception asserts
move to a processor step.

## How it is checked

- Scenarios `tests/scenarios/customer_emails.yaml` (all `skip: until built`): stage email sent, provider
  down then retried, gives up, no address, run twice, task gone, unrenderable template, rating
  request (held, reused open request, assignee as operator), Send again delivered, inbox-only
  notice.
- The real provider call: a move into New on a throwaway task in Office Design, Deliver now,
  the email in the Mailtrap sandbox inbox; Odoo's chatter shows the Reception with a green
  envelope (check in Odoo's tab, isolated context).
- Access: `process_events` isn't in `api/nodo.yaml` `actions:` (a web client can't run it);
  access tests unchanged.
- The run as a worker: `docker run … run process_events --as uid=<n> --param limit=5` exits 0
  and prints the counts.
