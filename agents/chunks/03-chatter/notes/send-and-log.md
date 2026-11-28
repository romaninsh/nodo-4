# Send message, Log note, and what can be done to a message

Studied 2026-11-28 as Mitchell Admin (uid 2, partner 3) on to-do 195 "Analyst3: chatter test",
with Marc Demo (partner 6) following it (subtypes Messages, Notes, Task Done) and Monica Light
(user 6, partner 7) not following. Messages 5177 (Send message) and 5178-5179 (Log note), rows
diffed after each action. Screenshots `shots/08` to `17`, `23`.

## What Vantage already does

- One post = the message, its recipients and their notifications in one transaction: a
  `kind: script` action with `atomic: true`; nothing to build.
- Who may post: the `todo` row rule plus "I am an assignee" in the body, as every chunk 01/02
  action; the `message`, `message_partner`, `notification` tables get one rule exception per new
  action (the pattern already in `table/message.yaml`).
- Audit columns: the `normalise` hooks of `message` (exists) and the new tables.
- Escaping: `lib/odoo_mail.rhai:escape` (exists). Message ids: `message_id(res_id)` (exists).
  Parent: `lib/board.rhai:post_parent` (exists, the same rule Odoo uses for every post).
- The composer's text box, emoji picker and mention list are web components (shadcn), not
  framework pieces.

## What the user sees

- **Send message** (purple, hotkey M) opens the composer for a message to followers. Above the
  box: "To:" with a chip "1 Follower" (hover lists them: here "Marc Demo
  <mark.brown23@example.com>"; I am never counted), a box "Followers only" to add more
  recipients, and "Cc" (email copies). Placeholder "Send a message to all followers and selected
  contacts…". After a message was sent, Odoo pre-fills the "To" box with the people of the last
  discussion (Monica, mentioned before; `/mail/thread/recipients`, `reply_discussion`).
- **Log note** (Shift+M) opens the same box without the To line, placeholder "Log an internal
  note…", button "Log".
- Both buttons toggle: clicking the open one closes the composer.
- Typing `@` and letters lists matching contacts with their email ("Monica Light
  (light@example.com)"); Enter or a click inserts "@Monica Light". `#` lists Discuss channels,
  `:` canned responses, `/` commands (all Discuss features).
- **Enter** inserts a new line; **Cmd/Ctrl+Enter** sends ("or press CMD + Enter" under the
  button); the button is disabled while the box is empty. The emoji button opens a picker;
  typing ":)" became 😊.
- Composer icons: Insert Canned Response, Attach Files (`attachments.md`), Open Full Composer:
  the "Compose Email" dialog (To, Cc, Subject = the to-do's title, a rich editor with "/"
  commands and the signature "-- Mitchell Admin", Send, Discard, attach, a clock for "Send
  later" (scheduled messages), ⋮ for templates).
- The new message appears at the top. A message with a link gets a preview card ("Example
  Domain"): Odoo's server fetched the page.
- **On a message** (hover): "Add a Reaction" (6 quick emojis 👍 ❤️ 🤣 😯 😅 🙏 and "+" for the
  full picker) and ⋮ with, for my own: Edit, Forward, Send Again (failed email), Pin, Bookmark,
  Copy Text, Copy Message Link, Delete (red). On someone else's note: Reply. "View Reactions"
  when it has some; "Mark as Read" on one that notified me.
- **Edit**: the body turns into a box ("Press ESC to cancel, CMD-Enter to save"); saved, it shows
  "(edited)".
- **Delete**: dialog "Delete Message / Are you sure you want to permanently delete this
  message?" with the message quoted, "Delete" (red) and "Discard". The message disappears.
- **Pin**: toast "Message pinned" with Undo; a pin icon appears in the top bar.
- **Bookmark**: a bookmark mark left of the message; the list of bookmarks is in Discuss.

## What the original's code does

- `mail/controllers/thread.py:mail_message_post` → `mail_thread.py:message_post`:
  `message_type 'comment'`; `subtype_xmlid` `mail.mt_comment` (1) for Send message,
  `mail.mt_note` (2) for Log note; `subject` = `_message_compute_subject()` = the record's display
  name shortened to 100 characters with "..."; `parent_id` = `_message_compute_parent_id` (the
  newest comment or email, else the newest message but `user_notification`; our
  `post_parent`); `record_company_id` = the author's company (`_get_message_create_valid_field_names`
  path; the to-do has none); `email_add_signature` true; author and `email_from` from
  `_message_compute_author`; `message_id` from `generate_tracking_message_id(<res_id>-project.task)`.
- `partner_ids` = the mentioned partners (and extra "To" recipients); they go to
  `mail_message_res_partner_rel`. Mentioned people are **not** made followers.
- `mail_thread.py:_notify_thread` → `_notify_get_recipients` → `mail_followers.py:_get_recipient_data`:
  recipients = followers whose subtypes include the message's subtype (for an internal subtype
  such as Notes, only followers who are internal users) plus `partner_ids`, minus the author.
  Each gets a `mail_notification` whose `notification_type` is the user's
  `res_users.notification_type` ('email' for every demo user; partners without a user: email);
  email ones also get a `mail_mail` (Odoo's queue) and are marked read at once.
- The body is built in the browser (`mail/static/src/utils/common/format.js:prettifyMessageText`,
  `prettifyMessageContent`, `generateMentionsLinks`, `linkify`, emoji substitution) and
  sanitised on the server (`fields.Html`).
- `mail_thread.py:_message_update_content` (edit and delete; refuses tracking messages and any
  type but `comment`, `_check_can_update_message_content`): a new body gets
  `<span class="o-mail-Message-edited" data-o-datetime="<now UTC>"></span>` appended inside its
  last `<p>`/`<div>`; `partner_ids`, when sent, replace the mention list (no new notification).
  Delete = `body ""`, `attachment_ids []`: the attachments are deleted, the link previews too
  (`_clean_empty_message`), and the body ends up as the edited span alone; the row,
  its notifications and its recipients stay.
- `mail_thread.py:set_message_pin`: raw SQL `UPDATE mail_message SET pinned_at = now()` (or NULL)
  "because write would change write_date".
- `mail_message.py:_message_reaction(content, action)`: insert or delete a
  `mail_message_reaction` (message, my partner, the emoji).
- Bookmarks: `mail_message.py:add_bookmark` / `remove_bookmark` on
  `mail_message_res_partner_bookmarked_rel`.
- `static/src/core/common/message_model.js:editable/deletable`: type `comment`, not empty, and I
  am the author **or an admin**.

## What the database shows

Send message (12:09:43), body typed `Hello <b>team</b> & see https://example.com @Monica Light
thanks :)`:

| column | 5177 |
|---|---|
| message_type, subtype_id | 'comment', 1 |
| body | `<p>Hello &lt;b&gt;team&lt;/b&gt; &amp; see <a target="_blank" rel="noreferrer noopener" href="https://example.com/">https://example.com</a> <a href="/odoo/res.partner/7" class="o_mail_redirect" data-oe-id="7" data-oe-model="res.partner" target="_blank">@Monica Light</a> thanks 😊</p>` |
| subject | 'Analyst3: chatter test' (the to-do's title) |
| is_internal | NULL |
| parent_id | 5175 ("Task Created": no comment yet, newest non-notice) |
| record_company_id | 1 |
| email_add_signature | true |
| email_layout_xmlid | NULL |
| message_id | `<954714935210588.1795867783.455366134643555-openerp-195-project.task@e17464b76795>` |
| author_id, email_from, reply_to | 3, `"Mitchell Admin" <admin@example.com>` (both) |
| date | 12:09:43 (seconds) |
| outgoing_email_to, incoming_email_cc, reply_to_force_new, mail_server_id, pinned_at | NULL |

- `mail_message_res_partner_rel`: (5177, 7): Monica only (mentioned). Marc is notified as a
  follower but not listed.
- `mail_notification` 287 (Marc, follower) and 288 (Monica, mention): `author_id 3`,
  `notification_type 'email'`, `mail_email_address`, status `exception` / `mail_smtp` (no SMTP),
  `is_read true`, `read_date` now, `mail_mail_id` 269 / 270. No notification for me.
- `mail_mail` 269, 270 (state exception, `is_notification`, `auto_delete`, headers
  `{'X-Odoo-Objects': 'project.task-195'}`): Odoo's email queue; never ours (Q1).
- `mail_link_preview` 1 (`https://example.com/`, "Example Domain") and `mail_message_link_preview`
  (5177 → 1): Odoo fetched the URL from its server.
- No follower added for Monica; `project_task` untouched (write_date unchanged).

Log note (12:10:04), `Internal: check with @Monica Light` Shift+Enter `second line`:

| column | 5178 |
|---|---|
| message_type, subtype_id | 'comment', **2** |
| body | `<p>Internal: check with <a href="/odoo/res.partner/7" class="o_mail_redirect" data-oe-id="7" data-oe-model="res.partner" target="_blank">@Monica Light</a> <br>second line</p>` |
| is_internal | **NULL** (the subtype makes it internal, not this flag) |
| subject | 'Analyst3: chatter test' |
| parent_id | 5177 (the newest comment) |
| record_company_id, email_add_signature, message_id | 1, true, `<…-openerp-195-project.task@…>`: same as a message |

- Notifications 289 (Marc: he follows Notes, which I had ticked for him) and 290 (Monica:
  mentioned); recipient rel (5178, 7).
- Default followers follow Messages only (`mail_message_subtype.default`: only 1), so an
  ordinary note notifies only the people mentioned in it.

Reaction 👍 on 5178: `mail_message_reaction` 3 (message 5178, partner 3, content '👍').
Bookmark: `mail_message_res_partner_bookmarked_rel` (5178, 3). Pin: `pinned_at '2026-11-28
12:10:26'` on 5178; no message posted; `write_date` not changed by the pin.

Edit of 5178 (12:11:04): body `<p>Internal: check with  <a …>@Monica Light</a> <br>second line
(edited)<span class="o-mail-Message-edited" data-o-datetime="2026-11-28 12:11:04"></span></p>`,
`write_date` 12:11:04.85, `write_uid` 2; no new notification, no new message.

Delete of 5177 (12:11:16): body `<span class="o-mail-Message-edited" data-o-datetime="2026-11-28
12:11:16"></span>`, `write_date` now; link preview row gone; notifications 287/288 and the
recipient row stay; message type, subtype and parent unchanged.

### Odoo's own inbox notification (checked 2026-11-28 13:47-13:49)

Marc's preference set to "In Odoo" (Settings → Users → Marc Demo → Preferences), Marc added as a
follower of to-do 195, then Send message "Analyst3: inbox check for Marc" (message 5208):
`mail_notification` 301 = `author_id 3, mail_message_id 5208, res_partner_id 6,
notification_type 'inbox', notification_status 'sent'`, and **`is_read` NULL**, `read_date`,
`mail_mail_id`, `mail_email_address`, `failure_type`, `failure_reason` NULL; no `mail_mail`
for Marc. Code: `mail_thread.py:_notify_thread_by_inbox` creates exactly those five values.
Ours (300 for 5207) is the same except `is_read false`: both count as unread
(`res_partner.py:_get_needaction_count`: `is_read = false OR NULL`), but to match, ours must
leave `is_read` unset. (Odoo's composer also put Monica, mentioned earlier, in "To:" by itself, so
5208 emailed her too: notification 302, `mail_mail` 277; our Send message has no "To" box, Q-C2.)
The envelope beside the time: `message.xml` (`mail.Message.notification`) shows it when the
message has notifications the web client keeps (`mail_notification.py:_filtered_for_web_client`:
failures, customers, or a subtype with `track_recipients`, true for Messages and Notes): grey
`mail` for sent ones, red `cancel` for failures. So Odoo shows the same grey envelope on its own
message to an inbox follower, and on a note only when the note notified someone. Afterwards Marc
was removed as a follower and his preference set back to "By Emails".

### Mark as read / unread (studied 2026-11-28, 13:12-13:16, for Q-C9)

Code:
- `mail/models/mail_message.py:set_message_done` (Mark as Read, and opening a notification
  from the systray): my `mail_notification` rows on the messages with `is_read = false`, **any
  `notification_type`** → `is_read = true`; `mail_notification.py:write` adds `read_date = now`
  whenever `is_read` is set true. Then a bus frame `mail.message/mark_as_read`.
- `mail_message.py:mark_as_unread`: my rows on the messages **with `notification_type =
  'inbox'`** → `is_read = false, read_date = False`; a bus frame `mail.message/mark_as_unread`.
  Email notifications (written `is_read true` at sending) are never set back to unread.
- `mail_message.py:mark_all_as_read`: every unread notification of mine → read.
- Where it shows: `static/src/core/common/message_actions.js` "mark-as-read" when
  `message.needaction`, "mark-as-unread" when `message_model.js:canMarkAsUnread` (not empty, not
  needaction, not a channel, **my own notification on it is 'inbox'**). The systray's
  Notifications tab exists only for users whose preference is "In Odoo"
  (`core/public_web/messaging_menu/messaging_menu_model.js:notificationTab`); the counter is
  `res_partner.py:_get_needaction_count`, every notification of mine with `is_read` false or
  NULL, whatever its type.
- Not touched by either: `mail_message` (no `write_date` change), `res_users`,
  `discuss_channel_member` (that is the channels' own "seen" pointer).

UI and database, as Mitchell (whose preference is "By Emails", so he has no Notifications tab):
- To see the tab, his preference was switched to "In Odoo" (My Preferences → Notification) and
  back afterwards (`res_users.notification_type` 2: email → inbox 13:13:24 → email 13:15:47).
- Notification 272 (message 5029, the "You have been assigned to Order printer toner" notice
  nodo-4 wrote on to-do 140, inbox, unread): systray → Notifications → click the item (it opens
  the to-do; there is no per-item button). Before: `is_read f`, `read_date` NULL. After:
  `is_read t`, `read_date 2026-11-28 13:14:00` (whole seconds); `mail_message` 5029 unchanged
  (`write_date` 08:57:08); one `bus_bus` row 437 `mail.message/mark_as_read` `{message_ids:
  [5029], needaction_inbox_counter: 0}` on channel `["odoo","res.users",2]`; nothing in
  `discuss_channel_member`. (`bus_bus` is Odoo's live channel; we write none.)
- **Mark as Unread could not be done in the UI as Mitchell alone**: it needs a chatter message
  that notified him in his inbox, written by someone else. 5029 is a `user_notification`, which no
  chatter shows; a self-mention (note 5194 "Analyst3: self-mention @Mitchell Admin" on 195)
  lists him as a recipient but creates **no** notification (the author is skipped:
  `mail_thread.py:_notify_get_recipients`, `notify_author_mention` is only set for
  `message_notify` and templates). The write is taken from the code above; to watch it, the
  user signs in as Marc in a second window and mentions Mitchell.

## Anti-patterns

- **Email as a side effect of chatting.** Every message and note to a follower or mention
  queues an email (`mail_mail`) because the users' preference is "email"; here they all fail.
  Q1 (chunk 01) took assignment notices to Odoo's inbox only. **Q-C1 (answered 2026-11-28):
  the same for everything the chatter sends**: messages, notes, mentions and follower invites
  write an inbox `notification` and never a `mail_mail` row, whatever the person's email
  setting.
- **Admins edit and delete other people's messages.** Ours: the author only, administrators
  included (Q-C6, answered).
- **A server fetching any URL someone types** (link previews): outward requests from the
  server for every link. Ours: links are clickable, no preview card (Q-C2).
- **The "To:" line, Cc and the full composer are an email client** inside a to-do. Ours
  (Q-C2, answered): Send message goes to the followers and the people mentioned, shown as "To:
  N followers"; no "Followers only" box, no Cc, no full composer, no templates, no "Send later",
  no Forward or Send Again, no link preview cards, no `#` or `:` shortcuts.
- **Anyone in the address book can be mentioned or made a follower** of a private to-do. Ours
  (Q-C3, answered): colleagues only: active internal users with the To-do group, the
  `is_regular` check sign-in uses (`table/odoo_user.yaml`). Monica Light, mentioned in the
  study above, lacks the To-do group, so ours refuses her; the scenarios mention Sam Newman.
- Not anti-patterns, kept: the two buttons and their words, Enter for a new line and Cmd/Ctrl+
  Enter to send, the reactions, pin, bookmark, edit and delete with its confirmation.

## Our design

Helpers in `lib/odoo_mail.rhai` (pure; rows in, maps out; names binding):

- `html_body(text, mentions)`: the stored body for typed text. `mentions` is a list of
  `#{ partner_id, name }`. Escape the text (`escape`), then each `@<name>` of a mentioned partner
  becomes `<a href="/odoo/res.partner/<id>" class="o_mail_redirect" data-oe-id="<id>"
  data-oe-model="res.partner" target="_blank">@<escaped name></a>`, each `http(s)://…` run
  becomes `<a target="_blank" rel="noreferrer noopener" href="<url>">url</a>` (Odoo writes the
  href normalised with a "/" after a bare host: `https://example.com/`), each newline becomes
  `<br>`, and the whole is wrapped in `<p>…</p>`. Emoji are plain characters: the composer
  substitutes ":)" itself.
- `comment(task, author, body, note, parent_id, at)`: the `message` map: `model 'project.task'`,
  `res_id`, `message_type 'comment'`, `subtype_id` 1 or 2 (note), `subject` = the title cut to
  100 characters ("..." as Odoo's `textwrap.shorten`), `body`, `parent_id`, `record_company_id`
  author's company, `email_add_signature true`, `message_id(res_id)`, `email_from`/`reply_to`,
  `date seconds(at)`. `is_internal` left NULL for both kinds.
- `edited_span(at)`: `<span class="o-mail-Message-edited" data-o-datetime="YYYY-MM-DD HH:MM:SS"></span>`.
- `inbox_notification(message_id, recipient, author)` (exists): reused per recipient. It must
  write only `author_id`, `mail_message_id`, `res_partner_id`, `notification_type 'inbox'`,
  `notification_status 'sent'`: drop `is_read: false` (Odoo leaves it NULL; checked on 5208).

Actions (`kind: script`, `table: todo` row actions unless noted, each `atomic: true`, each
refusing a to-do I am not on with "You are not on this to-do" and a project task with the
existing hook):

| action | args | writes |
|---|---|---|
| `post_message` | `body` (text, required: "Write a message first"), `note` (bool, default false), `mention_ids` (partner ids that appear as `@Name` in the text) | one `message` (`comment(...)`, parent from `post_parent` over the to-do's messages); `message_partner` per mentioned partner; one `notification` per recipient (followers subscribed to subtype 1, or for a note to subtype 2 and internal, plus the mentioned, minus me, each once), inbox only, never a `mail_mail` row (Q-C1). Refuses a mention of someone who isn't a colleague: active, `share = false` and `is_regular` (read from `odoo_user`), "<name> can't be mentioned" (Q-C3). Returns `#{ id }` |
| `edit_message` | `message_id`, `body`, `mention_ids` | refuses unless the message is on this to-do; a tracking or system message: "Only messages and notes can be edited"; not mine (`author_id` = my partner), also for an administrator: "You can only edit your own messages" (Q-C6); empty body: "Write a message first" (deleting is its own action); `body = html_body(...)` with `edited_span(now)` inside the closing `</p>`; replaces its `message_partner` rows with the new mentions; no notification |
| `delete_message` | `message_id` | same checks ("You can only delete your own messages"); `body = edited_span(now)` (as Odoo leaves it); deletes its `message_attachment` links and those `attachment` rows (`attachments.md`); keeps notifications and recipients |
| `pin_message` / `unpin_message` | `message_id` | `pinned_at = now` (seconds) / NULL; **no** `write_date`/`write_uid` change (the `message` normalise hook must skip an update that only touches `pinned_at`). Any assignee may pin any message of the to-do (Odoo: anyone who can write the to-do) |
| `react` | `message_id`, `content` (one emoji) | toggles my `reaction` row (insert, or delete when I already reacted with it) |
| `toggle_bookmark` | `message_id` | insert or delete my `bookmark` row |
| `mark_read` | `message_id` | my **unread** `notification` rows on it (any `notification_type`): `is_read true`, `read_date now` (whole seconds); nothing when none. Returns `#{ marked }` |
| `mark_unread` | `message_id` | my `notification` rows on it **with `notification_type = 'inbox'` only**: `is_read false`, `read_date` NULL; an email notification stays read; nothing else is written. Returns `#{ marked }` (Q-C9; "Mark as read / unread" below) |

API: these actions as row actions of `todos` (`post_message`, `edit_message`, `delete_message`,
`pin_message`, `unpin_message`, `react`, `toggle_bookmark`, `mark_read`, `mark_unread`); the composer's mention
list reads `people` (it already exists) with `partner_id` and `is_regular` added to its
columns (table `person` gets the `is_regular` `expr:` of `odoo_user`), showing colleagues only
(Q-C3).

Web (wireframes `mockups/chatter-panel.html`, `chatter-phone.html`): `Composer` with the two
modes; "To: N followers" shown as a read-only line on Send message (hover lists them; Q-C2); `@` list from `people`; emoji button (a small picker,
the 6 quick reactions first); Enter new line, Cmd/Ctrl+Enter send, Esc closes. Message ⋮:
Edit, Pin/Unpin, Bookmark, Copy Text, Copy Link, Delete (own); Reply on others' notes (opens
Log note with "@Author " inserted). Delete asks with Odoo's wording.

## How the rest is checked

- The rows: `tests/scenarios/chatter.yaml` (below).
- That Odoo shows ours as its own: post a message, a note with a mention, edit, pin, react,
  delete from nodo-4 on to-do 195, then open it in the Odoo tab: same bubbles, "(edited)",
  pin icon, reaction chip, the deleted one gone; Monica's Odoo inbox (a second window signed in
  by the user as Monica) lists the mention.
- Access: Marc can't post on Mitchell's to-do 195 (`tests/access/board_actions.yaml`).

## Scenario

`tests/scenarios/chatter.yaml`: `send-and-log` (steps: Mitchell sends a message mentioning
Monica; Mitchell logs a note; Mitchell edits it; Mitchell pins, reacts and bookmarks; Mitchell
deletes the message), what-ifs `empty-message`, `mention-portal-user`, `edit-someone-elses`,
`edit-tracking`, `not-mine`, `react-twice`.
