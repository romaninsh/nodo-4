# Message list (and the chatter's place in the panel)

Studied 2026-11-28 as Mitchell Admin on to-do 195 "Analyst3: chatter test" (messages 5175-5179)
and to-do 176 (tracking messages 5111-5118). Screenshots `shots/02`, `08`, `12`, `21`, `22`.

## What Vantage already does

- Reading the messages of one to-do, sorted and paged: an API entity over table `message` with a
  `res_id` filter, sorted by `date desc, id desc` (`vantage-api`); the client pages with the
  collection's window. Nothing to build but the entity.
- Who may read: the `message` table's row rule already limits rows to to-dos I am assigned to
  (`table/message.yaml`, invariant `res_id`). Odoo also lets followers read a to-do; ours keeps
  the board's rule (assignees), as chunks 01/02 do.
- Live updates: Postgres NOTIFY. The consent covers "the tables we show": add the existing
  statement-level `app_notify` trigger (tests/notify.sql) to `mail_message`, `mail_followers`,
  `mail_followers_mail_message_subtype_rel`, `mail_message_reaction`,
  `mail_message_res_partner_bookmarked_rel`, `message_attachment_rel` and `ir_attachment`, and
  `postgres: { listen }` on the tables. Writing a message does not touch `project_task`
  (checked: to-do 195's `write_date` stayed at its create time through every chatter action), so
  `todo`'s own listen does not cover the chatter.
- HTML of Odoo's bodies: rendered as stored, through the web app's existing sanitiser
  (`web/todo/src/lib/richText.ts`), never written back.

## What the user sees

- Under the form (beside it at ≥ 1534 px): the top bar, then the list, **newest first**, under
  day separators: "Today", then the medium date ("Nov 27, 2026"; `message_model.js:dateDay`).
- Each message: avatar (left), **author name**, the delivery icon (see below), the **time**
  ("12:08 PM"; full "Nov 28, 2026, 12:08 PM" as a tooltip), then the body. On hover: "Add a
  Reaction" and ⋮ (the actions in `send-and-log.md`).
- **Comments** (Send message) sit in a bubble: green when mine, blue when someone else's, orange
  when it mentions me (`message_model.js:bubbleColor`). **Notes** have no bubble. **System
  messages** (`notification`, `tracking`) have no bubble.
- **"Task Created"**: the subtype's description in bold ("Task Created"), then the body ("This
  new task is not part of any project."). The same header shows on posted tracking messages: the
  subtype's description ("Task done", "Task In Progress", "Task cancelled"...), then the lines.
- **Tracking lines** (what chunks 01/02 write): one line per field, `old → new (Label)` with the
  new value bold and the label in brackets; the body is shown as stored HTML.
- **Not shown**: `user_notification` messages (assignment notices, "You've been added as a
  follower"); they live only in the recipient's Odoo inbox (`mail_message.py:_message_fetch`,
  `message_type != 'user_notification'`). A deleted comment (body only the edited marker, no
  subject, no files) shows as the author, the time and "This message has been removed" in
  italics, with no actions and no reactions, as Odoo shows it (Q-C10, 2026-11-28; it was
  hidden before).
- **Edited** comments end with a muted "(edited)" (from the span Odoo appends).
- **Attachments** of a message under its body (thumbnails for images, a text preview card for
  text, an icon and name otherwise), reactions as chips under that ("👍 1").
- The red ✕ "Delivery failure" next to the author: an email notification of that message
  failed. Every Odoo-sent message here shows it (the demo has no SMTP). Ours sends no email.
- Scrolling down loads 30 older messages at a time.
- **Search** (magnifier): a search box replaces the buttons; Enter searches the bodies (words
  highlighted, "1 MESSAGE FOUND"); a funnel offers All / Messages / Notes / Activities /
  Changes; × or Esc closes it (`shots/21-search.png`, `22-search-filter.png`).
- **Pinned Messages** (pin icon, only shown when there is one): the pinned messages, newest
  first, each with "Jump" and "Unpin".

## What the original's code does

- `mail/models/mail_message.py:_message_fetch(domain, thread, search_term, search_filter,
  before, after, around, limit=30)`: `res_id`, `model`, `message_type != 'user_notification'`;
  filters: messages = subtype `mail.mt_comment` and type comment/email; notes = subtype
  `mail.mt_note` and type comment; activities = activity subtype (chunk 04); changes = type
  tracking. Search: `body ilike term` (plus attachment names). Order `id desc`.
- `mail_message.py` lines 30-40 (`_get_internal_domain`): internal messages (`is_internal` or an
  internal subtype) are hidden from portal users only; every internal user sees all.
- `static/src/core/common/message_model.js`: `bubbleColor`, `isEmpty` (no body text, no
  attachments, no link previews), `dateDay`, `editable` / `deletable` (comment type, mine or I
  am admin).
- `static/src/core/common/message.xml`: the subtype description header for `notification` and
  for messages whose subtype is not Messages / Notes.

## What the database shows

To-do 195 after the study (ids in order): 5175 `notification` subtype 29 "Task Created"; 5176
`user_notification` (added-as-follower notice, not shown); 5177 `comment` subtype 1 (deleted:
body only the edited span and no subject: Odoo shows "This message has been removed"); 5178 `comment` subtype 2 (note, edited, pinned, bookmarked,
👍 by me); 5179 `comment` subtype 2 with attachment 1455. Subtype descriptions
(`mail_message_subtype.description->>'en_US'`): 29 "Task Created", 30 "Stage changed", 31 "Task
In Progress", 32 "Changes Requested", 33 "Task approved", 34 "Task cancelled", 35 "Task done",
36 "Task Waiting"; Messages (1), Notes (2), Activities (3) have none.

On all to-dos today: 31 "Task Created", 31 assignment notices, 23 tracking (18 notes, 5 posted),
3 comments (1 message, 2 notes), 1 attachment, 1 pinned, 1 reaction.

## Anti-patterns

- **Admins can edit and delete anyone's messages** (`allowsEdition`: admin or author). A note
  edited by someone else reads as if its author wrote it. Ours: only the author edits or
  deletes their own comments.
- **A failed-email icon on every message** in a database with no mail server: noise. Ours sends
  no email (Q1), so ours shows no delivery icon; a message is "sent" when it is in the history.
- **Avatars are files** (`res_partner.avatar_128` is an attachment in the filestore): ours shows
  initials in the partner's colour, as the board does (see `attachments.md` on files).

## Our design

Tables (datasource `odoo`, structure unchanged, names binding):

| key | Odoo table | change |
|---|---|---|
| `message` (exists) | mail_message | add `pinned_at` (timestamp), `reply_to_force_new` (bool, the follower invite sets it); `author_name` (`expr:` the author partner's name); `subtype_label` (`expr:` `mail_message_subtype.description->>'en_US'`); `edited` (bool `expr:` `body LIKE '%o-mail-Message-edited%'`); `attachment_ids` (json `expr:` ids from `message_attachment_rel`); keep the row rule |
| `subtype` (new, read-only) | mail_message_subtype | `id`, `label` (`name->>'en_US'`), `description` (`->>'en_US'`), `res_model`, `internal`, `default`, `hidden`, `sequence` |
| `message_attachment` (new) | message_attachment_rel | link table, id from the pair (as `todo_tag`): `message_id`, `attachment_id` |
| `reaction` (new) | mail_message_reaction | `id` auto, `message_id`, `partner_id`, `content` |
| `bookmark` (new) | mail_message_res_partner_bookmarked_rel | link table, id `mail_message_id:res_partner_id` |

Each new table: the same row rule shape as `message_partner` (rows of messages on to-dos I am on),
writes only from the chatter actions (exceptions per action, as today), `deny delete_all`.

API (`api/todo.yaml`), read-only entities, columns whitelisted:

- `messages` observe `message`: `res_id, message_type, subtype_id, subtype_label, author_id,
  author_name, body, date, is_internal, pinned_at, edited, attachment_ids, parent_id`; filter
  `res_id, message_type, subtype_id, pinned_at`; `default_sort: date desc, id desc`; excludes
  `user_notification` in the table's condition or the entity filter (the implementer picks; the
  rule is "never shown in the chatter").
- `subtypes` observe `subtype` (instant).
- `message_files` observe `message_attachment`; `reactions` observe `reaction`;
  `my_bookmarks` observe `bookmark` narrowed to my partner by the table rule.

Web (`web/todo`): component `Chatter` (in `components/chatter/`): `ChatterTopBar`,
`Composer` (`send-and-log.md`), `MessageList` with `MessageItem` (bubble kinds above, subtype
header, sanitised body, files, reactions, ⋮), `FollowerMenu` (`followers.md`), `FilesBox`
(`attachments.md`), `MessageSearch` (search box + filter: All / Messages / Notes / Changes;
Activities with chunk 04), `PinnedPanel`. Day separators "Today", "Yesterday" (ours; Odoo has
none) then "Nov 27, 2026". Initials avatars. Bodies rendered with the existing sanitiser; links
open in a new tab; `o_mail_redirect` partner links render as a mention chip (no navigation: we
have no contact page).

**Place in the panel** (Q-C5, answered 2026-11-28 as proposed): the chatter toggle (forum icon, Alt+D as Odoo,
remembered in localStorage `nodo.chatterOpen`, default open) in the panel's top bar. On a phone
the chatter is always shown below the form (Odoo's rule). On a computer the panel (760 px today)
shows it below the form; when the window is at least 1400 px wide the panel widens to about
1180 px and the chatter becomes a right-hand column of 400 px that scrolls on its own, like
Odoo's wide layout. Wireframes: `mockups/chatter-panel.html` (1280 px and 1600 px),
`mockups/chatter-phone.html`. Message files show as name chips with no thumbnail (Q-C4 A); no
delivery icon (Q-C1); no link preview card (Q-C2).

## How the rest is checked

- Order, separators, bubbles, headers, hidden notices: on the web screen side by side with Odoo's
  chatter of to-do 195 and 176 (display, no scenario).
- Search: the entity's filter on `body`; checked on screen.
- Access: `access_test_run`: Marc reads no message, reaction or bookmark of Mitchell's to-do 195;
  extend `tests/access/chatter.yaml`.

## Scenario

None for display. The writes are in `send-and-log.md`, `followers.md`, `attachments.md`
(`tests/scenarios/chatter.yaml`).
