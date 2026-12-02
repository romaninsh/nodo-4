// A project task's stage and state, as Odoo's project.task write() changes them (P01). Mostly
// pure: rows in, patches, tracking lines and event rows out. The one writer that applies them
// is lib/task/write.rhai (move_task, set_task_state, save_task); convert_to_task takes
// `duration` and `keeps_state` from here.
// Spec: agents/chunks/P01-boards/notes/move-task.md, card-actions.md, events.md.
import "odoo_mail" as m;
import "board" as b;
import "board/order" as ord;
import "mail/followers" as fl;
import "mail/notify" as nt;
import "outbox" as ob;

// Odoo's states a person picks from the card's menu (Waiting is set by dependencies only).
fn menu_states() { ["01_in_progress", "02_changes_requested", "03_approved", "1_canceled", "1_done"] }

fn is_closed(state) { state == "1_done" || state == "1_canceled" }

// Odoo's write without `state`: a task that isn't closed or waiting goes back to In Progress
// when its stage changes (and when it is converted).
fn keeps_state(state) {
    state == "1_done" || state == "1_canceled" || state == "04_waiting_normal"
}

// mail.tracking.duration.mixin: the whole minutes spent in the old stage added to its total,
// then the new stage and now. `old` is the stored map (a to-do's is #{ d, s: 0 }).
fn duration(old, stage_id, at) {
    let d = if type_of(old) == "map" { old } else { #{} };
    let now_s = at.format("%Y-%m-%d %H:%M:%S");
    if d.s != () && d.d != () {
        let key = `${d.s}`;
        let since = date(`${d.d}`);
        let minutes = (parse_int(at.format("%s")) - parse_int(since.format("%s"))) / 60;
        let before = if d.contains(key) && d[key] != () { parse_int(`${d[key]}`) } else { 0 };
        d[key] = before + minutes;
    }
    d.s = stage_id;
    d.d = now_s;
    d
}

// A stage's English name for the tracking line ("None" without one).
fn stage_label(stage) {
    if stage == () { return "None"; }
    if stage.label != () { return stage.label; }
    if type_of(stage.name) == "map" && stage.name.en_US != () { return stage.name.en_US; }
    "None"
}

// The task moving from `old_stage` to `new_stage` (task_stage rows): the patch
// (stage_id, date_last_stage_update, date_end, duration_tracking, and state when Odoo resets
// it) and the tracking lines State (5) then Stage (6). Returns () when the stage doesn't
// change, else #{ patch, lines, state }: `state` the new state when it changed, else ().
fn stage_change(task, old_stage, new_stage, at) {
    let sid = parse_int(`${new_stage.id}`);
    if task.stage_id != () && parse_int(`${task.stage_id}`) == sid { return (); }
    let patch = #{
        stage_id: sid,
        date_last_stage_update: m::seconds(at),
        date_end: if new_stage.fold == true { m::seconds(at) } else { () },
        duration_tracking: duration(task.duration_tracking, sid, at),
    };
    let lines = [];
    let old_state = if task.state == () { "01_in_progress" } else { task.state };
    let new_state = ();
    if !keeps_state(old_state) && old_state != "01_in_progress" {
        new_state = "01_in_progress";
        patch.state = new_state;
        lines.push(#{ seq: 5, label: "State", old: m::state_label(old_state), "new": m::state_label(new_state) });
    }
    lines.push(#{ seq: 6, label: "Stage", old: stage_label(old_stage), "new": stage_label(new_stage) });
    #{ patch: patch, lines: lines, state: new_state }
}

// The card's state menu: the patch and line for `next`, or () when nothing changes.
// `blocked` (an open task it depends on, in a project with dependencies) turns an open state
// into Waiting, as Odoo's write does.
fn state_change(task, next, blocked, at) {
    let old = if task.state == () { "01_in_progress" } else { task.state };
    let target = if blocked && !is_closed(next) { "04_waiting_normal" } else { next };
    if target == old { return (); }
    #{
        patch: #{ state: target, date_last_stage_update: m::seconds(at) },
        lines: [#{ seq: 5, label: "State", old: m::state_label(old), "new": m::state_label(target) }],
        state: target,
    }
}

// The ONE tracking message of a stage or state change: posted (company, threaded message id,
// signature) under `parent_id`, with subtype Stage Changed (30) when the stage changed, else
// the new state's subtype. `lines` in Odoo's field order (m::tracking sorts them).
fn tracking(task_id, author, lines, stage_changed, new_state, parent_id, at) {
    let msg = m::tracking(task_id, author, lines, if new_state == () { "01_in_progress" } else { new_state }, parent_id, at);
    if stage_changed { msg.subtype_id = 30; }
    msg
}

// The parent Odoo threads a posted message under: the task's newest message but
// notices (b::post_parent).
fn parent(messages) { b::post_parent(messages) }

// What the move asks the customer, as event rows for lib/outbox.rhai (events.md): the stage's
// template ("Request Acknowledgment") unless the task is a template, and a rating request when
// the stage rates and the rating's customer (the task's, else the project's: Odoo's
// _rating_get_partner) isn't the mover. Odoo writes neither inside the move here: the admin's
// "Send pending emails" renders and posts them (P03). `who` is rating_who's answer. Returns
// [#{ kind, template_id, payload }]; emit_stage_events writes them.
fn stage_events(task, old_stage, new_stage, author, tracking_id, who, at) {
    let out = [];
    if task.is_template == true { return out; }
    let sid = parse_int(`${new_stage.id}`);
    let old_sid = if old_stage == () { () } else { parse_int(`${old_stage.id}`) };
    let rates = new_stage.rating_active == true && new_stage.rating_status == "stage" && new_stage.rating_template_id != ();
    let rp = task.partner_id;
    let rp_name = task.partner_name;
    if rp == () && who.project_partner_id != () { rp = who.project_partner_id; rp_name = who.project_partner_name; }
    if rates && rp != () && parse_int(`${rp}`) != author.partner_id {
        out.push(#{ kind: "rating_request", template_id: new_stage.rating_template_id,
            payload: ob::stage_payload(author, task.company_id, task.name, parse_int(`${rp}`), rp_name, sid, old_sid, tracking_id, who.rated_partner_id) });
    }
    if new_stage.mail_template_id != () {
        let cp = if task.partner_id == () { () } else { parse_int(`${task.partner_id}`) };
        out.push(#{ kind: "stage_template", template_id: new_stage.mail_template_id,
            payload: ob::stage_payload(author, task.company_id, task.name, cp, task.partner_name, sid, old_sid, tracking_id, ()) });
    }
    out
}

// What a rating request needs beyond the task row, pure: the single assignee's partner (Odoo's
// _rating_get_operator; () with none or several) and the project's customer.
// `assignee_partner_ids` are the task's assignees' partners, `project` a `project` row or ().
fn rating_who(assignee_partner_ids, project) {
    #{
        rated_partner_id: if assignee_partner_ids.len() == 1 { assignee_partner_ids[0] } else { () },
        project_partner_id: if project == () || project.partner_id == () { () } else { parse_int(`${project.partner_id}`) },
        project_partner_name: if project == () { () } else { project.partner_name },
    }
}

// The ONE emitter of a stage's customer events (P03 review #2): stage_events, each written as an
// outbox event. `opts.rating == false` is a create (Odoo asks no rating on create). Returns the
// kinds emitted. move/state/save (lib/task/write.rhai), create (lib/task/create.rhai) and the
// conversion all call it.
fn emit_stage_events(outbox, task, old_stage, new_stage, author, tracking_id, who, opts, action, at) {
    let kinds = [];
    if new_stage == () { return kinds; }
    let tid = parse_int(`${task.id}`);
    for e in stage_events(task, old_stage, new_stage, author, tracking_id, who, at) {
        if e.kind == "rating_request" && opts.rating == false { continue; }
        ob::stage_event(outbox, e, tid, action, parse_int(`${author.id}`), at);
        kinds.push(e.kind);
    }
    kinds
}

// ---- Checks and the merged change the writer applies (P01 review #1).

// The stage `stage_id` of project `project_id`, or a refusal: `columns` is
// table("project_column") (the project's stages), `stages` table("task_stage"). An archived
// stage (P07: a column archived from its board keeps its link row, as in Odoo) is not one of
// the project's: Odoo's stage domain reads active stages only.
fn project_stage(columns, stages, project_id, stage_id) {
    let pid = parse_int(`${project_id}`);
    let sid = parse_int(`${stage_id}`);
    if columns.where("project_id", pid).where("type_id", sid).count() == 0 { fail("That stage isn't one of this project's"); }
    let s = stages.get(sid);
    if s == () || s.active == false { fail("That stage isn't one of this project's"); }
    s
}

// The project's first ACTIVE stage row, as Odoo's _get_default_stage_id picks it: open
// columns before folded ones, then (sequence, id); () when it has none. Read from the stages'
// own rows (not project.first_stage_id, an SQL expression with the same order and filter), so
// the scenario tests see an archived column skipped too. P07 architecture review #1.
fn first_project_stage(columns, stages, project_id) {
    let pid = parse_int(`${project_id}`);
    let best = ();
    let key = ();
    for r in columns.where("project_id", pid).list() {
        let s = stages.get(parse_int(`${r.type_id}`));
        if s == () || s.active == false { continue; }
        let k = [if s.fold == true { 1 } else { 0 }, if s.sequence == () { 0 } else { s.sequence }, parse_int(`${s.id}`)];
        if key == () || k[0] < key[0] || (k[0] == key[0] && (k[1] < key[1] || (k[1] == key[1] && k[2] < key[2]))) {
            best = s;
            key = k;
        }
    }
    best
}

// One write of a stage change and/or a state change (either may be ()), as Odoo's form saves
// both at once: one patch, one State line from the state before to the state saved, the Stage
// line. Returns () when nothing changes, else #{ patch, lines, state, stage_changed,
// state_before }: `state` the state written (or ()).
fn combine(task, stage_change, state_change) {
    if stage_change == () && state_change == () { return (); }
    let before = if task.state == () { "01_in_progress" } else { task.state };
    let patch = #{};
    let lines = [];
    let state = ();
    if stage_change != () {
        for k in stage_change.patch.keys() { patch[k] = stage_change.patch[k]; }
        for l in stage_change.lines { if l.seq != 5 { lines.push(l); } }
        state = stage_change.state;
    }
    if state_change != () {
        for k in state_change.patch.keys() { patch[k] = state_change.patch[k]; }
        state = state_change.state;
    }
    if state != () && state != before {
        lines.push(#{ seq: 5, label: "State", old: m::state_label(before), "new": m::state_label(state) });
    } else {
        state = ();
    }
    if lines.len() == 0 && patch.len() == 0 { return (); }
    #{ patch: patch, lines: lines, state: state, stage_changed: stage_change != (), state_before: before }
}

// The ONE tracking message of a stage or state change, posted under the task's newest message,
// told to the followers of its subtype. `mail` is lib/mail/notify.rhai's handles map. Returns
// the message id.
fn post_tracking(mail, task_id, author, lines, stage_changed, new_state, at) {
    let p = parent(messages_of(mail.messages, task_id));
    let msg = tracking(task_id, author, lines, stage_changed, new_state, p, at);
    let mid = mail.messages.insert(msg);
    let subtype = msg.subtype_id;
    let to = fl::subtype_recipients(mail.followers, mail.follower_subtypes, mail.people, "project.task", task_id, subtype, author.partner_id);
    nt::followers(mail, mid, msg, to, author, at);
    mid
}

fn messages_of(messages, task_id) {
    messages.where("model", "project.task").where("res_id", task_id).list()
}

// ---- Dependencies (the user's Q-B3): Odoo's computed state of the tasks waiting on others.
// These read through handles: `deps` table("task_dependency"), `tasks` table("task"),
// `projects` table("project").

// Does task `task_id` still wait on an open task? `except_id` is read as `except_state` (the
// task being changed, before its row is re-read).
fn waits_on_open(deps, tasks, task_id, except_id, except_state) {
    for d in deps.where("task_id", task_id).list() {
        let bid = parse_int(`${d.depends_on_id}`);
        let s = if bid == except_id { except_state } else { let bt = tasks.get(bid); if bt == () { "1_done" } else { bt.state } };
        if !is_closed(s) { return true; }
    }
    false
}

// Is the task blocked (its project uses dependencies and it waits on an open task)?
fn is_blocked(deps, tasks, projects, task) {
    let p = if task.project_id == () { () } else { projects.get(parse_int(`${task.project_id}`)) };
    p != () && p.allow_task_dependencies == true && waits_on_open(deps, tasks, parse_int(`${task.id}`), -1, ())
}

// After task `tid` went from `old_state` to `new_state`: the tasks waiting on it whose state
// Odoo recomputes, as [#{ id, old, next }] (Waiting → In Progress when its last open blocker
// closed; an open task → Waiting when a blocker reopened). Empty unless it closed or reopened.
fn dependants_after(deps, tasks, projects, tid, old_state, new_state) {
    let out = [];
    if is_closed(old_state) == is_closed(new_state) { return out; }
    for d in deps.where("depends_on_id", tid).list() {
        let did = parse_int(`${d.task_id}`);
        let dt = tasks.get(did);
        if dt == () || is_closed(dt.state) { continue; }
        let dp = projects.get(parse_int(`${dt.project_id}`));
        if dp == () || dp.allow_task_dependencies != true { continue; }
        let still = waits_on_open(deps, tasks, did, tid, new_state);
        let next = if still { "04_waiting_normal" } else if dt.state == "04_waiting_normal" { "01_in_progress" } else { () };
        if next == () || next == dt.state { continue; }
        out.push(#{ id: did, old: dt.state, next: next });
    }
    out
}

// ---- The board's order and Odoo's resequence (move-task.md, "order").

// Odoo's project card order (priority desc, sequence, state, deadline, id desc):
// lib/board/order.rhai `task_cmp`, the same as the boards' SQL `board_rank`.
fn task_order(rows) { ord::sorted(rows, "task") }

// The cards a project column shows (the board's filter): active, shown in the project, not
// under a template, open unless the board shows closed ones too.
fn shown(t, with_closed) {
    t.active != false && t.display_in_project != false && t.has_template_ancestor != true
        && (with_closed || !is_closed(t.state))
}

// Odoo's resequence after a drop (chunk 01's rule, agents/chunks/01-board/notes/
// move-and-priority.md): `before` is the target column as shown before the drop (Odoo order),
// `moved` the moved card, `after_id` the card it was dropped below (() = top), `same` whether
// it was in this column already. Within a column it is b::resequence. From another column the
// card is first placed in the list; when the list's sequences then aren't strictly increasing
// every card is renumbered from their smallest sequence, else only the moved card is written.
// Returns [#{ id, sequence }].
fn resequence(before, moved, after_id, same) {
    if same { return b::resequence(before, moved, after_id); }
    let list = [];
    for c in before { if c.nid != moved.nid { list.push(c); } }
    let at = 0;
    if after_id != () {
        for k in 0..list.len() { if list[k].nid == after_id { at = k + 1; } }
    }
    list.insert(at, moved);
    let increasing = true;
    for k in 1..list.len() {
        if b::seq(list[k]) <= b::seq(list[k - 1]) { increasing = false; }
    }
    if increasing { return [#{ id: moved.nid, sequence: b::seq(moved) }]; }
    let base = ();
    for c in list { if base == () || b::seq(c) < base { base = b::seq(c); } }
    let out = [];
    for k in 0..list.len() { out.push(#{ id: list[k].nid, sequence: base + k }); }
    out
}
