// Who can see a project (P06): the four visibility values, the team members, the customer as a
// collaborator, as Odoo's project.project write and _change_privacy_visibility do them.
// Spec: agents/chunks/P06-project-edit/notes/visibility-and-team.md.
import "project" as pj;
import "mail/followers" as fl;

// Odoo's labels, as its tracking writes them.
fn label(v) {
    switch v {
        "followers" => "Team members only",
        "invited_users" => "Team members and invited portal users",
        "employees" => "All internal users",
        "portal" => "All internal users and invited portal users",
        _ => ""
    }
}

fn values() { ["followers", "invited_users", "employees", "portal"] }

// Shared with customers: their collaborators may open it.
fn for_customers(v) { v == "portal" || v == "invited_users" }

// Only the team members (and managers) open it.
fn team_only(v) { v == "followers" || v == "invited_users" }

// A collaborator for `partner_id` on the project unless there is one (access "view").
fn ensure_collaborator(h, pid, partner_id, author, at) {
    if h.collaborators.where("project_id", pid).where("partner_id", partner_id).count() > 0 { return; }
    h.collaborators.insert(#{ project_id: pid, partner_id: partner_id, access_mode: "view",
        create_uid: author.id, write_uid: author.id, create_date: at, write_date: at });
}

// The team member ids now (ints).
fn member_ids(h, pid) {
    let out = [];
    for r in h.members.where("project_project_id", pid).list() { out.push(parse_int(`${r.res_users_id}`)); }
    out
}

// The team becomes exactly `ids` (ints).
fn set_members(h, pid, ids) {
    let have = member_ids(h, pid);
    for r in h.members.where("project_project_id", pid).list() {
        if !ids.contains(parse_int(`${r.res_users_id}`)) { h.members.delete(r.id); }
    }
    for u in ids { if !have.contains(u) { h.members.insert(#{ project_project_id: pid, res_users_id: u }); } }
}

// The project's visibility goes from `from` to `to` (Odoo's write and
// _change_privacy_visibility): the access token goes on any change, the tasks' tokens when it
// isn't "portal" (archived tasks too); leaving the customers' values removes every
// collaborator; reaching them invites the customer and makes each task's customer a follower
// of that task. `p` is the project row before the save, `partner_id` the customer after it.
fn change(h, p, from, to, partner_id, author, at) {
    let pid = pj::key(p.id);
    if from == to { return #{}; }
    // Odoo writes an empty token, not NULL (checked on a project in Odoo, 2026-12-02).
    let patch = #{ access_token: "" };
    if to != "portal" {
        for t in h.tasks.where("project_id", pid).list() {
            h.tasks.patch(t.id, #{ access_token: "" });
        }
    }
    if for_customers(from) && !for_customers(to) {
        for c in h.collaborators.where("project_id", pid).list() { h.collaborators.delete(c.id); }
    }
    if !for_customers(from) && for_customers(to) {
        if partner_id != () { ensure_collaborator(h, pid, partner_id, author, at); }
        let subs = fl::default_subtypes(h.subtypes.list(), "project.task", false);
        for t in h.tasks.where("project_id", pid).list() {
            if t.partner_id == () { continue; }
            fl::subscribe(h.mail.followers, h.mail.follower_subtypes, "project.task", t.id, [parse_int(`${t.partner_id}`)], subs);
        }
    }
    patch
}
