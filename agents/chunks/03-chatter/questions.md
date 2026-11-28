# 03 chatter: questions

## Open

(none; the questions as asked are kept below for reference)

## Asked

Each with the Odoo screen to open first (tab 0, signed in as Mitchell Admin). To-do 195
"Analyst3: chatter test" has a deleted message, a pinned and edited note with a 👍, a note with
a text file, and Mitchell as its only follower.

- **Q-C1 (send-and-log, who gets an email)**: screen http://localhost:8070/odoo/to-do/195, click
  "Send message" and hover the "1 Follower" chip (it lists whoever follows besides you). In Odoo,
  every message, every note that mentions someone, and every "added as a follower" notice goes to
  each person as an email when their preference is "Handle by Emails" (all of your users
  today); the red ✕ beside each message is those emails failing. For assignments you chose
  "Odoo's inbox only, no email" (chunk 01, Q1). Recommended: the same for everything the chatter
  sends: the history and Odoo's inbox, never an email. Or should messages (not notes) be
  emailed, which needs a mail server and Odoo's sender running?
- **Q-C2 (send-and-log, the email-client parts)**: same screen, "Send message": the "Followers
  only" box and "Cc" next to "To:", then the expand icon at the bottom right of the box ("Open
  Full Composer": subject, templates, a clock for "Send later"). Also in a message's ⋮: Forward,
  Send Again; the "Example Domain" preview card under a link; `#` channel and `:` canned-response
  shortcuts. All of these are about email or Discuss. Recommended: leave them out; ours sends to
  the followers and the people you @mention, with a line "To: 2 followers" so you see who gets
  it. Or do you use any of them on to-dos (which)?
- **Q-C3 (send-and-log + followers, who can be mentioned or added)**: same screen, the person
  icon (top right of the chatter) → "Add Followers", type "a": Odoo offers every contact,
  customers and companies included, and "Create" for a new one; `@` in the message box offers
  the same. A to-do is private, so a customer can't open it, and without email (Q-C1) gets
  nothing. Recommended: only your colleagues (active Odoo users who can use To-do) can be
  mentioned or added as followers. Or keep every contact?
- **Q-C4 (attachments, files)**: same screen, the paperclip: the "Files" box with
  analyst3-notes.txt (hover it: Download, Remove). Odoo keeps the file contents on its server's
  disk, inside Docker's storage for the Odoo container, where nodo-4 can't read or write them;
  and Vantage can't store a file's contents in the database yet either. What we can do now:
  list the files (name, size, who, when) and remove them. Options:
  - **A (recommended for now)**: list and remove only; adding, opening and downloading files
    wait for Vantage (we report the gap).
  - **B**: also open and download Odoo's existing files, by giving nodo-4 read-only access to
    Odoo's file storage (a shared folder or Docker volume in every place nodo-4 runs). Adding
    files still waits.
  - **C (recommended later)**: you switch Odoo to keep new files in the database (Odoo:
    Settings → Technical → System Parameters, `ir_attachment.location` = `db`; the database grows
    by the files' size, 39 MB today). Then nodo-4 can open them, and add files once Vantage can
    write them. Odoo opens such files with no other change.
  Which one?
- **Q-C5 (message-list, where the chatter goes)**: screen http://localhost:8070/odoo/to-do/195
  with the chatter shown (forum button next to the pager), and nodo-4's panel in tab 1
  (http://127.0.0.1:50500/todo/138). Odoo puts the chatter under the form, and beside it only
  on very wide screens (1534 px and up). Recommended for ours: the same forum button (Alt+D) in
  the panel's top bar, remembered, open by default; under the form in the panel; on a window
  1400 px or wider the panel grows and the chatter becomes a column on its right; always under
  the form on a phone. Or always under the form, or behind a tab ("Details / Chatter")?
  (A wireframe follows the answer.)
- **Q-C6 (send-and-log, editing other people's messages)**: same screen, hover the note "Note
  with a file" and open its ⋮: Edit and Delete. Odoo shows them on your own messages, and to
  an administrator (Mitchell is one) on everyone's. An edited note still shows its original
  author. Recommended: everyone, administrators too, can edit and delete only their own
  messages. Or keep the administrators' power?
- **Q-C7 (attachments, removing a file)**: same screen, Files box, Remove on a file. When Odoo
  removes a file it marks it for its clean-up job; nodo-4 can only remove the record, so the
  file's bytes stay on Odoo's disk for good (invisible to everyone). Recommended: allow removing
  from nodo-4 anyway (the disk use is small) and note it. Or refuse it, with "Remove files in
  Odoo for now"?

## Answered

All answered by the user on 2026-11-28, each with the Odoo screen open, as recommended:

- Q-C1: **inbox only, never email**, for messages, notes, mentions and follower invites. No
  `mail_mail` rows; notifications go to Odoo's inbox.
- Q-C2: **leave out the email-client extras** (Followers-only box, Cc, full composer, templates,
  Send later, Forward, Send Again, link preview cards, # and : shortcuts). Show "To: N followers".
- Q-C3: **colleagues only** can be @mentioned or added as followers: active internal users with
  the To-do group (the same `is_regular` check as sign-in).
- Q-C4: **option A**: list files (name, size, who, when) and remove them; adding, opening and
  downloading wait for Vantage. File the gap in FEEDBACK.md (the analyst's proposed text).
  Option C (Odoo keeps new files in the database) stays the recommended later step.
- Q-C5: **under the form, beside it when wide**: a chatter button (Alt+D) in the panel's top bar,
  remembered, open by default; a right-hand column at 1400 px and wider; always under the form
  on a phone.
- Q-C6: **everyone, administrators too, edits and deletes only their own messages.**
- Wireframes approved on 2026-11-28 (mockups/chatter-panel.html, chatter-phone.html, with
  approved PNGs). With it the user asked that forms save explicitly (see agents/README.md
  decisions). The chatter composer already sends only on Send/Log; the follower dialogs save on
  their own buttons.
- Q-C8 (2026-11-28): **Translate: won't** (it would send message text to Google; no key).
- Q-C9 (2026-11-28): **Mark as Unread: build it.** Smiley-to-emoji (":)" → 😊): **won't**
  (not picked).
- Q-C10 (2026-11-28, UX review round 2): **deleted messages are shown like Odoo**: the author,
  the time and "This message has been removed" in italics; no actions menu, no reactions
  (instead of hiding them).
- User's finding while testing (2026-11-28, board, chunk 01/02): after Duplicate on the board or
  list, the copy is lost among the cards. Duplicate from anywhere must **open the copy in the
  panel**, title selected for renaming. Edits follow the explicit-Save rule.
- Q-C7: **removing a file is allowed** from nodo-4; its bytes stay on Odoo's disk (noted).

## Postponed

(none)
