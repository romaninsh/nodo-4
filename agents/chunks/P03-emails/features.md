# P03 customer emails on stage changes, ratings, and nodo's sender: features

Studied 2026-12-02 from Odoo's code (`project/models/project_task.py` write /
`_track_template_parameters` / rating business, `rating/models/mail_thread.py`, `rating.py`,
`rating_mixin.py`, `mail/models/mail_thread.py` `_track_post_template` / `message_post`,
`mail/wizard/mail_compose_message.py` author rule) and the rows Odoo wrote for tasks 232 (P01
study: Reception 5333/5339, rating_rating 9, request 5335, mail_mail 303-305), 224/226 (chunk 09)
and the demo's 8 older ratings. No new records were made in Odoo (read-only psql); the Odoo UI
was not needed.

What exists: P01's events (`outbox` in SQLite, `lib/outbox.rhai`, `st::stage_events` for any
stage with a template or ratings, `nt::tell` for notices, Send again queues), chunk 09's email
path (`deliver_email` → `email_out` → Mailtrap sandbox, `send_email`, `lib/email.rhai` layout,
`cv::render` for template 28), the chatter envelope (grey / green / red + Send again), the
projects overview's rating average, the column cues (envelope, smiley).

Statuses: `specced` = note (and scenario where there is business logic); `built`; `not yet` =
another part; `postponed` = waiting on a question or another area; `ours` = beyond Odoo.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| **The sender** | | | | | | |
| Worker action `process_events` (limit, oldest first, one run at a time) | | `action/process_events.yaml` | outbox | specced | all of emails.yaml | processor.md |
| Runs on a schedule locally (Deliver now; loop script) | desktop toolbar | `scripts/process-events.sh` | | specced | | processor.md "Where it runs" |
| Runs on the live demo (Cloud Run) | | Dockerfile start script | | postponed | | Q-E1 |
| The account it runs as | | `--as uid=…`, body_checked_actions | | postponed | | Q-E3 |
| `notify`: email the recipients who read by email; inbox ones done | | lib/mail/deliver.rhai | mail_notification | specced | notice-email-delivered, notice-inbox-only | |
| Send again delivered | chatter (built) | send_again (built) | | specced | notice-email-delivered | Send again's event is a `notify` |
| Notifications marked `sent` / `exception` as Odoo's postprocess; Odoo's queued mail removed | | deliver.rhai (from send_email) | mail_notification, mail_mail | specced | stage-email-* | |
| Retries with backoff (1m, 5m, 30m, 2h, 6h), envelope grey meanwhile | | `ob::next_attempt` | outbox.next_attempt_at | specced | stage-email-provider-down | ours (Odoo retries by cron, no backoff) |
| Gives up after the 6th failure (red envelope) | | | | specced | stage-email-gives-up | |
| Permanent failures not retried (no address, invalid address, 4xx) | | | | specced | stage-email-no-address | |
| Idempotent: rows once (Message-Id from the event), sent once, events once | | | outbox.dedupe_key, message_id | specced | stage-email-run-twice | |
| Orphan events skipped (task / message gone) | | | | specced | stage-email-task-gone | |
| Bounces reported later by the provider (webhook) | | | | postponed | | needs a production provider; Mailtrap sandbox has none |
| Audit: each run and attempt in `action_log` | | log_events, log_event | action_log | specced | | |
| Desktop Pending events: Deliver now, Try again, Skip, Next try | desktop page | page/events.yaml | | specced | | admin only |
| One payload shape, event builders in lib/outbox.rhai | | review #12 | | specced | | processor.md "The payload" |
| **Stage emails** | | | | | | |
| Any stage with an email template posts it to the customer (move, save, create, convert) | | st::stage_events (built) + processor | | specced | stage-email-sent | templates.md |
| Template rendered as Odoo's (28 byte for byte; 29 by text and links) | | lib/mail/templates.rhai (moved from convert) | mail_template | specced | stage-email-sent, rating-request | review #13 |
| Customer follows, addressed, email notification, task access token | | | mail_followers, rel, notification, project_task | specced | stage-email-sent | |
| No customer: "Dear customer," note, no email | | | | specced | stage-email-no-customer | Odoo's 5305 |
| A template nodo can't fill in fails the event, writes nothing | desktop page shows why | | | specced | unrenderable-template-fails | |
| Convert to Task emits the stage event instead of writing the Reception itself | | convert_to_task | | specced | (convert_nodo.yaml changes) | README Decisions |
| Several tasks change stage in one write (Odoo's mass mail) | | | | won't apply | | nodo's actions change one task at a time |
| **Ratings** | | | | | | |
| Rating row on entering a rating stage (open one reused) | | lib/mail/rating.rhai | rating_rating (`rating` table) | specced | rating-request, rating-reuses-open-request | ratings.md |
| Rating request message (template 29), operator = single assignee | | | mail_message | specced | rating-request, rating-names-the-assignee | |
| Customer = task's, else the project's | | st::stage_events (project fallback) | | specced | | |
| Rating request email sent | | | | postponed | rating-request (held) | Q-E2 |
| The customer's rating page `/rate/<token>` | | | | postponed | | Customer portal |
| Rating applied (consumed, Rating message, auto-validation state) | | | | postponed | | Customer portal |
| Card smiley (stage rates and task has answered ratings) | board card | board_task.rating_avg, rating_active | | specced | | ratings.md |
| Task "Last rating" chip + read-only ratings list | task page / panel | task.rating_avg, rating_count; `rating` entity (no token) | | specced | | |
| Project rating average | overview | | | built | | P01 |
| Customer Ratings report | | | | not yet | | P16 |
| Periodic rating requests (daily cron) | | | | not yet | | around the request (no stage uses it) |
