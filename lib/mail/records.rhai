// The records that have a chatter, as `(model, res_id)` (P05, agents/chunks/P05-project-chatter/
// notes/record-table.md "One set of chatter actions"): who I am on one, and what I may do there.
// Every chatter, activity and file action starts with `chatter(...)` and `require(...)`; a new
// model (CRM's crm.lead) is one more branch here.
import "task_access" as acc;
import "project" as pj;
import "mail/followers" as fl;
import "odoo_mail" as m;

// The table handles `chatter` reads. Pass table("todo_detail"), table("todo_user"),
// table("follower"), table("person"), table("project") from the action.
fn handles(details, assignees, followers, people, projects) {
    #{ details: details, assignees: assignees, followers: followers, people: people, projects: projects }
}

// Who I am on record (model, res_id): #{ model, res_id, kind ("todo", "task", "project"), t
// (its row: a todo_detail or project row), label (its name), person, assignee, follower }.
// Refused when I'm signed out or the model has no chatter here; `t` is () when it is gone.
fn chatter(h, model, res_id, uid) {
    if uid == () { fail("Sign in first"); }
    if res_id == () { fail("Which record?"); }
    let rid = parse_int(`${res_id}`);
    let person = h.people.get(uid);
    if model == "project.task" {
        let t = h.details.get(rid);
        let kind = if t != () && t.project_id == () { "todo" } else { "task" };
        let assignee = acc::is_assignee(h.assignees, rid, uid);
        let follower = person != () && fl::is_following(h.followers, model, rid, person.partner_id);
        return #{ model: model, res_id: rid, kind: kind, t: t, label: if t == () { () } else { t.name },
            person: person, assignee: assignee, follower: follower };
    }
    if model == "project.project" {
        let p = h.projects.get(rid);
        let follower = person != () && fl::is_following(h.followers, model, rid, person.partner_id);
        return #{ model: model, res_id: rid, kind: "project", t: p, label: if p == () { () } else { p.label },
            person: person, assignee: false, follower: follower };
    }
    fail("This record has no chatter here")
}

// What `need` asks, as Odoo's mail decides it per model:
// - "see": read the chatter, react, bookmark, mark read (read on the record);
// - "read": follow or unfollow myself, my own preferences, pin, edit or delete my own message
//   (read on the record; a to-do: its assignees, chunk 03);
// - "post": send a message or log a note (Odoo's _mail_post_access: read on a task, a to-do's
//   assignees and followers; WRITE on a project);
// - "activity": plan, edit, finish or cancel an activity (as "post", a to-do's assignees only);
// - "write": change other people's following (write on the record);
// - "files": remove a file (write on the record; a to-do's assignees).
fn may(ctx, need) {
    let t = ctx.t;
    if ctx.kind == "project" {
        if need == "see" || need == "read" { return pj::readable(t, ctx.person); }
        return pj::writable(t, ctx.person);
    }
    if need == "see" || need == "post" { return acc::chatter_level(t, ctx.person, ctx.assignee, ctx.follower) != (); }
    if need == "activity" || need == "files" {
        if ctx.kind == "todo" { return acc::chatter_may(t, ctx.person, ctx.assignee, ctx.follower, "read"); }
        return acc::chatter_may(t, ctx.person, ctx.assignee, ctx.follower, if need == "files" { "write" } else { "read" });
    }
    acc::chatter_may(t, ctx.person, ctx.assignee, ctx.follower, need)
}

// The refusal when `may` says no, in the screen's words.
fn refusal(ctx, need) {
    if ctx.kind == "project" {
        if !pj::readable(ctx.t, ctx.person) { return "You can't open this project"; }
        if need == "write" { return "Only project managers can change this project's followers"; }
        if need == "files" { return "Only project managers can remove this project's files"; }
        return "Only project managers can post on this project";
    }
    if need == "see" || need == "post" { return acc::not_on_it(ctx.t); }
    if ctx.kind == "todo" && (need == "activity" || need == "files") { return acc::not_on_it(ctx.t); }
    acc::chatter_refusal(ctx.t, ctx.person, ctx.assignee, ctx.follower)
}

// Refuse unless `may(ctx, need)`. Returns the context.
fn require(ctx, need) {
    if !may(ctx, need) { fail(refusal(ctx, need)); }
    ctx
}

// The message `mid` (a `messages` handle), refused unless it is on this record.
fn message_on(messages, ctx, mid) {
    let msg = if mid == () { () } else { messages.get(mid) };
    if msg == () || msg.model != ctx.model || parse_int(`${msg.res_id}`) != ctx.res_id { fail(`That message isn't on this ${what(ctx)}`); }
    msg
}

// The follower `fid` (a `followers` handle), refused unless it is on this record.
fn follower_on(followers, ctx, fid) {
    let f = if fid == () { () } else { followers.get(fid) };
    if f == () || f.res_model != ctx.model || parse_int(`${f.res_id}`) != ctx.res_id { fail(`That follower isn't on this ${what(ctx)}`); }
    f
}

// The activity `aid` (an `activities` handle), refused unless it is on this record.
fn activity_on(activities, ctx, aid) {
    let a = if aid == () { () } else { activities.get(aid) };
    if a == () || a.res_model != ctx.model || parse_int(`${a.res_id}`) != ctx.res_id { fail(`That activity is not on this ${what(ctx)}`); }
    a
}

// May I change activity `a` (edit, mark done, cancel, undo) on this record? A to-do: its
// assignees (chunk 04). Elsewhere, as Odoo's mail.activity rules: on a record I read, an
// activity of mine (assigned to me or created by me), or any when I may write the record (a
// project task's project users, a project's managers). Refused in the screen's words.
fn require_activity_change(ctx, a, uid) {
    if ctx.kind == "todo" { return require(ctx, "activity"); }
    require(ctx, "see");
    let me = parse_int(`${uid}`);
    let mine = (a.user_id != () && parse_int(`${a.user_id}`) == me) || (a.create_uid != () && parse_int(`${a.create_uid}`) == me);
    if mine { return ctx; }
    if ctx.kind == "project" { return require(ctx, "activity"); }
    if !acc::chatter_may(ctx.t, ctx.person, ctx.assignee, ctx.follower, "write") { fail("Only project users can change this task's activities"); }
    ctx
}

// Who an activity on this record may be given to (`p` a person row, `uid` its id, `me` the
// person acting): on a to-do one of its assignees (Q-A1) and a colleague; elsewhere an internal
// user. Giving it to
// SOMEONE ELSE needs write on a task or project, as Odoo's mail.activity create/write subscribes
// the assignee without sudo and message_subscribe of another partner checks write
// (architecture review P05 #1). Refused in the screen's words.
fn require_activity_assignee(ctx, assignees, p, uid, name, me) {
    if ctx.kind == "todo" && assignees.where("task_id", ctx.res_id).where("user_id", uid).count() == 0 { fail(`${name} isn't on this to-do`); }
    // A to-do's activities go to colleagues (Q-C3); a task's or project's to any active internal
    // user, as Odoo (an employee without To-do may plan one for herself on a task she reads).
    let internal = if ctx.kind == "todo" { m::colleague(p) } else { p != () && p.active == true && p.share != true };
    if !internal { fail(`${name} can't be given activities`); }
    if parse_int(`${uid}`) == parse_int(`${me}`) { return; }
    if ctx.kind == "task" && !acc::chatter_may(ctx.t, ctx.person, ctx.assignee, ctx.follower, "write") {
        fail("Only project users can give this task's activities to others");
    }
    if ctx.kind == "project" && !pj::writable(ctx.t, ctx.person) {
        fail("Only project managers can give this project's activities to others");
    }
}

// The id of model `name` in ir_model (`models` is table("odoo_model")), or (): an activity's
// res_model_id, a rating's (P03 review #9: no literal ids).
fn model_id(models, name) {
    let r = models.where("model", name).first();
    if r == () { () } else { parse_int(`${r.id}`) }
}

// The record in words: "to-do", "task", "project".
fn what(ctx) {
    if ctx.kind == "todo" { "to-do" } else { ctx.kind }
}

// ---- What Odoo's mail_thread.unlink deletes with a record (P02, moved out of delete_todo): its
// messages with their notifications and recipients, its followers with their subtypes, its
// activities. The database cascades the rest (mail_mail, reactions, bookmarks, attachment
// links). `mail` is lib/mail/notify.rhai's handles map (P02 review #4), `activities`
// table("activity").
// Spec: agents/chunks/01-board/notes/archive-duplicate-delete.md; agents/chunks/P02-task-form/
// notes/duplicate-archive-delete.md.

fn delete_mail(mail, activities, model, res_id) {
    for msg in mail.messages.where("model", model).where("res_id", res_id).list() {
        let mid = parse_int(`${msg.id}`);
        for n in mail.notifications.where("mail_message_id", mid).list() { mail.notifications.delete(n.id); }
        for r in mail.message_partners.where("mail_message_id", mid).list() { mail.message_partners.delete(r.id); }
        mail.messages.delete(msg.id);
    }
    for f in mail.followers.where("res_model", model).where("res_id", res_id).list() {
        let fid = parse_int(`${f.id}`);
        for s in mail.follower_subtypes.where("mail_followers_id", fid).list() { mail.follower_subtypes.delete(s.id); }
        mail.followers.delete(f.id);
    }
    for a in activities.where("res_model", model).where("res_id", res_id).list() { activities.delete(a.id); }
}
