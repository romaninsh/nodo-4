# P03 customer emails on stage changes, ratings, and "Send pending emails": features

Studied 2026-12-02 from Odoo's code (`project/models/project_task.py` write /
`_track_template_parameters` / rating business, `rating/models/mail_thread.py`, `rating.py`,
`rating_mixin.py`, `mail/models/mail_thread.py` `_track_post_template` / `message_post`,
`mail/wizard/mail_compose_message.py` author rule) and the rows Odoo wrote for tasks 232 (P01
study: Reception 5333/5339, rating_rating 9, request 5335, mail_mail 303-305), 224/226 (chunk 09)
and the demo's 8 older ratings. No new records were made in Odoo (read-only psql); the Odoo UI
was not needed.

Built 2026-12-02 by the implementer, under the user's answers Q-E1..E3 (questions.md "Answered",
binding over the notes): nothing runs on a schedule; the admin presses **Send pending emails** on
the desktop's Pending events page; rating request emails are held; the sender is Mitchell Admin,
named in `lib/mail/sender.rhai`.

Statuses: `built`; `not yet` = another part; `postponed` = waiting on a question or another area;
`won't apply`; `ours` = beyond Odoo.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| **The sender** | | | | | | |
| "Send pending emails": the waiting events, oldest first (limit 50), one press; result counts in a toast ("2 emails sent, 1 to try again, 1 rating request held") | desktop Pending events toolbar | `action/send_pending_emails.yaml` | outbox | built | all of customer_emails.yaml | Q-E1: no worker, no loop, no Cloud Run job |
| Runs on a schedule / on the live demo | | | | won't apply | | Q-E1: nothing on a schedule; the demo sends when its admin presses the button |
| Only the sender presses it (Mitchell, one setting); the desktop's own session acts as the sender | | `lib/mail/sender.rhai` | | built | only-the-sender-sends | Q-E3; a lib constant (app.* variables don't reach scenario tests) |
| `notify`: email the recipients who read by email; inbox ones done | | lib/mail/deliver.rhai | mail_notification | built | notice-email-delivered, notice-inbox-only | |
| Send again (chatter) delivered | chatter (built) | send_again → event `again` | | built | send_again.yaml send-success, renders | `send_email` retired into the sender |
| Notifications marked `sent` / `exception` as Odoo's postprocess; Odoo's queued mail removed | | deliver.rhai `settle` | mail_notification, mail_mail | built | stage-email-*, send_again.yaml | |
| A passing failure (5xx, 408, 429, unreachable) is tried again on the next press; envelope stays grey | | `dl::classify`, outbox `retry` | outbox.state | built | stage-email-provider-down, send_again provider-down | Q-E1: no backoff timers |
| Gives up after the 6th failure (red envelope, Send again) | | `ob::gives_up` | | built | stage-email-gives-up | |
| Permanent failures not retried (no address, invalid address, 4xx) | | | | built | stage-email-no-address, send_again provider-refuses | |
| Idempotent: rows once (Message-Id from the event), sent once, events once | | `tp::event_message_id` | outbox.dedupe_key, message_id | built | stage-email-run-twice, rating-request (Try again) | |
| Orphan events skipped (task / message gone) | | | | built | stage-email-task-gone | |
| Bounces reported later by the provider (webhook) | | | | postponed | | needs a production provider; Mailtrap sandbox has none |
| Audit: each run and attempt in `action_log` (with its event) | desktop Action log | log_events, log_event | action_log.event_id | built | | |
| Pending events page: Send again (now), Try again (next press), Skip; Tries, Emails sent, Why, Last try | desktop page | page/events.yaml, send_event_now, retry_event, skip_event | | built | rating-request, stage-email-gives-up | admin only, not in the API |
| One payload shape, event builders in lib/outbox.rhai | | `author_payload`, `stage_payload`, `notify_event`, `stage_event` | | built | project_board.yaml | review #12 |
| **Stage emails** | | | | | | |
| Any stage with an email template posts it to the customer (move, save, create, convert) | | st::stage_events + the sender | | built | stage-email-sent, convert_nodo.yaml | |
| Template rendered as Odoo's (28 and 29 byte for byte) | | lib/mail/templates.rhai (moved from convert) | mail_template | built | stage-email-sent, rating-request, convert_nodo.yaml | live: 5421 = 5339, 5422 = 5335 (names and token aside) |
| Customer follows, addressed, email notification, task access token | | | mail_followers, rel, notification, project_task | built | stage-email-sent | |
| No customer: "Dear customer," note, no email | | | | built | stage-email-no-customer, nodo-converts-assignee | Odoo's 5305 |
| A template nodo can't fill in fails the event, writes nothing | desktop page shows why | `tp::render` refused | | built | unrenderable-template-fails | names the expression |
| Convert to Task emits the stage event instead of writing the Reception itself | | convert_to_task | | built | convert_nodo.yaml | README Decisions |
| Several tasks change stage in one write (Odoo's mass mail) | | | | won't apply | | nodo's actions change one task at a time |
| **Ratings** | | | | | | |
| Rating row on entering a rating stage (open one reused) | | lib/mail/rating.rhai | rating_rating (`rating` table) | built | rating-request, rating-reuses-open-request | live: rating 11 on task 256 has row 9's shape |
| Rating request message (template 29), operator = single assignee | | | mail_message | built | rating-request, rating-names-the-assignee | |
| Customer = task's, else the project's | | st::stage_events | | built | project_board.yaml rating-asks-project-customer | |
| Rating request email sent | | | | postponed | rating-request (held) | Q-E2: held until the Customer portal's rating page |
| The customer's rating page `/rate/<token>` | | | | postponed | | Customer portal |
| Rating applied (consumed, Rating message, auto-validation state) | | | | postponed | | Customer portal |
| Card smiley (stage rates and task has answered ratings) | board card | board_task.rating_avg, rating_active | | built | (web test rating.test.ts) | checked on task 28's card |
| Task "Last rating" chip + read-only ratings list (open requests "Not answered yet") | task page and side panel | task.rating_avg, rating_count, rating_open_count; `ratings` entity without the token | | built | access rating.yaml | checked on tasks 28 and 256 |
| Access token never served (API columns, rule removes the column) | | table/rating.yaml | | built | access rating.yaml | the request message body carries it, as Odoo's does |
| Project rating average | overview | | | built | | P01 |
| Customer Ratings report | | | | not yet | | P16 |
| Periodic rating requests (daily cron) | | | | not yet | | around the request; a button, never a timer (Q-E1) |
