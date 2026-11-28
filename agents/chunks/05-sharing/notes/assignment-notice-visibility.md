# Does the colleague find out they were given a to-do?

Studied 2026-11-28 as Mitchell, on the notice nodo-4 wrote when Marc shared to-do 140 with him
(message 5029, inbox notification 272). Screens: `shots/04-history-with-inbox-pref.png`,
`shots/05-notifications-all.png`, `shots/06-assignment-notice-opened.png`.

## What Vantage already does

Nothing to build for the rows: nodo-4 writes the notice as Odoo does, inbox only (chunk 01 Q1,
chunk 03 Q-C1). This note is about who sees it.

## What the user sees (Odoo)

- With the preference "In Odoo": Discuss → **Notifications** (and the systray's Notifications
  tab) lists "★★ Order printer toner (2 boxes)" / "Marc Demo: Dear Mitchell Admin, You have been
  assigned…"; clicking opens the task. Our row renders exactly like Odoo's own.
- With the preference "By Emails" (Mitchell, Marc, Monica, Joel: everybody here): there is **no
  Notifications tab** at all (`mail/static/src/core/public_web/messaging_menu/messaging_menu_model.js:notificationTab`
  returns nothing unless `notification_type === "inbox"`). Odoo would have emailed them instead;
  nodo-4 sends no email, so they only see the systray's unread counter go up
  (`res_partner.py:_get_needaction_count` counts every unread notification).
- To see it, Mitchell's preference was switched to "In Odoo" and back to "By Emails" (checked
  in the database: `res_users.notification_type` 2 = `email`).

## Gap

A colleague with the default preference is not told by nodo-4 that a to-do was shared with
them: it just appears in their Inbox column (live, chunk 01). Odoo tells them by email.

## Options (Q-S2)

- A (recommended, ours): on the nodo-4 board, a card I was assigned to by someone else and
  haven't opened yet shows a small "New · shared by Marc Demo" mark; opening it marks the notice
  read (`mark_read` on that inbox notification, chunk 03). Data: my unread inbox notification on
  the to-do's `user_notification` message. No new rows, nothing Odoo doesn't write.
- B: leave it: the card in my Inbox column is the notice; users who want Odoo's Notifications tab
  switch their preference to "In Odoo".
- C: send the email Odoo would send: against chunk 01 Q1 / chunk 03 Q-C1 (no email), needs a
  mail server; not recommended.

## Scenario

None until Q-S2 is answered (A would add a `mark_read` call on opening, already covered by
`chatter_inbox.yaml`; the mark itself is display).
