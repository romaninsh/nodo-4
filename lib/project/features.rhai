// A project's task feature switches (P06): Task dependencies, Recurring tasks, Milestones,
// Timesheets, and what Odoo's inverses do to the project's tasks when one changes. Per project
// only: no company-wide switch (the user's Q-P6-2).
// Spec: agents/chunks/P06-project-edit/notes/settings.md.
import "odoo_mail" as m;
import "task/stage" as st;
import "project/account" as acct;

// Dependencies on: every open task of the project waiting on an open task becomes Waiting;
// off: every Waiting task goes back to In Progress. Each change is tracked on its task (posted
// with the state's subtype, as Odoo's compute writes it). Returns the number of tasks changed.
fn dependencies(h, pid, on, author, at) {
    let n = 0;
    for t in h.tasks.where("project_id", pid).list() {
        let s = if t.state == () { "01_in_progress" } else { t.state };
        let next = ();
        if on {
            if st::is_closed(s) || s == "04_waiting_normal" { continue; }
            if st::waits_on_open(h.deps, h.tasks, parse_int(`${t.id}`), -1, ()) { next = "04_waiting_normal"; }
        } else if s == "04_waiting_normal" {
            next = "01_in_progress";
        }
        if next == () { continue; }
        h.tasks.patch(t.id, #{ state: next });
        st::post_tracking(h.mail, parse_int(`${t.id}`), author,
            [#{ seq: 5, label: "State", old: m::state_label(s), "new": m::state_label(next) }], false, next, at);
        n += 1;
    }
    n
}

// Recurring tasks off: every repeating task of the project stops repeating (not tracked; the
// repeat settings stay).
fn recurring_off(h, pid) {
    let n = 0;
    for t in h.tasks.where("project_id", pid).where("recurring_task", true).list() {
        h.tasks.patch(t.id, #{ recurring_task: false });
        n += 1;
    }
    n
}

// Timesheets on for a project without an account (not a template): one is created first, as
// on create; returns the account id to set, or () when it has one.
fn timesheets_on(h, p, author, at) {
    if p.account_id != () || p.is_template == true { return (); }
    acct::create(h, p.label, p.company_id, p.partner_id, author, at)
}
