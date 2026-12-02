// THE SETTING (P03 Q-E3, the user 2026-12-02): the account "Send pending emails" works as, the
// only Odoo user (res_users id) who may press it. Mitchell Admin (2) on the demo; revisit with a
// dedicated user before production. The rows it writes still carry the person whose change
// caused them (the event's author), as Odoo's do.
// (A lib/ constant rather than an application.yaml variable: scenario tests and every action
// surface read it the same way.) The gate itself is lib/admin_job.rhai's.
import "admin_job" as job;

fn sender_uid() { 2 }

// () when `uid` / `desktop` may run the email sender and its event-page actions, else the one
// refusal text ("Only Mitchell Admin sends the pending emails"). `people` is table("person").
fn refusal(uid, desktop, people) {
    let s = people.get(sender_uid());
    job::refusal(uid, desktop, sender_uid(), if s == () { () } else { s["partner.name"] }, "sends the pending emails")
}
