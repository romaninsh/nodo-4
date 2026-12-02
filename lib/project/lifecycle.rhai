// Archive, unarchive and delete a project, as Odoo's project.project write(active) and unlink do
// them (P06). Spec: agents/chunks/P06-project-edit/notes/archive-and-delete.md.
import "project" as pj;
import "mail/records" as rec;
import "project/account" as acct;
import "task/delete" as del;

// Archive (`active` false) or unarchive (true): the project and EVERY task of it, archived ones
// included (Odoo writes the tasks with active_test off; the user's Q-P6-7: tasks archived on their
// own come back too). No message. Returns the number of tasks.
fn set_active(h, p, active, me, at) {
    let pid = pj::key(p.id);
    h.projects.patch(pid, #{ active: active, write_uid: me, write_date: at });
    let n = 0;
    for t in h.tasks.where("project_id", pid).list() {
        h.tasks.patch(t.id, #{ active: active });
        n += 1;
    }
    n
}

// What stops a delete, in the screen's words, or (): table/project_record.yaml
// `delete_blocker`, the one place the rule and its sentences live (the page shows the same).
// `h.records` is table("project_record").
fn blocker(h, p) {
    let r = h.records.get(pj::key(p.id));
    if r == () { () } else { r.delete_blocker }
}

// Deletes the project: every task of it (archived too) with their rows, its messages,
// followers and activities, team, tags, then the row, its alias and its account when nothing
// else uses it. The columns stay (Odoo leaves the stages). Returns the number of tasks.
fn delete(h, p) {
    let b = blocker(h, p);
    if b != () { fail(b); }
    let pid = pj::key(p.id);
    // Every task of it and every sub-task under them, any depth, other projects' too (Odoo's
    // task unlink adds _get_all_subtasks), leaves first; a sub-task elsewhere must be one I read.
    let tasks = del::with_subtasks(h.tasks, h.tasks.where("project_id", pid).list());
    for t in tasks {
        del::check(t);
        if `${t.project_id}` != `${p.id}` && t.project_id != () {
            let other = h.projects.get(pj::key(t.project_id));
            if !pj::readable(other, h.author) { fail("A sub-task of this project is in a project you can't open, so it can't be deleted"); }
        }
    }
    del::delete_tasks(h, tasks);
    rec::delete_mail(h.mail, h.activities, "project.project", pid);
    for r in h.members.where("project_project_id", pid).list() { h.members.delete(r.id); }
    for r in h.project_tags.where("project_project_id", pid).list() { h.project_tags.delete(r.id); }
    h.projects.delete(pid);
    if p.alias_id != () { h.aliases.delete(pj::key(p.alias_id)); }
    if p.account_id != () { acct::delete_if_unused(h, pj::key(p.account_id)); }
    tasks.len()
}
