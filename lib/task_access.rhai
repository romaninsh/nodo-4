// Who may open and change a record's chatter, and a project task, as Odoo's rules decide
// (chunk 09). The row rules on `task` and `todo_detail` say the same in SQL; the actions lift
// them (scenario tests can't run SQL) and ask here instead. The level functions read no
// tables: the action passes the rows. The guards at the end take table handles and refuse
// with the actions' texts. Spec: agents/chunks/09-convert/notes/task-screen.md, "Who may open it".

import "mail/followers" as fl;

fn has_id(list, id) {
    if list == () { return false; }
    let want = parse_int(`${id}`);
    for x in list { if parse_int(`${x}`) == want { return true; } }
    false
}

// Odoo's task rules for an internal user on a task with a project: "write" (a project user or
// manager who can read it), "read" (any other employee who can read it) or () (no access).
// `t` carries project_id, company_id, is_template, project_privacy and project_member_ids
// (table `task` or `todo_detail`); `person` is a `person` row (is_project_manager,
// is_project_user, company_ids); `assignee` / `follower` say whether I am one.
// Templates are never readable here, as the SQL rule on `task` (`is_template IS NOT TRUE`).
fn task_level(t, person, assignee, follower) {
    if t == () || person == () || t.project_id == () { return (); }
    if t.is_template == true { return (); }
    if t.company_id != () && !has_id(person.company_ids, t.company_id) { return (); }
    if person.is_project_manager == true { return "write"; }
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
        return "Only project users can change this task's followers";
    }
    if t != () && t.project_id == () && follower { return "Only its assignees can change this to-do"; }
    not_on_it(t)
}

// The refusal for a chatter action on a record I can't read.
fn not_on_it(t) {
    if t != () && t.project_id != () { "You can't open this task" } else { "You are not on this to-do" }
}

// ---- Guards the actions call (architecture review #3). They take table handles, as a lib/
// helper has no table() of its own, and refuse with the actions' own texts.

// Am I an assignee of record `res_id`? `assignees` is a link table handle with `task_id` and
// `user_id` (todo_user, task_user).
fn is_assignee(assignees, res_id, uid) {
    assignees.where("task_id", res_id).where("user_id", uid).count() > 0
}

// The row rules are lifted in the board actions: only an assignee may change a to-do.
fn require_on_todo(assignees, tid, uid) {
    if !is_assignee(assignees, tid, uid) { fail("You are not on this to-do"); }
}

// As require_on_todo, returning my assignee row (its personal column, `stage_id`).
fn require_assignment(assignees, tid, uid) {
    let mine = assignees.where("task_id", tid).where("user_id", uid).first();
    if mine == () { fail("You are not on this to-do"); }
    mine
}

// The to-do `tid` (a `todo` handle), refused when it is gone or is a project task or
// sub-task. Returns its row.
fn todo_only(todos, tid) {
    let t = todos.get(tid);
    if t == () { fail("You are not on this to-do"); }
    if t.project_id != () || t.parent_id != () { fail("Only to-dos can be changed here, not project tasks"); }
    t
}

// require_on_todo, then todo_only: the activity and file actions.
fn require_todo(assignees, todos, tid, uid) {
    require_on_todo(assignees, tid, uid);
    todo_only(todos, tid)
}

// Who I am on a record's chatter: `#{ t, person, assignee, follower }`. `records` is the
// record table (todo_detail for project.task), `followers` the follower table, `people` the
// person table, `model` the Odoo model of `res_id`.
fn chatter_context(records, assignees, followers, people, model, res_id, uid) {
    let person = people.get(uid);
    let t = records.get(res_id);
    let assignee = is_assignee(assignees, res_id, uid);
    let follower = person != () && followers.where("res_model", model).where("res_id", res_id).where("partner_id", person.partner_id).count() > 0;
    #{ t: t, person: person, assignee: assignee, follower: follower }
}

// Refuse a chatter action the context doesn't allow. `need` is "see" (read the chatter, post,
// react: chatter_level) or "read" / "write" (chatter_may). Returns the context.
fn require_chatter(ctx, need) {
    if need == "see" {
        if chatter_level(ctx.t, ctx.person, ctx.assignee, ctx.follower) == () { fail(not_on_it(ctx.t)); }
    } else if !chatter_may(ctx.t, ctx.person, ctx.assignee, ctx.follower, need) {
        fail(chatter_refusal(ctx.t, ctx.person, ctx.assignee, ctx.follower));
    }
    ctx
}

// One of MY personal columns (P04 architecture review #2): `personal_stages` is
// table("personal_stage"), `id` the column asked for. Refused when it is missing, someone
// else's or archived (a column being deleted). Returns the column row. Every action that puts
// a card in a column asks this: quick_add, create_todo, save_todo, move_card, move_my_card,
// quick_add_task.
fn require_my_column(personal_stages, id, me) {
    let c = if id == () { () } else { personal_stages.get(parse_int(`${id}`)) };
    if c == () || parse_int(`${c.user_id}`) != parse_int(`${me}`) || c.active == false { fail("That column is not one of yours"); }
    c
}

// ---- P01, the project board's actions (agents/chunks/P01-boards/notes/move-task.md).

// A Project user or manager (Odoo's project.group_project_user), else refused.
fn require_project_user(person) {
    if person == () || !(person.is_project_user == true || person.is_project_manager == true) {
        fail("Only project users can change tasks");
    }
}

// May `person` change project task `t` (a `task` row)? A Project user who can read it (Odoo's
// task rules, task_level); refused in the actions' words. `assignees` is table("task_user"),
// `followers` table("follower").
fn require_task_write(assignees, followers, t, person) {
    require_project_user(person);
    if t == () || t.project_id == () { fail("You can't open this task"); }
    let me = parse_int(`${person.id}`);
    let assignee = is_assignee(assignees, parse_int(`${t.id}`), me);
    let follower = fl::is_following(followers, "project.task", parse_int(`${t.id}`), person.partner_id);
    let level = task_level(t, person, assignee, follower);
    if level == () { fail("You can't open this task"); }
    if level != "write" { fail("Only project users can change tasks"); }
}

// The preamble of a task action (P02 review #6): signed in, the task `row_id` (a `task` row
// through `tasks`), the author (`people` is table("person")), refused unless the author may
// change it. Returns #{ tid, t, author }.
fn task_to_change(tasks, assignees, followers, people, row_id, uid) {
    if uid == () { fail("Sign in first"); }
    let tid = parse_int(`${row_id}`);
    let t = tasks.get(tid);
    let author = people.get(uid);
    require_task_write(assignees, followers, t, author);
    #{ tid: tid, t: t, author: author }
}

// As task_to_change, for an action that only reads (version history).
fn task_to_read(tasks, assignees, followers, people, row_id, uid) {
    if uid == () { fail("Sign in first"); }
    let tid = parse_int(`${row_id}`);
    let t = tasks.get(tid);
    let author = people.get(uid);
    if t == () || t.project_id == () || !can_read_task(assignees, followers, t, author) { fail("You can't open this task"); }
    #{ tid: tid, t: t, author: author }
}

// May `person` change task `t`? As require_task_write, without refusing.
fn can_change_task(assignees, followers, t, person) {
    if person == () || !(person.is_project_user == true || person.is_project_manager == true) { return false; }
    if t == () || t.project_id == () { return false; }
    let tid = parse_int(`${t.id}`);
    if task_level(t, person, false, false) == "write" { return true; }
    let assignee = is_assignee(assignees, tid, parse_int(`${person.id}`));
    let follower = !assignee && fl::is_following(followers, "project.task", tid, person.partner_id);
    task_level(t, person, assignee, follower) == "write"
}

// The sub-tasks an action on a parent carries along (delete, duplicate, archive) must each be
// ones `person` may change too (security review, P02): refused whole otherwise, naming the
// first one. `what` is the action's words ("deleted", "duplicated", "archived").
fn require_subtasks_change(assignees, followers, subtasks, person, what) {
    for s in subtasks {
        if !can_change_task(assignees, followers, s, person) {
            fail(`This task can't be ${what}: you can't change its sub-task "${s.name}"`);
        }
    }
}

// Can `person` read project task `t` (a `task` row) under Odoo's task rules? The cheap check
// first (privacy, membership, manager), then assignee and follower rows only when needed.
fn can_read_task(assignees, followers, t, person) {
    if task_level(t, person, false, false) != () { return true; }
    if t == () || person == () || t.project_id == () { return false; }
    let tid = parse_int(`${t.id}`);
    let assignee = is_assignee(assignees, tid, parse_int(`${person.id}`));
    let follower = !assignee && fl::is_following(followers, "project.task", tid, person.partner_id);
    task_level(t, person, assignee, follower) != ()
}

// The message `mid` (a `messages` handle), refused unless it is on record (model, res_id).
fn message_on(messages, mid, model, res_id) {
    let msg = messages.get(mid);
    if msg == () || msg.model != model || parse_int(`${msg.res_id}`) != parse_int(`${res_id}`) { fail("That message isn't on this to-do"); }
    msg
}

// The follower `fid` (a `followers` handle), refused unless it is on record (model, res_id).
fn follower_on(followers, fid, model, res_id) {
    let f = followers.get(fid);
    if f == () || f.res_model != model || parse_int(`${f.res_id}`) != parse_int(`${res_id}`) { fail("That follower isn't on this to-do"); }
    f
}
