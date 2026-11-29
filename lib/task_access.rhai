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
// `t` carries project_id, company_id, is_template, project_privacy and project_member_ids
// (table `task` or `todo_detail`); `person` is a `person` row (is_tag_manager = project
// manager, is_project_user, company_ids); `assignee` / `follower` say whether I am one.
// Templates are never readable here, as the SQL rule on `task` (`is_template IS NOT TRUE`).
fn task_level(t, person, assignee, follower) {
    if t == () || person == () || t.project_id == () { return (); }
    if t.is_template == true { return (); }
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

// May I run a chatter action that changes more than my own reading (chunk 09)? `need` is
// "read" (follow myself, my own notification preferences, edit or delete my own message, pin)
// or "write" (add, remove or change other followers), as Odoo's mail: message_subscribe and
// message_unsubscribe of myself need read access, of others write access; a message's author
// may change it on a record they can read; set_message_pin needs read. A to-do keeps its own
// rule (chunks 03 and 05): only its assignees, for every one of these.
fn chatter_may(t, person, assignee, follower, need) {
    if t == () { return false; }
    if t.project_id == () {
        if t.parent_id != () || t.is_template == true { return false; }
        return assignee;
    }
    let level = task_level(t, person, assignee, follower);
    if level == () { return false; }
    need == "read" || level == "write"
}

// The refusal when chatter_may says no.
fn chatter_refusal(t, person, assignee, follower) {
    if t != () && t.project_id != () && task_level(t, person, assignee, follower) != () {
        return "Only Project users can change this task's followers";
    }
    if t != () && t.project_id == () && follower { return "Only its assignees can change this to-do"; }
    not_on_it(t)
}

// The refusal for a chatter action on a record I can't read.
fn not_on_it(t) {
    if t != () && t.project_id != () { "You can't open this task" } else { "You are not on this to-do" }
}
