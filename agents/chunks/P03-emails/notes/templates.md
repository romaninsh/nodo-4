# Stage emails: the template of any stage, rendered as Odoo renders it

A task entering a stage with an email template (`project_task_type.mail_template_id`) posts that
template to the customer; a stage that asks for ratings (`rating_active`, `rating_status =
'stage'`, `rating_template_id`) sends the rating request (`ratings.md`). P01's
`st::stage_events` already emits both kinds for ANY stage that has them, on a move, a state +
stage save, a create in such a stage and (P03) a conversion. P03 renders and writes them in the
processor (`processor.md`).

## What Vantage already does

- Rhai string handling and `html::text` for the plain part; no template engine is needed beyond
  a small renderer of our own (below).
- `table("mail_template")` (exists, chunk 09) reads the template; `table("task_stage")` the stage;
  `company`, `partner`, `person` the rest. Nothing new to model except a read of
  `ir_config_parameter` `web.base.url` (absolute links) and `ir_model` (rating rows).

## What Odoo does (code and rows)

- `project_task.py:_track_template_parameters` (1651): on a stage change, when the new stage has
  `mail_template_id` and the task isn't a template, post that template with subtype Note and
  `auto_delete_keep_log False`. `mail_thread._track_post_template` (747) posts it with
  `message_type 'auto_comment'` through `message_post_with_source` (comment mode for one task;
  `mass_mail`, i.e. emails without a chatter message, when several tasks change stage in one
  write, which nodo's one-task actions never do).
- Recipients: template 28 has `use_default_to` → the record's default recipients = the task's
  customer. `message_post` subscribes the customer as follower (`_mail_thread_customer`,
  `mail_thread.py:2397`), threads the message under the newest one (the tracking message).
- Author / email_from: template 28 has no `email_from` → the mover
  (`mail_compose_message.py:403`). With an `email_from` expression the author becomes the
  partner with that address (`:415`), else the mover.
- Rendering: QWeb for `body_html` (`t-out`, `t-if`/`t-else`, `t-set`, `t-attf-*`, `t-att-*`) and
  inline `{{ … }}` for subject, email_from, partner_to, lang; the record's language
  (`_fallback_lang`; only `en_US` is active here). Then the HTML is cleaned: whitespace of removed
  `<t>` tags stays, `style` attributes are compacted (`font-size: 13px;` → `font-size:13px`, no
  trailing `;`), relative links become absolute with `web.base.url` (`/rate/…` →
  `http://localhost:8070/rate/…`, image `src` too), `t-att-class` that yields `''` leaves
  `class=""`. Rows: messages 5333/5339 (template 28, task 232), 5297 (224), 5305 (226, no
  customer), 5335 (template 29).

Templates in this database (`mail_template`, 49 rows): for `project.task` only **28 "Project:
Request Acknowledgment"** (on stage New) and **29 "Project: Task Rating Request"** (on stage
Done's `rating_template_id`); 30 is for projects (Project Stages, around the request). Stages
with either: New (1) → 28, Done (3) → 29 rating. A manager may set any `project.task` template on
any stage (P07); new templates are made in Odoo's settings (Technical → Email Templates).

## Our design

### `lib/mail/templates.rhai` (new; moved from `lib/convert.rhai`, review #13)

A small QWeb renderer over a **fixed list of expressions** nodo knows how to fill. Odoo's
expressions are Python; nodo never evaluates them: each one it supports is matched exactly and
looked up in a context map the processor builds. Anything else → the template can't be rendered.

`render(template, ctx)` → `#{ subject, body, email_from, partner_id, lang }` or
`#{ refused: "<expression>" }`. Supports: `t-out` (escaped), `t-if` / `t-elif` / `t-else`,
`t-set … t-value`, `t-attf-<attr>` with `{{ }}`, `t-att-<attr>`, inline `{{ }}` in the
subject and address fields, and Odoo's output clean-up listed above (style compacting, absolute
links, kept whitespace), so that template 28 renders byte for byte as 5333 (`convert_nodo.yaml`
already proves it for 5297) and template 29 as 5335.

The context (`ctx`), filled from the event's payload and current rows:

| expression (exact text in the template) | value |
|---|---|
| `object.name` | task name (payload `record_name`) |
| `object.partner_id.name or 'customer'` | customer name or `customer` |
| `user.signature`, `user.signature or ''` | the save's author's signature (payload) |
| `user.email_formatted` | `"Name" <email>` of the author |
| `user.env.company.name` | the author's company name (`res_users.company_id`) |
| `object.project_id.company_id.name or user.env.company.name` | project's company, else the author's |
| `object.project_id.company_id.name`, `.phone`, `.email`, `.website` (with `or ''`) | the project's company (all empty when the project has none, as 5335 shows) |
| `object.stage_id.name`, `object.stage_id.rating_status`, `object.stage_id.rating_status_period` | the stage entered |
| `object._rating_get_partner()`, `.id`, `.name`, `.lang` and `partner.name` after `t-set` | the rating's customer (`ratings.md`) |
| `object._rating_get_operator()`, `.name`, `.email_formatted` | the single assignee's partner, else empty |
| `object._rating_get_access_token()`, `access_token` after `t-set` | the rating row's token (`ratings.md`) |

`event_message_id(event)`: the message's Message-Id from the event (idempotency,
`processor.md`). `template_message(...)`, `rating_message(...)`: the row maps (from
`cv::template_message`).

### What the processor writes for `stage_template`

As message 5333 (template 28, customer Joel Willis):

| row | values |
|---|---|
| `mail_message` | `model project.task`, `res_id`, `message_type auto_comment`, `subtype_id 2` (Note), `subject` rendered ("Reception of <task>"), `body` rendered, `author_id` = payload author's partner (or the `email_from` partner), `email_from` / `reply_to` `"Mitchell Admin" <admin@example.com>`, `email_layout_xmlid mail.mail_notification_light`, `email_add_signature false`, `reply_to_force_new false`, `record_company_id` (payload `company_id`, else the author's company: 1 for Office Design), `message_id` = `event_message_id`, `parent_id` = payload `tracking_message_id`, `create_uid` = author uid, `date` = now (the processor's moment) |
| `mail_message_res_partner_rel` | (message, customer) |
| `mail_followers` | the customer, subtype Messages (1), when not following already (as 711) |
| `mail_notification` | `notification_type email`, `ready`, customer, `mail_email_address`, `is_read true`, `read_date` now, author (nt::notify_email) |
| `project_task.access_token` | set when empty (as convert and create do, `cr::access_token`) |

No customer → the message only, body "Dear customer," (as 5305); no rel, follower, notification.
The event is `done` then (nothing to send).

**A template nodo can't render** (an expression outside the list, a `t-call`, an attachment or
report on the template): the processor writes **nothing** in Odoo, the event goes `failed` with
"This stage's email uses something nodo can't fill in yet: <expression>", visible on the desktop's
Pending events page. The move itself already stood. (Odoo would have sent it; this gap shows up
only when someone adds a template in Odoo's settings, and the page names the expression to add.)

### Order versus Odoo

The template message is written when the processor runs (seconds after the save), so its id
and date come after the tracking message, its parent; for templates that is Odoo's order too
(5338 → 5339). Ratings differ by one position (`ratings.md`).

## Anti-patterns left behind

Odoo evaluates arbitrary Python inside templates (`{{ }}` and QWeb), so a template is code. nodo
fills a fixed, named list of fields; a new field is a code change, reviewed, never an expression
from the database run as code.

## How it is checked

Scenarios in `tests/scenarios/customer_emails.yaml`: `stage-email-sent` (rows as 5333, a follower added
for the customer of task 30, email sent), `stage-email-no-customer` is P01's behaviour carried
over (Odoo's 5305; the convert scenario `convert_nodo.yaml` already asserts it), and
`unrenderable-template-fails`. Byte equality for 28 stays in `convert_nodo.yaml` (moved to the
processor step); for 29 the scenario asserts the text, the links and the stage line, and the
implementer compares one real request with 5335 in psql.
