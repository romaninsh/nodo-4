# 03 chatter: features

Odoo screen: http://localhost:8070/odoo/to-do/<id>, the chatter under the form (beside it only on
screens at least 1534 px wide, Odoo's XXL size: `mail/static/src/chatter/web/form_compiler.js`,
`isChatterAside`). Studied 2026-11-28 as Mitchell Admin on to-do 195 "Analyst3: chatter test"
(and the tracking lines of to-do 176). Code: `mail/static/src/chatter/web/chatter.xml`,
`mail/static/src/core/common/*` (composer, message, message_actions.js), `core/web/follower*.js`,
`mail/models/mail_thread.py`, `mail_message.py`, `mail_followers.py`,
`base/models/ir_attachment.py`. Screenshots: `shots/01..23-*.png` (git-ignored).

## What the chatter shows (top to bottom)

- **Toggle**: the forum button right of the breadcrumb (control panel, next to the pager), Alt+D,
  remembered in localStorage `isChatterOpened`, forced on for phones and when coming from the
  activity view (`project_todo/static/src/views/todo_form/todo_form_control_panel.js`).
- **Top bar**: "Send message" (hotkey M), "Log note" (Shift+M), "Activity" (Shift+A, chunk 04);
  right side: search (magnifier), pinned messages (pin, only when one is pinned), attachments
  (paperclip with count), followers (person icon, filled when I follow, with count).
- **Composer** (after Send message or Log note): for a message a "To:" line ("1 Follower" chip
  listing the followers but me on hover, a "Followers only" box to add more recipients, "Cc"),
  my avatar, the text box ("Send a message to all followers and selected contacts…" / "Log an
  internal note…"), emoji button, Send/Log button with "or press CMD+Enter", and Insert Canned
  Response, Attach Files, Open Full Composer.
- **Panels**: "Files" (attachment box), "Pinned Messages", "Planned Activities" (chunk 04),
  "Scheduled Messages", search results.
- **Message list**, newest first, under day separators ("Today", then "Nov 27, 2026").

## Inventory

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Chatter toggle: show/hide, remembered, always on for phones | forum button, Alt+D | todo_form_control_panel.js | (localStorage) | built | (web) | notes/message-list.md; carries chunk 02's row; Q-C5 answered: panel top bar, Alt+D, remembered, open by default; mockups/chatter-panel.html, chatter-phone.html; chatter button + Alt+D, localStorage nodo.chatterOpen, open by default; always on for phones |
| Chatter below the form; beside it on very wide screens | form | form_compiler.js isChatterAside (XXL ≥ 1534 px) | | built | (web) | Q-C5: under the form; a right-hand column from 1400 px; always under on a phone; mockups/chatter-panel.html; under the form; right-hand 400 px column at ≥1400 px (Q-C5) |
| Message list: newest first, day separators, author, time (full date on hover) | thread | mail_message.py:_message_fetch (30 per page, excludes `user_notification`) | mail_message | built | (display) | notes/message-list.md; chatter entity (no user_notification) |
| Load older messages on scroll | thread | _message_fetch(before=) | | built | (display) | notes/message-list.md; window grows by 30 at the list's end |
| Message bubbles: mine green, others' blue, mentioning me orange; notes and system messages without a bubble | message.xml | message_model.js:bubbleColor | | built | (display) | |
| Avatars | message | res.partner avatar_128 (an attachment in the filestore) | ir_attachment | built | (display) | notes/message-list.md: initials, as the board (Odoo's avatar images are files); initials |
| "Task Created" and other system notices (subtype description in bold, then the body) | message | subtype.description | mail_message.subtype_id | built | (display) | notes/message-list.md; subtype_label header |
| Tracking lines "old → new (Label)", posted with "Task done" etc. when the state changed | message | mail_track_mixin, mail_tracking_template | mail_message.body | built | (display) | already written by chunks 01/02; render only |
| Assignment notices and "added as a follower" notices are NOT shown in the chatter | | _message_fetch | message_type user_notification | built | (display) | notes/message-list.md; table chatter_message leaves them out |
| Delivery status icon (red ✕ "Delivery failure" when an email failed) and "Send Again" | message header, ⋮ | mail_notification status | mail_notification | won't | | Q-C1/Q-C2 (user, 2026-11-28): we send no email, so there is no delivery to report; user 2026-11-28 (Q-C1/Q-C2): no email, no icon |
| Edited marker "(edited)" | message | _message_update_content | body span `o-mail-Message-edited` | built | (display) | |
| Empty (deleted) messages are hidden | thread | message_model.js:isEmpty | body | built | (display) | Q-C10: shown as "This message has been removed" (italics, author and time, no actions), as Odoo; delete clears the subject too |
| Send message (comment to followers, "To:" line) | composer | mail_thread.py:message_post, _notify_thread | mail_message, mail_message_res_partner_rel, mail_notification (+ mail_mail in Odoo) | built | chatter.yaml#send-and-log | notes/send-and-log.md; Q-C1: inbox only, no mail_mail; "To: N followers" line (Q-C2); post_message; To: N followers line |
| Extra recipients ("Followers only" box) and Cc on Send message | composer To/Cc | recipients_input.js, partner_cc_ids | mail_message_res_partner_rel / _cc_rel | won't | | Q-C2 (user, 2026-11-28): email-client extra, left out; user 2026-11-28, Q-C2 |
| Suggested recipients from the discussion | composer To | /mail/thread/recipients (reply_discussion) | | won't | | notes/send-and-log.md; user 2026-11-28, Q-C2 |
| Log note (internal) | composer | message_post subtype mail.mt_note | mail_message | built | chatter.yaml#send-and-log | notes/send-and-log.md; post_message note |
| @mentions: suggestion list, notify the mentioned person | composer | suggestion_service.js, partner_ids | mail_message_res_partner_rel, mail_notification | built | chatter.yaml#send-and-log, #mention-non-follower, #mention-portal-user | notes/send-and-log.md; Q-C3: colleagues only (active, internal, `is_regular`); colleagues only (is_regular), picker in the composer |
| #channel mentions, /commands, :canned responses | composer | suggestion_service.js | discuss_channel, mail_canned_response | won't | | Q-C2 (user): Discuss shortcuts, left out; user 2026-11-28, Q-C2 |
| Links turned into links; link preview card | composer / message | prettifyMessageContent, mail_link_preview (Odoo fetches the URL) | mail_link_preview, mail_message_link_preview | partly | chatter.yaml#send-and-log | links become links (html_body); the preview card is won't (Q-C2); links yes (html_body); preview card won't (Q-C2) |
| Emoji picker; ":)" typed becomes 😊 | composer | emoji picker, emoji substitution | body | built | (web) | notes/send-and-log.md; picker built; ":)" → 😊 substitution won't (user, Q-C9) |
| Enter = new line, Cmd/Ctrl+Enter = send; Esc closes | composer | composer.js | | built | (web) | |
| Full composer ("Compose Email": To, Cc, Subject, rich editor, templates, Send later) | expand button | mail.compose.message wizard | mail_compose_message (transient), mail_scheduled_message | won't | | Q-C2 (user): full composer, templates and Send later left out; user 2026-11-28, Q-C2 |
| Scheduled messages ("Send later", list "Scheduled Messages") | full composer clock, chatter panel | mail_scheduled_message.py | mail_scheduled_message | won't | | Q-C2 (user): Send later left out (it also needs Odoo's cron); user 2026-11-28, Q-C2 |
| Edit my own message (Cmd+Enter saves, Esc cancels) | ⋮ Edit | _message_update_content | mail_message.body (+ edited span), message_partner | built | chatter.yaml#send-and-log, #edit-someone-elses, #edit-tracking | notes/send-and-log.md; Odoo lets admins edit anyone's: ours only own, admins included (anti-pattern, Q-C6 answered); edit_message, own only (Q-C6) |
| Delete my own message (confirmation) | ⋮ Delete | _message_update_content(body="", attachment_ids=[]) | body emptied, attachments and link previews removed; row stays | built | chatter.yaml#send-and-log, #delete-someone-elses | notes/send-and-log.md; own only, admins included (Q-C6); delete_message with Odoo's confirmation |
| Reactions (quick 6 + full emoji picker), counts, who reacted | hover, ⋮ View Reactions | mail_message.py:_message_reaction | mail_message_reaction | built | chatter.yaml#send-and-log, #react-twice | notes/send-and-log.md; react; names on hover |
| Reply (on others' notes: quotes the author in a new note) | ⋮ Reply | message_actions.js reply-to | (a new note) | built | | notes/send-and-log.md; opens Log note with @Author |
| Pin / unpin a message; "Pinned Messages" panel | ⋮ Pin, pin icon | mail_thread.py:set_message_pin (SQL, no write_date) | mail_message.pinned_at | built | chatter.yaml#send-and-log | notes/send-and-log.md; pin_message/unpin_message, Pinned Messages panel |
| Bookmark (Odoo 20's star) | ⋮ Bookmark | add_bookmark / remove_bookmark | mail_message_res_partner_bookmarked_rel | built | chatter.yaml#send-and-log | notes/send-and-log.md; the Bookmarks list is in Discuss (around the request); toggle_bookmark |
| Mark as read / unread (messages that notified me) | ⋮ | set_message_done | mail_notification.is_read | built | chatter_inbox.yaml#read-and-unread, #nothing-to-read, #email-notification-stays-read | Q-C9: mark_read / mark_unread on my inbox notifications only (notification_type 'inbox'; email ones stay read); Mark as Unread shown only with an inbox notification; new notifications leave is_read empty, as Odoo |
| Copy Text, Copy Message Link | ⋮ | client | | built | (web) | link = our /todo/<id>#message-<id>; link opens /todo/<id>#message-<id> |
| Forward (email) | ⋮ Forward | message_actions_patch.js | | won't | | recommend leave out (email); user 2026-11-28, Q-C2 |
| Translate a message | ⋮ Translate | mail_message_translation (Google API key) | | won't |  | user 2026-11-28, Q-C8: would send message text to Google; no key |
| Search in messages, filter All / Messages / Notes / Activities / Changes | magnifier | _message_fetch(search_term, search_filter) | mail_message.body | built | | notes/message-list.md; server filter body like (case-insensitive) + kind |
| Followers: count, list, me first ("Follow"/"Unfollow") | person icon | follower_list.js | mail_followers | built | | notes/followers.md; FollowerMenu |
| Follow / unfollow myself | dropdown | message_subscribe / message_unsubscribe | mail_followers, _subtype_rel | built | chatter.yaml#followers, #already-following | notes/followers.md |
| Add followers (dialog: contacts, "Notify Recipients" with a message) | dropdown "Add Followers" | mail_followers_edit wizard | mail_followers, _subtype_rel, mail_message (user_notification) + notification | built | chatter.yaml#followers, #add-portal-user, #add-existing-follower | notes/followers.md; Q-C3: colleagues only, no "Create" contact; add_followers, colleagues only |
| Remove a follower | follower × | message_unsubscribe | mail_followers (deleted) | built | chatter.yaml#followers | notes/followers.md |
| Edit a follower's notification preferences (subtypes dialog, "All Notifications") | follower pencil, my bell | follower_subtype_dialog.js, message_subscribe(subtype_ids) | mail_followers_mail_message_subtype_rel | built | chatter.yaml#followers, #no-subtypes-left, #unknown-subtype | notes/followers.md; set_follower_subtypes |
| Attachments box: thumbnails / previews, name, size, Download, Remove, "Attach files", "Select files" (bulk delete) | paperclip | attachment_list.js, ir_attachment | ir_attachment | built | chatter.yaml#files | notes/attachments.md; the list, Remove and Select files are built; thumbnails, Download and "Attach files" are postponed (files rule, 2026-11-28); Q-C4 option A: name, size, who, when, Remove; no Download, open or "Attach files" (postponed rows below); list + Remove + Select files (Q-C4 A); no thumbnails, Download or Attach |
| Upload from the paperclip, the composer, drag and drop, paste | paperclip, composer, dropzone | /mail/attachment/upload, _file_write | ir_attachment (+ filestore file), message_attachment_rel | postponed | | anything to do with files is postponed for now (the user's standing rule, 2026-11-28, agents/README.md); was: no upload; Vantage can't write file contents (FEEDBACK.md, Q-C4 option A); the Files box says "Add and open files in Odoo for now." |
| Preview (image viewer, PDF/text viewer) and download | attachment click / download | /web/content, /web/image | filestore | postponed | | files are postponed for now (the user's standing rule, 2026-11-28); was: no preview or download; the files' bytes are in Odoo's filestore (FEEDBACK.md, Q-C4) |
| Delete an attachment (confirmation) | Remove | ir_attachment.unlink (+ filestore GC checklist) | ir_attachment | built | chatter.yaml#files, #file-of-another-todo | notes/attachments.md; allowed; the file's bytes stay on Odoo's disk (Q-C7 answered); delete_attachment |
| Download all files of a message (zip) | ⋮ Download Files | /mail/attachment/zip | | postponed | | files are postponed for now (the user's standing rule, 2026-11-28); no zip download (Q-C4) |
| Set an attached image as the card cover | attachment | displayed_image_id | project_task.displayed_image_id | postponed | | files are postponed for now (the user's standing rule, 2026-11-28; chunk 10's cover image); delete_attachment already clears the cover when its file goes |
| Activity button and "Planned Activities" in the chatter | Activity | mail.activity | mail_activity | partly | | gap: chunk 04; the Activity button is shown disabled (hidden on narrow screens) |
| Live updates: new messages, followers and files appear without reload | | bus | | built | (web) | NOTIFY triggers on 7 chatter tables |

Status counts (updated 2026-11-28 for the user's files rule): 47 rows: 33 built, 2 partly
(link preview cards won't; Activity in chunk 04), 4 postponed (upload, preview/download, zip,
card cover from an attachment: anything to do with files is postponed for now, agents/README.md),
8 won't (the user: Q-C1/Q-C2 email-client
extras, Q-C8 Translate, Q-C9 smiley substitution). Q-C1..Q-C10 answered (questions.md).
"Mark as todo" (older Odoo's star) does not exist in Odoo 20: Bookmark replaced it, so there is
nothing to list.
