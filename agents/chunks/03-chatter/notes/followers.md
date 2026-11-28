# Followers: follow, unfollow, add, remove, notification preferences

Studied 2026-11-28 as Mitchell Admin on to-do 195 "Analyst3: chatter test": added Marc with
"Notify Recipients" and a message, ticked Notes and Task Done for him, removed him, unfollowed
and followed again. Rows diffed after each step. Screenshots `shots/03`, `04`-`07`, `20`.

## What Vantage already does

- Tables `follower` (mail_followers) and `follower_subtype` (its subtype link table) exist with
  row rules and `normalise` hooks (`table/follower.yaml`, `follower_subtype.yaml`); the chunk 01
  helper rule "follow, skipped when already following" exists in the board actions.
- One change = the follower row, its subtype rows and an optional notice together: `atomic: true`.
- The picker of people: the `people` API entity (internal users).

## What the user sees

- The person icon at the right of the chatter's top bar, with the follower count (filled icon
  when I follow). Its menu:
  - when I follow: "Unfollow" (red) with a bell "Edit Notification Preferences" (my subtypes);
    when I don't: "Follow" (green);
  - "Add Followers";
  - then every other follower: avatar, name (a link to the contact), a pencil "Edit
    Notification Preferences" and × "Remove this follower". I am not listed by name.
- **Add Followers** opens "Add followers to this document": "Followers" (a contact picker:
  every contact, with email, plus "Create "<text>"", "Create and edit...", "Search more..."),
  "Notify Recipients" (a switch, off by default; on, it shows an "Extra Comments ..." editor),
  "Add Followers" and "Discard". Toast "Followers added".
- **Notification Preferences** dialog: one checkbox per subtype in this order: Messages,
  Important Notification, Notes, Activities, Stage Changed, Task In Progress, Changes Requested,
  Task Approved, Task Cancelled, Task Done, Task Waiting; then "All Notifications" (ticks or
  clears all, shows "−" when some); "Update" and "Discard". Unticking everything and Update
  removes the follower.
- Removing a follower or unfollowing takes effect at once, without a confirmation.

## What the original's code does

- `mail/models/mail_thread.py:message_subscribe(partner_ids, subtype_ids=None)` →
  `mail_followers.py:_insert_followers`: a new follower gets the **default subtypes**
  (`mail_message_subtype.default = true` for `res_model` NULL or 'project.task'; internal ones
  only for internal users): here only 1 "Messages". With `subtype_ids` given (the dialog), the
  follower's subtype rows are replaced by exactly that set, and the follower row is written
  (`write_uid`, `write_date`).
- `message_unsubscribe(partner_ids)`: deletes the follower rows (their subtype rows go by
  `ON DELETE CASCADE`). Used by Unfollow, × and an empty preferences dialog
  (`static/src/core/web/follower_subtype_dialog.js:updateSubscription`).
- `wizard/mail_followers_edit.py:edit_followers` ("Add Followers"): subscribes the partners;
  refuses when the current user has no email ("Unable to post message, please configure the
  sender's email address."); with Notify: `message_notify` with subject "You’ve been added as a
  follower of <title>" (typographic ’), body = the Extra Comments HTML, `email_layout_xmlid
  'mail.mail_notification_invite'`, `email_add_signature false`, `reply_to_force_new true`,
  `partner_ids` = the added partners.
- Subtypes offered: `res_model` NULL or 'project.task', `hidden` not true (29 Task Created and 37
  Task Rating are hidden), global ones first, by `sequence`.
- Assignees become followers automatically (chunks 01/02); removed assignees stay followers.

## What the database shows

- Add Marc with Notify and "Please follow this one" (12:08:51): `mail_followers` 633 (res_model
  'project.task', res_id 195, partner 6, create/write uid 2, dates now) and its subtype row
  (633, 1). `mail_message` 5176: `user_notification`, subtype 2, `is_internal true`, subject
  `You’ve been added as a follower of Analyst3: chatter test`, body `<div
  data-oe-version="2.0">Please follow this one</div>` (Odoo's editor wrapper), `email_layout_xmlid
  'mail.mail_notification_invite'`, `email_add_signature false`, `reply_to_force_new true`,
  `record_company_id 1`, no parent, `<…-openerp-message-notify@…>`; recipient row (5176, 6);
  `mail_notification` 286 for Marc (email, failed send) and `mail_mail` 268. Plus a
  `mail_followers_edit` row (the wizard's transient record, cleaned by Odoo; not ours to write).
  The notice is not shown in the chatter (`message-list.md`).
- Preferences for Marc: Messages + Notes + Task Done (12:09:16): subtype rows (633, 1), (633, 2),
  (633, 35); follower 633 `write_date` 12:09:16. No message.
- × on Marc (12:12:27): follower 633 and its subtype rows deleted. No message.
- Unfollow (me, 12:12:35): follower 632 deleted. Follow (12:12:46): a **new** row 634 (partner 3,
  subtype 1), not the old id.
- The to-do row is never touched.

## Anti-patterns

- **Any contact can be added as a follower** (customers, companies, or a new contact created from
  the picker), although a to-do is private: a follower who isn't an assignee can't open it in
  our app, and in Odoo only internal users get the inbox; others only get email (which we don't
  send, Q1). Ours (Q-C3, answered 2026-11-28): colleagues only: active internal users with
  the To-do group (`share = false`, `is_regular`, the sign-in check), picked from `people`; no
  "Create" contact.
- **"Create" a contact from the follower picker**: a new partner from a to-do's side menu. Ours:
  none (contact management is around the request).
- **The invite message is required to be HTML from an editor** (`data-oe-version` wrapper) for
  one line of text. Ours: a plain text box; we write `<div data-oe-version="2.0">…</div>` around
  the escaped text so Odoo's inbox shows it as its own.

## Our design

Helpers in `lib/odoo_mail.rhai` (names binding; `follow` exists in the board actions' code
path; move it here if it isn't already):

- `follower_row(task_id, partner_id)` / `default_subtypes()` → `[1]` (read from table `subtype`
  in the action: `default = true`, `res_model` NULL or 'project.task', internal ones only for
  internal users; today that is `[1]`).
- `invite(task_id, title, partners, text, author, at)`: the `user_notification` row above
  (subject `You’ve been added as a follower of <title>` with U+2019, body `<div
  data-oe-version="2.0"><escaped text, newlines as <br>></div>`, layout
  'mail.mail_notification_invite', `email_add_signature false`, `reply_to_force_new true`,
  company, `notify_message_id()`), no parent.

Actions (row actions of `todos`, `kind: script`, `atomic: true`, "You are not on this to-do"
when I am not an assignee):

| action | args | writes |
|---|---|---|
| `follow` | none | my `follower` row + default subtype rows; nothing when I already follow |
| `unfollow` | none | deletes my `follower` row and its `follower_subtype` rows (the table holds no cascade for Vantage; delete them explicitly first) |
| `add_followers` | `user_ids` (required, internal active users), `notify` (bool), `message` (text) | per user not yet following: `follower` + default subtypes; with `notify`: one `invite` message, `message_partner` per added partner, inbox `notification` per partner, never a `mail_mail` row (Q-C1). Refuses anyone who isn't a colleague (portal, inactive, or without `is_regular`): "<name> can't follow this to-do" (Q-C3). Refuses an empty list: "Pick someone to add" |
| `remove_follower` | `follower_id` | deletes that follower of this to-do and its subtype rows. Allowed for any assignee, as Odoo (an assignee removed as a follower stays an assignee) |
| `set_follower_subtypes` | `follower_id`, `subtype_ids` | replaces the follower's `follower_subtype` rows with exactly `subtype_ids` (only offered ones: `subtype` rows not hidden, `res_model` NULL or 'project.task'; else "That notification type isn't available"), writes the follower row (`write_uid`, `write_date`); an empty list removes the follower, as Odoo's dialog does |

Notifications (answered 2026-11-28): a follower who is not an active internal user (a
customer or portal contact Odoo added) gets no `notification` row from `post_message`: the
inbox needs a user and we send no email (Q-C1). Mentions and new followers are colleagues only
anyway (Q-C3).

API: `followers` entity observe `follower` (columns `res_id, partner_id, partner.name`, filter
`res_id`), `follower_subtypes` observe `follower_subtype`, `subtypes` (see `message-list.md`);
the five actions as row actions of `todos`.

Web (wireframe `mockups/chatter-panel.html`, sections 3 and 4): `FollowerMenu` (Odoo's menu and words), `AddFollowersDialog` (colleagues picker, "Notify
Recipients" switch with a text box), `SubtypeDialog` (Odoo's list, "All Notifications",
Update/Discard). Toasts "Followers added".

## How the rest is checked

- Rows: `tests/scenarios/chatter.yaml`, scenario `followers`.
- In Odoo: after nodo-4 adds Marc with a note, ticks Task Done for him and unfollows/follows me,
  the Odoo tab shows the same followers, the same ticks in his preferences, and Marc's Odoo inbox
  has the "added as a follower" notice.
- Access: Marc can't change the followers of Mitchell's to-do (`tests/access/board_actions.yaml`).

## Scenario

`tests/scenarios/chatter.yaml`, scenario `followers`: steps "Mitchell adds Marc and notifies
him", "Mitchell ticks Notes and Task Done for Marc", "Mitchell removes Marc", "Mitchell
unfollows", "Mitchell follows again"; what-ifs `add-portal-user`, `no-subtypes-left`,
`unknown-subtype`, `already-following`.
