# Messages and notes on a project

## What Vantage already does
- Live updates (NOTIFY triggers on the 7 chatter tables, already installed), windows of 30 with
  "load older", search: nothing to build. The chatter's list, composer, mentions, reactions,
  pins, bookmarks, read/unread, edit/delete own messages are built (chunk 03) and become
  model-generic with record-table.md.

## Odoo (DB, 2026-12-02 on R&D, project 2)
- Log note → mail_message 5442: model `project.project`, res_id 2, `comment`, subtype 2, author
  partner 3, `subject` NULL, `parent_id` 1215 (the newest message), `record_company_id` 1,
  `email_from` = `reply_to` = `"Mitchell Admin" <admin@example.com>`, `email_add_signature` true,
  Message-Id `<…-openerp-2-project.project@…>`. No notification (Mitchell is the only follower).
- Send message → 5443: the same with subtype 1, parent 5442.
- What else a project's chatter shows today (all written by Odoo): "Project created"
  (`notification`, subtype 2, OdooBot) on every project; "Project created from template Sales
  Order." on 13-15; activity notices (`user_notification`, not shown); later the tracking of the
  project's own fields (name, customer, manager, expiration date, stage: `tracking=True` in
  project_project.py: P06 writes them) and "Update Created" messages (P12). Task events are NOT
  on the project's chatter: a project follower hears of them through the task (follow-a-project.md
  rule 5).

## Our design
- `post_message` with `model: "project.project"`: `m::comment_on(model, record, author, body,
  note, parent, at)` (groundwork.md #5): subject only for `project.task` (Odoo's difference).
  Recipients: project followers with that subtype who are internal users, plus mentions, minus
  me (`fl::subtype_recipients(…, "project.project", …)`); notification per person's preference
  plus one SQLite event (Decisions, "Notifications"), `record_name` = the project's name.
- Mentions, reactions, pins, bookmarks, read/unread, edit/delete own: unchanged rules, on the
  project's messages.
- Message links: Copy Message Link gives `/project/<id>/about#message-<mid>` (project-page.md).
- Emails to project followers by email preference: the existing sender path; the email names
  the project and links to its page. (No new template: Odoo uses its generic notification
  layout for both models.)

## How it is checked
- Scenario project_chatter.yaml#manager-posts-on-a-project (rows as 5442/5443).
- In Odoo: a note posted by nodo opens in R&D's chatter as 5442 does (implementer's e2e).
