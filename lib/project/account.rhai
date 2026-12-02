// A project's analytic account, as hr_timesheet writes it (P06): created with a project that
// uses timesheets (and when Timesheets is switched on for a project without one), renamed with
// the project while no other project uses it, deleted with it when it has no lines.
// Spec: agents/chunks/P06-project-edit/notes/new-project.md, project-form.md, settings.md.
// `h` is the project writers' handles map (lib/project/create.rhai `handles`).
import "odoo_mail" as m;
import "mail/followers" as fl;
import "mail/records" as rec;

// Creates the account named `name` for a project of `company_id` and customer `partner_id`,
// then its "Analytic Account created" note and the creator following it (messages 5457, 805).
// Returns the account id.
fn create(h, name, company_id, partner_id, author, at) {
    let d = h.defaults;
    let id = h.accounts.insert(#{
        name: #{ en_US: name },
        plan_id: d.plan_id,
        root_plan_id: d.root_plan_id,
        company_id: company_id,
        partner_id: partner_id,
        active: true,
        create_uid: author.id, write_uid: author.id, create_date: at, write_date: at,
    });
    h.accounts.patch(id, #{ label: name });
    h.mail.messages.insert(m::logged("account.analytic.account", id, "Analytic Account created", author, at));
    fl::subscribe(h.mail.followers, h.mail.follower_subtypes, "account.analytic.account", id, [author.partner_id],
        fl::default_subtypes(h.subtypes.list(), "account.analytic.account", true));
    id
}

// Renames account `aid` with its project when no other project uses it: the name and one
// tracking note on the account, `old → <b>new</b> <i>(Analytic Account)</i>` (message 5452).
fn rename(h, aid, old_name, new_name, author, at) {
    if aid == () { return; }
    let a = h.accounts.get(aid);
    if a == () { return; }
    if a.project_count != () && a.project_count > 1 { return; }
    h.accounts.patch(aid, #{ label: new_name, write_uid: author.id, write_date: at });
    h.mail.messages.insert(m::tracking_note("account.analytic.account", aid,
        [#{ seq: 100, label: "Analytic Account", old: old_name, "new": new_name }], author, at));
}

// The account of a deleted project goes too when it has no lines and no other project uses it,
// with its messages and followers (Odoo's unlink of an empty account).
fn delete_if_unused(h, aid) {
    if aid == () { return; }
    let a = h.accounts.get(aid);
    if a == () { return; }
    if a.line_count != () && a.line_count > 0 { return; }
    if a.project_count != () && a.project_count > 0 { return; }
    rec::delete_mail(h.mail, h.activities, "account.analytic.account", aid);
    h.accounts.delete(aid);
}
