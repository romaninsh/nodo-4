// The one writer of a project task's stage and state (P01 review #1): move_task (the board's
// drag), set_task_state (the card's state menu) and save_task (the panel's stage bar and state)
// all apply their change here, so Odoo's rules hold in one place: the patch, ONE tracking
// message told to the followers of its subtype, the stage's customer events, a repeating task's
// next occurrence on closing, then the tasks waiting on it. P02: the form's link rows
// (`apply_links`); the form's fields themselves are lib/record_fields.rhai's (shared with
// save_todo).
// Spec: agents/chunks/P01-boards/notes/move-task.md, card-actions.md, recurrence-next.md.
import "outbox" as ob;
import "task/stage" as st;
import "task/recurrence" as rc;
import "odoo_mail" as m;
import "tags" as tg;
import "task/assignees" as asg;

// The tables the writer and lib/task/create.rhai use, on top of lib/mail/notify.rhai's `mail`
// map. Build it once per action. `tags` is table("tag") (new tags made by a save).
fn handles(mail, tasks, stages, columns, deps, projects, recurrences, assignees, personal_stages, task_tags, tags) {
    let w = mail;
    w.tasks = tasks;
    w.stages = stages;
    w.columns = columns;
    w.deps = deps;
    w.projects = projects;
    w.recurrences = recurrences;
    w.assignees = assignees;
    w.personal_stages = personal_stages;
    w.task_tags = task_tags;
    w.tags = tags;
    w
}

// Writes the link rows of `f` (rf::fields' answer) on task `tid` (after the task row): assignee
// rows removed and added (their first personal column and a follower), new tags created and
// linked, removed links deleted. Notices are the caller's.
fn apply_links(w, tid, f, lang, at) {
    if f.remove.len() > 0 {
        for r in w.assignees.where("task_id", tid).list() {
            if f.remove.contains(parse_int(`${r.user_id}`)) { w.assignees.delete(r.id); }
        }
    }
    for u in f.add {
        asg::add_assignee(w.assignees, w.personal_stages, w.followers, w.follower_subtypes, "project.task", tid, u, at);
    }
    let link_add = f.link_add;
    for n in f.create_tags { link_add.push(tg::create(w.tags, n.name, lang, n.color)); }
    if f.link_remove.len() > 0 {
        for l in w.task_tags.where("project_task_id", tid).list() {
            if f.link_remove.contains(parse_int(`${l.project_tags_id}`)) { w.task_tags.delete(l.id); }
        }
    }
    for id in link_add { w.task_tags.insert(#{ project_task_id: tid, project_tags_id: id }); }
}

// Applies `change` (st::combine's answer) to task `t` (its row before the write). `old_stage`
// and `new_stage` are task_stage rows when the stage changed. Returns #{ message_id, events,
// dependants, next }: the event kinds, how many waiting tasks changed, the next occurrence
// (#{ id, deadline } or ()).
fn write(w, t, change, old_stage, new_stage, author, at) {
    let tid = parse_int(`${t.id}`);
    let me = parse_int(`${author.id}`);
    w.tasks.patch(tid, change.patch);
    let mid = ();
    if change.lines.len() > 0 {
        mid = st::post_tracking(w, tid, author, change.lines, change.stage_changed, change.state, at);
    }
    let events = [];
    if change.stage_changed {
        let pids = [];
        for r in w.assignees.where("task_id", tid).list() {
            let p = w.people.get(parse_int(`${r.user_id}`));
            if p != () { pids.push(p.partner_id); }
        }
        let project = if t.project_id == () { () } else { w.projects.get(parse_int(`${t.project_id}`)) };
        events = st::emit_stage_events(w.outbox, t, old_stage, new_stage, author, mid, st::rating_who(pids, project), #{}, w.action, at);
    }
    // A closed write of the newest task of a recurrence makes the next occurrence (Odoo's
    // _inverse_state), before the waiting tasks are recomputed: they then wait on the copy too.
    let next = ();
    if change.state != () && st::is_closed(change.state) {
        let closed = w.tasks.get(tid);
        if closed != () {
            next = rc::create_next(w, closed, author, at);
            if next != () { for e in next.events { events.push(e); } }
        }
    }
    let dependants = [];
    if change.state != () {
        dependants = st::dependants_after(w.deps, w.tasks, w.projects, tid, change.state_before, change.state);
        for d in dependants {
            w.tasks.patch(d.id, #{ state: d.next });
            st::post_tracking(w, d.id, author, [#{ seq: 5, label: "State", old: m::state_label(d.old), "new": m::state_label(d.next) }], false, d.next, at);
        }
    }
    #{ message_id: mid, events: events, dependants: dependants.len(),
       next: if next == () { () } else { #{ id: next.id, deadline: next.deadline } } }
}
