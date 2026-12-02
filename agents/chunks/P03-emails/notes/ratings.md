# Ratings: the request on entering Done, and what nodo shows

A task entering a stage that asks for ratings (here only Done: `rating_active`, `rating_status
'stage'`, template 29) asks its customer to rate the work. The customer answers on a rating page
(`/rate/<token>/<1|3|5>`): that page is the **Customer portal's** (chunks.md "Other areas"),
postponed there. P03 writes Odoo's rows and shows ratings read-only.

## What Vantage already does

- P01 emits the `rating_request` event on the move (`st::stage_events`, scenarios
  `move-into-done-asks-rating`, `no-rating-without-customer`).
- `table/project.yaml` `rating_avg` / `rating_count` (built, P01 overview).
- A new plain table `rating` over `rating_rating` (datasource `odoo`) with Odoo's rule style
  (written by nodo's actions only: `process_events`), readable by who can read the task.
- `expr:` columns on `task` / `board_task` for the card and form (below); NOTIFY trigger on
  `rating_rating` for live updates (`tests/notify.sql`, consent of 2026-11-28).

## What Odoo does (code and rows)

`project_task.write` (`project_task.py:1436`) → `_send_task_rating_mail(force_send=True)`
(2192): for a task whose new stage rates, with a `rating_template_id`, a customer
(`_rating_get_partner`: the task's, else the project's, 2199) who isn't the current user, and
not a template → `rating_send_request` (`rating/models/mail_thread.py:81`) → template 29 posted
with subtype Note, light layout, in the customer's language. Rendering the template calls
`_rating_get_access_token` (55), which **reuses the customer's open (unconsumed) rating** on the
task or creates one.

Rows for task 232 (study P01, Mitchell moved it In Progress → Done, no assignee, customer Joel):

| row | values |
|---|---|
| `rating_rating` 9 | `res_model_id` 2146 / `res_model project.task`, `res_id` 232, `res_name` "AnalystP01: stage moves", `parent_res_model_id` 2149 / `project.project`, `parent_res_id` 1, `parent_res_name` "Office Design", `partner_id` 8 (customer), `rated_partner_id` null (no single assignee), `rating` 0, `rating_text 'none'`, `consumed` null, `message_id` null, `feedback` null, `is_internal false`, `access_token` 32 hex (`uuid4().hex`), `create_uid`/`write_uid` 2, `rated_on` null |
| `mail_message` 5335 | `message_type notification`, `subtype_id 2`, `parent_id` 5334 (the newest message), `author_id` 3, `email_from`/`reply_to` `"Mitchell Admin" <admin@example.com>`, `subject` "My Company (San Francisco): Satisfaction Survey" (Office Design has no company → the user's company), `email_layout_xmlid mail.mail_notification_light`, `email_add_signature false`, `record_company_id 1`, `create_uid 2`; body: "Hello Joel Willis," … "rate our services related to the <strong>AnalystP01: stage moves</strong> task ." (no assignee: the bare "."), three smileys linking `http://localhost:8070/rate/<token>/5|3|1`, "…moved to the <b>Done</b> stage", empty company lines |
| `mail_message_res_partner_rel` | (5335, 8) |
| `mail_notification` 342 | email to 8, `exception mail_smtp` (no SMTP), `mail_mail_id` 304 |
| `mail_followers` | Joel already followed (711); otherwise subscribed as customer (`mail_thread.py:2397`) |
| `project_task.rating_last_value` | unchanged (it is the last **consumed** rating; `rating_mixin.py:29`) |

Order: Odoo writes 5335 **before** the tracking message 5336 (the rating mail is sent inside
`write`, tracking is posted at the end). From the code, not seen in the demo: with exactly one
assignee the operator is that assignee: `rated_partner_id` = their partner, the template's
`email_from` is theirs, so the message's author is the assignee (`mail_compose_message.py:415`),
and the body says "assigned to <strong>Marc Demo</strong>."

The other 8 rating rows are demo data: 6 consumed (answered through the portal: message
1402-1405, 4947-4948, subtype Rating), 2 open (5, 6 on tasks 100, 105). Average of consumed: 2.5.

What Odoo shows: the card's smiley (when the task's stage rates and the task has consumed
ratings: Happy ≥ 3.66, Neutral ≥ 2.33, else Unhappy, from `rating_avg`); the form's **Last
Rating** smart button (same rule; opens the task's ratings list); `rating_last_text` badge
(optional, hidden) in lists; the project's average (built). Customer Ratings report: P16.

## Our design

### What the processor writes for `rating_request`

`lib/mail/rating.rhai` (new):

1. **The rating row**: the customer's open rating on the task (`rating` where `res_model
   project.task`, `res_id`, `partner_id`, `consumed` not true), else a new one with the values of
   row 9: `res_model_id` / `parent_res_model_id` read from `ir_model` by model name (never
   hard-coded ids), `res_name` = task name, `parent_res_*` = the task's project, `rated_partner_id`
   = payload `rated_partner_id`, `rating 0`, `rating_text 'none'`, `is_internal false`,
   `access_token` = 32 lowercase hex, `create_uid`/`write_uid` = the save's author.
2. **The message** (template 29 rendered, `templates.md`): as 5335; author = the operator's
   partner when there is one, else the save's author; `parent_id` = the payload's
   `tracking_message_id`.
3. Partner rel, the customer as follower when not following, the email notification `ready`
   (as the stage template).
4. **The email**: per Q-E2. Recommended (b): held until the Customer portal serves the rating
   page; the event ends `held` with "Waits for the customer's rating page", the notification
   stays `ready` (grey envelope). When the portal ships, held events are released (Try again on
   the desktop, or the portal chunk releases them).

The customer: payload `partner_id` (the task's customer at the save, else the project's: P03
adds the project fallback to `st::stage_events`). No customer, or the customer is the mover → no
event (P01).

**Order versus Odoo**: our request message comes after the tracking message (Odoo: before), and
its `parent_id` is the tracking message (Odoo: the message before the tracking). Accepted in P01
(events.md); Odoo's chatter shows the two lines in the other order.

### What nodo shows (read-only, now)

| where | what | data |
|---|---|---|
| project board card | smiley (Happy / Neutral / Unhappy, Odoo's icons' meaning, our icons) beside the other card signals, tooltip "Average rating: Happy" | `board_task.rating_avg` (expr: avg of the task's consumed ratings ≥ 1) and `rating_active` (the task's stage rates); shown when both |
| task page / side panel | a **Last rating** chip in the smart-button row: smiley + "Happy" (`rating_avg_text`); click opens a small read-only list of the task's ratings: customer, smiley, comment (`feedback`), date (`rated_on`), and open requests as "Asked <date>, not answered yet" | `task.rating_avg`, `task.rating_count` (expr), the `rating` table filtered to the task |
| projects overview | the average (built, P01) | `project.rating_avg` |

Nothing to edit: answering is the customer's (portal); Odoo's `auto_validation_state` on the
stage (rating sets Approved / Changes Requested) happens when the customer answers, so also the
portal's. API: `rating` entity read-only with `res_id` filter, columns without `access_token`
(the token lets anyone answer for the customer; never sent to staff screens).

## Anti-patterns left behind

The access token of an open rating sits in plain text in the chatter message body (Odoo's
design). We copy the row (complement), but never expose `access_token` through the API.

## How it is checked

Scenarios (`tests/scenarios/customer_emails.yaml`): `rating-request` (rows as 9 and 5335, held),
`rating-reuses-open-request`, `rating-names-the-assignee`. Display: checked on the running app
against task 28 (rated 5, Done: smiley Happy, Last rating "Happy") and 100 (open request);
access: an `access_test_run` case that a project user reads ratings of a task they can read and
that the API never returns `access_token`.
