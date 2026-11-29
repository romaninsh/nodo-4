# Email: the "Reception of …" message, and how nodo-4 sends email

The user (Q-V2, README Decisions "Email"): nodo-4 sends email itself through an HTTP email API,
never SMTP or Odoo's mail queue. Dev and demo: Mailpit in a container; production: a
third-party email API, swappable; any key through the secure card. Write the same chatter and
mail rows Odoo writes, then send from an audited action; a failed send never undoes the action,
it is logged and shown. **Every later email reuses this path.**

**Built (2026-11-29, PR "email service", before the conversion):** `scripts/mailpit.sh`
(container `nodo-mailpit`), `datasource/mailer.yaml`, `table/email_out.yaml` (the provider's
body), `action/deliver_email.yaml` (the one provider call, stubbed in tests),
`action/send_email.yaml`, `action/send_again.yaml`, `lib/email.rhai` (layout, link slot),
`table/action_log.yaml` + `application.yaml` `log_events:`, the web envelope and Send again.
Differences from the design below, decided while building:
- `send_email` takes `message_id` and an optional `record_name` (the heading's title); only the
  message's author may send it. Recipients are its `email` notifications in `ready` or
  `exception` (not the partner rel rows).
- **An email Odoo queued and failed** (all 286 in the demo: `mail_mail` in `exception`): Send
  again takes it over. Whatever the outcome, Odoo's `mail_mail` row is removed (its partner rel
  goes by cascade) and the notification's `mail_mail_id` cleared, so Odoo's Retry never sends it
  a second time. On success this is exactly Odoo's own end state (`auto_delete`); on failure
  Odoo keeps showing the red envelope from the notification's failure_type and reason.
- A recipient without an address fails with `failure_type 'mail_email_missing'` ("<name> has no
  email address"); a provider error with `'unknown'` and the provider's words.
- Each attempt is a `log_event` (event `email_sent` / `email_failed`, message, partner,
  summary); when send_email is called by another action it can't log (FEEDBACK.md), so the
  caller logs `result.attempts`.

## What Odoo writes (evidence: 224, 225, 226)

`project/models/project_task.py:_track_template` → stage `mail_template_id` 28 "Project:
Request Acknowledgment" (`mail_template`: subject `Reception of {{ object.name }}`, body
`Dear <t t-out="object.partner_id.name or 'customer'"/>, … Best regards, <t t-if="user.signature">
<br/><div data-o-mail-quote="1">--<br data-o-mail-quote="1"/><t t-out="user.signature"/></div></t>`,
`use_default_to` true (recipient = the task's customer), `auto_delete` true), posted with
layout `mail.mail_notification_light` as a note.

| row | 224 (customer Joel Willis) | 226 (no customer) |
|---|---|---|
| mail_message | 5297: `auto_comment`, subtype 2 (Note), parent = the tracking message 5296, subject "Reception of Analyst9: convert to Office Design", email_from / reply_to `"Mitchell Admin" <admin@example.com>`, `email_layout_xmlid` `mail.mail_notification_light`, `email_add_signature` false, `reply_to_force_new` false, record_company_id 1, `message_id` `<…-openerp-224-project.task@…>`, body the rendered template (`Dear Joel Willis,` … `--` `Mitchell Admin`) | 5305: the same with `Dear customer,` |
| mail_message_res_partner_rel | (5297, 8) | none |
| mail_followers | + Joel Willis (8), subtype Messages | none |
| mail_notification | 327: author 3, partner 8, `mail_email_address` joel.willis63@example.com, type email, **status exception, failure_type mail_smtp** (no SMTP in the demo), `is_read` true, `read_date` now, `mail_mail_id` 293 | none |
| mail_mail | 293: `state` exception, `failure_reason` "111 Connection refused", `is_notification` true, `auto_delete` true, `body_html` = the light layout around the body ("Your Task" + linked title + body + company footer + "Powered by Odoo"), `references`, `headers` `{'X-Msg-To-Add': '"Joel Willis" <joel…>', 'X-Odoo-Objects': 'project.project-1, ,project.task-224', 'X-Odoo-Tags': 'Home,Design'}`; `mail_mail_res_partner_rel` (293, 8) | none |
| project_task.access_token | set (the email's customer link) | not set |

**What a successful send leaves in Odoo** (code, `mail/models/mail_mail.py`): `_send` writes
`state 'sent'`; `_postprocess_sent_message` sets each notification to `notification_status
'sent'`, `failure_type` NULL, `failure_reason` '' and then, because `auto_delete` is true,
**deletes the `mail_mail` row** (its `mail_notification.mail_mail_id` goes NULL by the foreign
key's `ON DELETE SET NULL`). The demo has never sent one (all 286 email notifications are
`exception / mail_smtp`), so this is read from the code.

**When Odoo sends**: only `mail_mail` rows in `state 'outgoing'` (`process_email_queue`), or
when someone presses Retry/Resend on a failed one in Odoo's chatter (its resend wizard turns
it back to outgoing).

## Our design

### Rows nodo-4 writes, and why Odoo won't send them again

(Recommended answer to Q-V6 assumed below: no `mail_mail` row.)

- Inside the conversion's `atomic` block: the `mail_message` exactly as 5297 (rendered by
  `lib/odoo_mail.rhai:stage_template_message`, below), the partner rel row, the customer as
  follower (Messages), `access_token` on the task, and the `mail_notification` with
  `notification_status 'ready'`, `is_read` true, `read_date` now, **no `mail_mail` row**.
  `ready` is Odoo's value for "about to be sent"; Odoo's queue never looks at notifications,
  only at `mail_mail` rows in `outgoing`, of which there are none, so Odoo cannot send it.
- `send_email` then sends it and records the outcome:
  - **sent**: notification `sent`, failure_type NULL, failure_reason NULL. No `mail_mail` row:
    exactly what Odoo leaves after its own successful send with `auto_delete`. Odoo shows the
    green envelope.
  - **failed**: notification `exception`, `failure_type 'unknown'`, `failure_reason` the
    provider's error; Odoo shows the red envelope with that reason. Q-V6 decides whether we also
    write a `mail_mail` row in `exception` as Odoo does (Odoo's own Retry button would then send
    it through Odoo's mail server).
- No `mail_mail` row in the success case also means the email body (the light layout) is not
  stored in Odoo, as with Odoo's own sends.

### The provider: an insert-only REST table

Vantage sends HTTP from a table, not from code: an `api-client` datasource plus an insert-only
table (`vantage-persistence-rest/references/analytics-recipes.md`). An action body's
`table("email_out").insert(#{ … })` waits for the delivery (retries included) and **throws** when
it fails, so the body knows the outcome. Chosen over a `kind: http_request` action, which shows a
Confirm dialog to the person, can't read `${secret.*}` (process environment only) and can't be
called from another action without that dialog.

- `datasource/mailer.yaml`: `type: api-client`, `url: "${secret.mailer_url}"`; `auth` per
  provider with `${secret.mailer_token}` (none for Mailpit; `bearer` for most providers). The
  values come from the profile's secrets, set through the secure card (`request_from_user`),
  never typed in chat or files.
- `table/email_out.yaml`: columns `id` (string, the `mail_message.message_id`), `from_email`,
  `from_name`, `to_email`, `to_name`, `reply_to`, `subject`, `html`, `text`, `message_id`,
  `references`; `api: { read: false, endpoint: /api/v1/send, insert: { method: POST, accept:
  [200], idempotent: false, body: <Rhai: the provider's JSON> } }`.
  - **Mailpit** (dev/demo): `POST /api/v1/send` with
    `{ From: {Email, Name}, To: [{Email, Name}], ReplyTo: [{Email}], Subject, HTML, Text,
    Headers: { "Message-Id": message_id, "References": references } }`; answers `{ "ID": … }`.
    The container: image `axllent/mailpit`, web UI and API on port 8025 (the demo's caught
    mail is readable there), SMTP 1025 unused. Added to the project's services
    (`composer.yaml`) when built.
  - **Swapping the provider** = a new `url`/`auth` in the profile's secrets and the provider's
    JSON in `api.insert.body` (one expression). The rest of nodo-4 only ever inserts an
    `email_out` row.
- Profiles: `local` and `demo` point at Mailpit; `prod` stays unset until the user picks a
  provider (an unset secret fails the table's load and `send_email` then reports "Email is not
  set up"; the conversion still stands).

### Action `send_email`

`kind: script`, args `message_id` (int). Reads the message, its partner recipients
(`mail_message_res_partner_rel`) and their email notifications in `ready` or `exception`; for
each, inserts one `email_out` row (`html` = `lib/odoo_mail.rhai:light_layout(message, task,
company)`: "Your Task", the title (a link or not per Q-V8; recommended: no link), the body,
the company footer, without Odoo's "Powered by Odoo"), then patches the notification to `sent`, or on a
thrown error to `exception` with the reason. Returns `#{ sent, failed, errors }`; never throws
for a delivery failure. Logged by `log_events:` (who, when, message id), the "audited action";
`application.yaml` gets `log_events: { into: action_log }` with `action_log` in the
`sessions` SQLite datasource (nothing in Odoo's database). Callable on its own later (a
"Send again" in the chatter of a failed message: not in this chunk).

### Rendering the template

`lib/odoo_mail.rhai:stage_template_message(template, task, customer, author)`: the subject and
body of the stage's template with the placeholders template 28 uses: `object.name`,
`object.partner_id.name or 'customer'`, `user.signature` (the author's `res_users.signature`
HTML; Mitchell's renders `<div data-o-mail-quote="1">Mitchell Admin</div>`), and nothing else.
A first stage whose template uses anything more is refused before writing: "This project's
first stage sends an email nodo-4 can't write yet" (only template 28 exists in the demo).

### What the person sees

After converting: on the task screen a toast "Converted to a task in Office Design. Email sent
to Joel Willis." or, on failure, a warning toast "Converted to a task in Office Design. The
email to Joel Willis wasn't sent: <reason>." and the chatter message shows a red envelope with
the reason (as Odoo's).

## Scenario

`scenarios-draft.yaml#nodo-converts-customer` (the rows, notification `ready` → `sent`, no
`mail_mail`) and `#nodo-converts-email-fails` (conversion stands, notification `exception`).
The provider call itself (`email_out`) is checked against Mailpit in the browser when built.
