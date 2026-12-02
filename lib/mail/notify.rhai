// Notices, as Odoo's message_notify / _notify_thread write them, plus nodo's event (P01): the
// message, a message_partner row per addressed recipient, a notification row per recipient,
// and ALWAYS one `notify` event in nodo's outbox (lib/outbox.rhai) for the processor that
// delivers it (the user, Q-B2, 2026-12-02). Nothing is sent here and no mail_mail row is ever
// written: email is never in the critical path of a save.
//
// The notification row follows Odoo's own rule, the recipient's notification preference
// (res_users.notification_type; partners without a user, and portal users, read email):
// "inbox" → an inbox notification, "email" → an email notification left `ready` (Odoo's row
// before its mail queue sends it; P03 sends it and marks it). To-do and Project alike (the
// user, 2026-12-02).
//
// Every writer takes `mail`, the one map an action builds once with `handles(...)`: the table
// handles, the emitting action's key. Project, To-do and later CRM notify the same way
// (architecture review #4; P01 review #3).
import "odoo_mail" as m;
import "outbox" as ob;
import "mail/followers" as fl;

// The map the writers take. Pass the action's table handles and its key.
fn handles(messages, message_partners, notifications, followers, follower_subtypes, people, outbox, action) {
    #{
        messages: messages,
        message_partners: message_partners,
        notifications: notifications,
        followers: followers,
        follower_subtypes: follower_subtypes,
        people: people,
        outbox: outbox,
        action: action,
    }
}

// How `r` (a person row, or #{ partner_id } for any partner, with `email` when known) reads
// notices: "inbox" or "email", with the address for an email one.
fn channel(people, r) {
    let u = r;
    if u.notification_type == () && u.share == () { u = fl::user_of(people, r.partner_id); }
    if u != () && u.share != true && u.notification_type == "inbox" { return #{ kind: "inbox", email: () }; }
    let email = if u != () && u["partner.email"] != () { u["partner.email"] } else { () };
    if email == () && r.email != () { email = r.email; }
    #{ kind: "email", email: email }
}

// Odoo's notification row for one recipient on message `mid`.
fn notification_row(mid, partner_id, ch, author, at) {
    if ch.kind == "inbox" { return m::inbox_notification(mid, #{ partner_id: partner_id }, author); }
    #{
        author_id: author.partner_id,
        mail_message_id: mid,
        res_partner_id: partner_id,
        mail_email_address: ch.email,
        notification_type: "email",
        notification_status: "ready",
        is_read: true,
        read_date: m::seconds(at),
    }
}

// Notification rows for `recipients` (rows with `partner_id`) on message `msg_row` (with
// `id`, `model`, `res_id`), then the one `notify` event. `force` is () or "email" (a customer
// email such as the Reception). Returns the event id, or () when there is nobody to tell.
fn tell(mail, msg_row, recipients, force, author, at) {
    if recipients.len() == 0 { return (); }
    let pids = [];
    let channels = #{};
    for r in recipients {
        let pid = parse_int(`${r.partner_id}`);
        if pids.contains(pid) { continue; }
        let ch = channel(mail.people, r);
        if force == "email" { ch.kind = "email"; }
        mail.notifications.insert(notification_row(msg_row.id, pid, ch, author, at));
        pids.push(pid);
        channels[`${pid}`] = ch.kind;
    }
    // The record's name, when the message builder knew it (`record_name`, kept out of the
    // message row by notify()); else the sender falls back to the message's subject.
    ob::notify_event(mail.outbox, msg_row, pids, channels, author, msg_row.record_name, msg_row.record_company_id, #{}, mail.action, at)
}

// Inserts `msg` and notifies `users` (rows with `partner_id`: person rows, or #{ partner_id })
// in order: each gets its message_partner row, then its notification; then the event. Returns
// the message id. The "assigned to you" notices of to-dos, tasks and activities, invitations,
// the conversion's notice.
fn notify(mail, msg, users, author, at) {
    // `record_name` (set by builders such as m::assigned) is for the event, not a column.
    let ins = msg;
    if ins.contains("record_name") { ins.remove("record_name"); }
    let mid = mail.messages.insert(ins);
    for u in users { mail.message_partners.insert(#{ mail_message_id: mid, res_partner_id: u.partner_id }); }
    let row = msg;
    row.id = mid;
    tell(mail, row, users, (), author, at);
    mid
}

// Notifications of message `mid` (already written, `msg` its row map) for `partner_ids`,
// without message_partner rows: the followers told of a posted or tracked message
// (mail/followers.rhai subtype_recipients). Then the event.
fn followers(mail, mid, msg, partner_ids, author, at) {
    let rs = [];
    for pid in partner_ids { rs.push(#{ partner_id: pid }); }
    let row = msg;
    row.id = mid;
    tell(mail, row, rs, (), author, at)
}

// Addresses message `mid` (already written) to `partner` (a `partner` row, with `email`) by
// email: its message_partner row and an email notification left `ready`, by
// `author_partner_id`. No event: the caller is the sender handling one (P03: a stage email or
// rating request to the customer; later a message posted to a customer from the composer).
fn address_email(mail, mid, partner, author_partner_id, at) {
    let pid = parse_int(`${partner.id}`);
    mail.message_partners.insert(#{ mail_message_id: mid, res_partner_id: pid });
    mail.notifications.insert(notification_row(mid, pid, #{ kind: "email", email: partner.email }, #{ partner_id: author_partner_id }, at));
}
