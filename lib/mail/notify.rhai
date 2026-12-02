// Inbox notices, as Odoo's message_notify / _notify_thread write them for internal users:
// the message, a message_partner row per recipient and an inbox notification (never an email,
// Q1). Writers take table handles and a message row that already names its model, so Project
// and CRM notify as the to-dos do (architecture review #4).
import "odoo_mail" as m;

// Inserts `msg` and notifies `users` (rows with `partner_id`: person rows, or
// #{ partner_id }) in order: each gets its message_partner row, then its inbox notification.
// Returns the message id. The "assigned to you" notices of to-dos, tasks and activities.
fn notify_inbox(messages, message_partners, notifications, msg, users, author) {
    let mid = messages.insert(msg);
    for u in users {
        message_partners.insert(#{ mail_message_id: mid, res_partner_id: u.partner_id });
        notifications.insert(m::inbox_notification(mid, u, author));
    }
    mid
}

// Inbox notifications of message `mid` for `partner_ids` (no message_partner rows): the
// followers told of a posted message (mail/followers.rhai subtype_recipients).
fn inbox(notifications, mid, partner_ids, author) {
    for pid in partner_ids { notifications.insert(m::inbox_notification(mid, #{ partner_id: pid }, author)); }
}
