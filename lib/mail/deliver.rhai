// Delivering one chatter message's email notifications (P03 processor.md; was send_email's
// loop, chunk 09 email.md). The provider call itself is the action's (actions.deliver_email,
// which a lib/ helper can't reach): prepare() says what to send or why not, the action calls
// the provider, settle() leaves Odoo's rows as Odoo's own send leaves them:
// - sent: notification `sent`, failure cleared, Odoo's queued email for it (mail_mail, only on
//   emails Odoo wrote and failed) removed: nodo owns sending (Q-V6), and Odoo removes its sent
//   emails the same way (auto_delete);
// - failed for good: notification `exception` with failure_type and failure_reason (Odoo's red
//   envelope, Send again for the author); Odoo's queued email removed too;
// - a passing failure that will be tried again: nothing changes (grey "being sent" envelope).
// Helpers read no tables: the action passes rows and handles.
import "mail/email" as e;

// The email notifications of message `mid` to send now: type email, status `ready` (and
// `exception` when `again`, Send again), for `pids` (() = every recipient).
fn pending(notifications, mid, pids, again) {
    let out = [];
    for n in notifications.where("mail_message_id", mid).where("notification_type", "email").list() {
        if n.res_partner_id == () { continue; }
        let st = n.notification_status;
        if st != "ready" && !(again && st == "exception") { continue; }
        let pid = parse_int(`${n.res_partner_id}`);
        if pids != () && !pids.contains(pid) { continue; }
        out.push(n);
    }
    out
}

// Is `address` an email address (something@something)?
fn valid_address(address) {
    let s = `${address}`;
    let at = s.index_of("@");
    at > 0 && at < s.len() - 1 && !s.contains(" ")
}

// What to send to recipient `to` (a `partner` row or ()) of message `msg`: #{ pid, name,
// email: the email_out row } or, when it can't go, #{ pid, name, refusal: #{ kind, reason } }
// (a permanent failure). `from_partner` the author's partner, `title` the record's name,
// `company` a `company` row or ().
fn prepare(msg, n, to, from_partner, title, company) {
    let pid = parse_int(`${n.res_partner_id}`);
    let name = if to == () { `Contact ${pid}` } else { to.name };
    if to == () || to.email == () || to.email == "" {
        return #{ pid: pid, name: name, refusal: #{ kind: "mail_email_missing", reason: `${name} has no email address` } };
    }
    if !valid_address(to.email) {
        return #{ pid: pid, name: name, refusal: #{ kind: "mail_email_invalid", reason: `${to.email} isn't a valid email address` } };
    }
    #{ pid: pid, name: name, email: e::outgoing(msg, to, from_partner, title, company) }
}

// The provider's refusal (a caught error) as #{ kind, reason, permanent }: a 4xx answer other
// than 408 / 429 is permanent (the provider won't take it); a 5xx, 408, 429 or an unreachable
// provider is passing (tried again on the next press).
fn classify(err) {
    let reason = e::reason(err);
    let permanent = false;
    let k = reason.index_of("responded ");
    if k >= 0 {
        let code = reason.sub_string(k + 10, 3);
        if code.starts_with("4") && code != "408" && code != "429" { permanent = true; }
    }
    #{ kind: "unknown", reason: reason, permanent: permanent }
}

// Leaves notification `n` as Odoo's send leaves it. `failure` is () when it was sent, else
// #{ kind, reason }. Returns the audit entry (log_event). `mails` is table("mail_mail").
fn settle(notifications, mails, n, failure, mid, name, address, event_id) {
    if n.mail_mail_id != () {
        let mm = parse_int(`${n.mail_mail_id}`);
        if mails.get(mm) != () { mails.delete(mm); }
    }
    let pid = parse_int(`${n.res_partner_id}`);
    if failure == () {
        notifications.patch(n.id, #{ notification_status: "sent", failure_type: (), failure_reason: (), mail_mail_id: () });
        return #{ event: "email_sent", mail_message_id: mid, partner_id: pid, event_id: event_id, summary: `${name} <${address}>` };
    }
    notifications.patch(n.id, #{ notification_status: "exception", failure_type: failure.kind, failure_reason: failure.reason, mail_mail_id: () });
    #{ event: "email_failed", mail_message_id: mid, partner_id: pid, event_id: event_id, summary: `${name}: ${failure.reason}` }
}

// The audit entry of a passing failure that will be tried again (nothing is written in Odoo).
fn retry_entry(mid, pid, name, reason, event_id) {
    #{ event: "email_retry", mail_message_id: mid, partner_id: pid, event_id: event_id, summary: `${name}: ${reason}` }
}
