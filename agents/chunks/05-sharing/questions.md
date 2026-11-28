# Chunk 05 sharing: questions

Study records: to-do 210 "Analyst5: shared from This Week" (Marc only; Mitchell follows),
211 and 212 "Analyst5: multi-edit one/two" (Mitchell + Marc). Screens in `shots/` (git-ignored).

## Open

- **Q-S1 (follower-visibility: what a follower who isn't on the to-do sees)**: screen
  http://localhost:8070/odoo/to-do/210 in tab 0 (Mitchell was removed from it but still
  follows it; `shots/01-follower-only-opens.png`). In Odoo the to-do isn't on his board, but by
  a link or a notification he can open it, read it and its messages, post in the chatter, and,
  because he is a Project user, even change it (he saved a star; `shots/02-follower-edit-saved.png`).
  In nodo-4 a follower sees nothing. Recommended: **A**, a follower can open it by link
  **read-only** ("You follow this to-do but aren't on it. Only its assignees can change it."),
  and may also send messages and notes, as in Odoo. Or **A without posting** (read only), **B**
  Odoo's full behaviour (Project users who follow can edit), or **C** keep it as now (only
  assignees, ever)?
- **Q-S2 (assignment-notice-visibility: does a colleague find out?)**: screen: Odoo's systray
  Messages icon in tab 0. Odoo tells a new assignee by email (everyone here has the "By Emails"
  preference); nodo-4 never emails (your chunk 01/03 decision) and writes Odoo's inbox notice,
  but people with "By Emails" have no Notifications tab, so they only see a counter go up
  (`shots/04`, `05`: it shows only after switching to "In Odoo"). Recommended: **A**, on the
  nodo-4 board a card shared with me that I haven't opened shows "New · shared by Marc Demo"
  until I open it (that also marks Odoo's notice read). Or **B** leave it: the card appearing
  in my Inbox column is the notice?

Not asked (decided by binding rules, written in the notes):
- Assignees are colleagues only (Monica Light, without the To-do app, can't be assigned):
  README "colleagues only", chunk 03 Q-C3 → notes/colleagues-only-assignees.md.
- The list's Assignees cell saves on its own ✓ / Enter, never on leaving the row (forms save
  explicitly) → notes/list-assignees-edit.md.
- Marc's own view of his inbox in Odoo was not checked (it needs a second window as Marc); the
  same notice row was checked in Mitchell's Notifications and renders as Odoo's. Ask for a Marc
  window only if Q-S2 is answered A and we want to see his side.

## Answered

Answered by the user on 2026-11-28, with the Odoo screen open, as recommended:

- Q-S1: **A**. A follower who isn't an assignee can open the to-do by link **read-only** ("You
  follow this to-do but aren't on it. Only its assignees can change it.") and **can post
  messages and notes** in its chatter. Only assignees change it; it never appears on the
  follower's board.
- Q-S2: **A**. A card shared with me that I haven't opened shows **"New · shared by <name>"**
  until I open it; opening it also marks Odoo's inbox notice read.

## Postponed

- Avatar photos on cards and in the list: files are postponed (binding rule).
