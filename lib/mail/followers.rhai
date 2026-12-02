// Followers of a record, as Odoo's mail.followers and message_subscribe write them
// (architecture review #4). The writers take table handles (a lib/ helper has no table() of
// its own) and the record's Odoo `model`, so Project and CRM subscribe as the to-dos do.
// Pass `table("follower")` and `table("follower_subtype")` from the action. Every narrowed
// read is a function of its own: a handle argument is a copy, so a `where` never sticks to
// the caller's handle that later inserts.

// The subtypes a new follower of `model` gets when the caller names none (Odoo's
// message_subscribe without subtype_ids): default, for any model or `model`, not hidden;
// internal ones only for internal users. `subtypes` are rows of table `subtype`.
fn default_subtypes(subtypes, model, internal_user) {
    let out = [];
    for s in subtypes {
        if s["default"] != true || s.hidden == true { continue; }
        if s.res_model != () && s.res_model != model { continue; }
        if s.internal == true && !internal_user { continue; }
        out.push(parse_int(`${s.id}`));
    }
    out
}

// The follower row of `partner_id` on (model, res_id), or ().
fn follower_of(followers, model, res_id, partner_id) {
    followers.where("res_model", model).where("res_id", res_id).where("partner_id", partner_id).first()
}

// The subtype rows of follower `fid`.
fn subtype_rows(follower_subtypes, fid) {
    follower_subtypes.where("mail_followers_id", fid).list()
}

// Does follower `fid` follow subtype `subtype_id`?
fn has_subtype(follower_subtypes, fid, subtype_id) {
    follower_subtypes.where("mail_followers_id", fid).where("mail_message_subtype_id", subtype_id).count() > 0
}

// The user (a `person` row) of partner `pid`, or ().
fn user_of(people, pid) {
    people.where("partner_id", pid).first()
}

// Is `partner_id` following (model, res_id)?
fn is_following(followers, model, res_id, partner_id) {
    followers.where("res_model", model).where("res_id", res_id).where("partner_id", partner_id).count() > 0
}

// A new follower row with its subtype rows, unchecked; returns its id. `extra` is merged
// into the follower row (audit columns of a backfill), #{} for none.
fn add_follower(followers, follower_subtypes, model, res_id, partner_id, subtype_ids, extra) {
    let f = #{ res_model: model, res_id: res_id, partner_id: partner_id };
    f.mixin(extra);
    let fid = followers.insert(f);
    for s in subtype_ids { follower_subtypes.insert(#{ mail_followers_id: fid, mail_message_subtype_id: s }); }
    fid
}

// Odoo's message_subscribe for `partner_ids` on (model, res_id), in order: each partner not
// following yet gets a follower row with `subtype_ids`; one already following is left as it
// is. Returns the partner ids added.
fn subscribe(followers, follower_subtypes, model, res_id, partner_ids, subtype_ids) {
    let added = [];
    for pid in partner_ids {
        if is_following(followers, model, res_id, pid) { continue; }
        add_follower(followers, follower_subtypes, model, res_id, pid, subtype_ids, #{});
        added.push(pid);
    }
    added
}

// As subscribe for one partner, but a follower already there gets the subtypes of
// `subtype_ids` it lacks (none removed): the project's followers on a converted task.
fn subscribe_adding(followers, follower_subtypes, model, res_id, partner_id, subtype_ids) {
    let have = follower_of(followers, model, res_id, partner_id);
    if have == () {
        add_follower(followers, follower_subtypes, model, res_id, partner_id, subtype_ids, #{});
        return;
    }
    let got = [];
    for s in subtype_rows(follower_subtypes, have.id) { got.push(parse_int(`${s.mail_message_subtype_id}`)); }
    for s in subtype_ids {
        if !got.contains(s) { follower_subtypes.insert(#{ mail_followers_id: have.id, mail_message_subtype_id: s }); }
    }
}

// ---- P05, a project's followers and its tasks (agents/chunks/P05-project-chatter/notes/
// follow-a-project.md, task-follow-from-project.md).

// The ids of follower `fid`'s subtypes.
fn subtype_ids(follower_subtypes, fid) {
    let out = [];
    for s in subtype_rows(follower_subtypes, fid) { out.push(parse_int(`${s.mail_message_subtype_id}`)); }
    out
}

// The task subtypes for a person's project subtypes `chosen` (ids), as Odoo maps them when a
// project follower follows its tasks: a project subtype becomes its parent task subtype (Task
// Created 40 → 29, Task Stage Changed 41 → 30...), a generic one stays when it is internal or a
// default (Messages, Notes, Activities, Important), others go. `subtypes` are rows of table
// `subtype`. The same mapping as table/project.yaml `follower_map` (SQL): change them together.
fn task_subtypes(subtypes, chosen) {
    let by_id = #{};
    for s in subtypes { by_id[`${s.id}`] = s; }
    let out = [];
    for raw in chosen {
        let s = by_id[`${raw}`];
        if s == () { continue; }
        let sid = if s.res_model == "project.project" && s.parent_id != () {
            parse_int(`${s.parent_id}`)
        } else if s.res_model == () && (s.internal == true || s["default"] == true) {
            parse_int(`${s.id}`)
        } else { () };
        if sid != () && !out.contains(sid) { out.push(sid); }
    }
    out
}

// Follower `fid`'s subtypes become exactly `ids` (rows added and removed, the follower row
// written: write_uid / write_date by the follower table's normalise hook). `me` is the writer.
fn replace_subtypes(followers, follower_subtypes, fid, ids, me) {
    let have = [];
    for s in subtype_rows(follower_subtypes, fid) {
        let sid = parse_int(`${s.mail_message_subtype_id}`);
        if ids.contains(sid) { have.push(sid); } else { follower_subtypes.delete(s.id); }
    }
    for sid in ids {
        if !have.contains(sid) { follower_subtypes.insert(#{ mail_followers_id: fid, mail_message_subtype_id: sid }); }
    }
    followers.patch(fid, #{ write_uid: me });
}

// A follower and its subtype rows, gone.
fn remove_follower(followers, follower_subtypes, fid) {
    for s in subtype_rows(follower_subtypes, fid) { follower_subtypes.delete(s.id); }
    followers.delete(fid);
}

// The follower rows of `partner_id` on the ACTIVE tasks of project `project_id` (any state,
// sub-tasks with that project included; archived ones not), as Odoo's project.task_ids reaches
// them. `tasks` is table("task").
fn project_tasks_followed(followers, tasks, project_id, partner_id) {
    let ids = [];
    for t in tasks.where("project_id", project_id).where("active", true).list() { ids.push(parse_int(`${t.id}`)); }
    let out = [];
    if ids.len() == 0 { return out; }
    for f in followers.where("res_model", "project.task").where("partner_id", partner_id).list() {
        if ids.contains(parse_int(`${f.res_id}`)) { out.push(f); }
    }
    out
}

// The subtypes a person gets when they follow task `t` without naming any (Odoo's
// project.task.message_subscribe): the task subtypes of their preferences on the task's
// project when they follow it with at least one, else the task defaults. `subtypes` are rows of
// table `subtype`.
fn task_follow_subtypes(followers, follower_subtypes, subtypes, t, partner_id, internal_user) {
    if t != () && t.project_id != () {
        let pf = follower_of(followers, "project.project", parse_int(`${t.project_id}`), partner_id);
        if pf != () {
            let chosen = subtype_ids(follower_subtypes, pf.id);
            if chosen.len() > 0 {
                let mapped = task_subtypes(subtypes, chosen);
                if mapped.len() > 0 { return mapped; }
            }
        }
    }
    default_subtypes(subtypes, "project.task", internal_user)
}

// The subtypes a new follower of record (model, `t`) gets when nobody names any (Follow, Add
// Followers, an activity's assignee): on a project task, task_follow_subtypes; elsewhere the
// model's defaults.
fn subscribe_subtypes(followers, follower_subtypes, subtypes, model, t, partner_id, internal_user) {
    if model == "project.task" { return task_follow_subtypes(followers, follower_subtypes, subtypes, t, partner_id, internal_user); }
    default_subtypes(subtypes, model, internal_user)
}

// The subtypes a follower of `model` may pick (the preferences dialog's list): generic ones
// and the model's own, not hidden; on a project, Task Waiting only when it uses task
// dependencies (Odoo's _mail_get_message_subtypes). `record` is the record row (a project's
// allow_task_dependencies).
fn offered(s, model, record) {
    if s == () || s.hidden == true { return false; }
    if s.res_model != () && s.res_model != model { return false; }
    if s.xml_name == "mt_project_task_waiting" && !(record != () && record.allow_task_dependencies == true) { return false; }
    true
}

// The partners following (model, res_id) with `subtype_id` who are active internal users,
// without `except_partner` (the author) and without repeats, in follower order: who gets an
// inbox notification for a message of that subtype. `people` is table("person").
fn subtype_recipients(followers, follower_subtypes, people, model, res_id, subtype_id, except_partner) {
    let out = [];
    for f in followers.where("res_model", model).where("res_id", res_id).list() {
        let pid = parse_int(`${f.partner_id}`);
        if pid == except_partner || out.contains(pid) { continue; }
        if !has_subtype(follower_subtypes, f.id, subtype_id) { continue; }
        let u = user_of(people, pid);
        if u == () || u.share == true || u.active != true { continue; }
        out.push(pid);
    }
    out
}
