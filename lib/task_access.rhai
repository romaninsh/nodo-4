// Who may open and change a record's chatter, and a project task, as Odoo's rules decide
// (chunk 09). The row rules on `task` and `todo_detail` say the same in SQL; the actions lift
// them (scenario tests can't run SQL) and ask here instead. Helpers read no tables: the action
// passes the rows. Spec: agents/chunks/09-convert/notes/task-screen.md, "Who may open it".

fn has_id(list, id) {
    if list == () { return false; }
    let want = parse_int(`${id}`);
    for x in list { if parse_int(`${x}`) == want { return true; } }
    false
}

// Odoo's task rules for an internal user on a task with a project: "write" (a project user or
// manager who can read it), "read" (any other employee who can read it) or () (no access).
// `t` carries project_id, company_id, project_privacy and project_member_ids (table `task` or
// `todo_detail`); `person` is a `person` row (is_tag_manager = project manager,
// is_project_user, company_ids); `assignee` / `follower` say whether I am one.
fn task_level(t, person, assignee, follower) {
    if t == () || person == () || t.project_id == () { return (); }
    if t.company_id != () && !has_id(person.company_ids, t.company_id) { return (); }
    if person.is_tag_manager == true { return "write"; }
    let readable = t.project_privacy == "employees" || t.project_privacy == "portal"
        || has_id(t.project_member_ids, person.id) || assignee || follower;
    if !readable { return (); }
    if person.is_project_user == true { "write" } else { "read" }
}

// The chatter of `t` (a `todo_detail` row): a to-do's assignees "write", its followers "read"
// (chunk 05, Q-S1); a project task as task_level. Readers may post, react and follow, as Odoo's
// project.task (_mail_post_access = read).
fn chatter_level(t, person, assignee, follower) {
    if t == () { return (); }
    if t.project_id == () {
        if t.parent_id != () || t.is_template == true { return (); }
        if assignee { return "write"; }
        if follower { return "read"; }
        return ();
    }
    task_level(t, person, assignee, follower)
}

// The refusal for a chatter action on a record I can't read.
fn not_on_it(t) {
    if t != () && t.project_id != () { "You can't open this task" } else { "You are not on this to-do" }
}
