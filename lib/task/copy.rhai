// Duplicate a project task (P02), as Odoo's project.task copy() writes it (task 250 → 251):
// one list of what a copy keeps (`copy_row`), the copy through the one create writer
// (lib/task/create.rhai, option `copy`), its own copy of the repeat settings, the dependencies
// both ways and the active sub-tasks (Q-F4). P08's sub-task copies and P15's templates reuse it.
// Spec: agents/chunks/P02-task-form/notes/duplicate-archive-delete.md.
import "odoo_mail" as m;
import "task/create" as cr;
import "task/recurrence" as rc;
import "task_access" as acc;

// The copy's row: what Odoo copies, the stage kept, state In Progress, active, no deadline
// (copy=False), stamps now, the numbers Odoo starts from, a new access token on portal
// projects. `name` is the copy's title ("… (copy)" for the task itself, sub-tasks keep theirs).
fn copy_row(t, name, portal, at) {
    let stage_id = if t.stage_id == () { () } else { parse_int(`${t.stage_id}`) };
    let row = #{
        name: name,
        project_id: t.project_id,
        parent_id: t.parent_id,
        stage_id: stage_id,
        priority: if t.priority == () { "0" } else { t.priority },
        sequence: t.sequence,
        partner_id: t.partner_id,
        partner_phone: t.partner_phone,
        company_id: t.company_id,
        sale_line_id: t.sale_line_id,
        sale_order_id: t.sale_order_id,
        milestone_id: t.milestone_id,
        allocated_hours: t.allocated_hours,
        remaining_hours: if t.allocated_hours == () { 0.0 } else { t.allocated_hours },
        description: t.description,
        color: t.color,
        email_from: t.email_from,
        displayed_image_id: t.displayed_image_id,
        task_properties: t.task_properties,
        is_template: t.is_template,
        recurring_task: t.recurring_task == true,
        recurrence_id: (),
        state: "01_in_progress",
        active: true,
        display_in_project: if t.parent_id == () { true } else { t.display_in_project == true },
        has_template_ancestor: false,
        date_deadline: (),
        date_last_stage_update: m::seconds(at),
        duration_tracking: #{ d: at.format("%Y-%m-%d %H:%M:%S"), s: stage_id },
        working_hours_open: 0.0,
        working_hours_close: 0.0,
        working_days_open: 0.0,
        working_days_close: 0.0,
        rating_last_value: 0.0,
        effective_hours: 0.0,
        total_hours_spent: 0.0,
        progress: 0.0,
        overtime: 0.0,
        subtask_effective_hours: 0.0,
    };
    if portal { row.access_token = cr::access_token(); }
    row
}

// Copies task `t` (a task row) under `parent_id` (() for the duplicated task itself) with its
// repeat settings and active sub-tasks, recording old id → new id in `map`. Returns #{ id,
// events, map }.
fn copy_tree(w, project, t, name, parent_id, map, author, at) {
    let row = copy_row(t, name, project.privacy_visibility == "portal", at);
    if parent_id != () { row.parent_id = parent_id; }
    // Its own copy of the repeat settings (Odoo: recurrence_id.copy()).
    if t.recurrence_id != () {
        let rec = w.recurrences.get(parse_int(`${t.recurrence_id}`));
        if rec != () {
            row.recurrence_id = w.recurrences.insert(#{
                repeat_interval: rec.repeat_interval,
                repeat_unit: rec.repeat_unit,
                repeat_type: rec.repeat_type,
                repeat_until: rec.repeat_until,
            });
        }
    }
    let tid = parse_int(`${t.id}`);
    let made = cr::create_task_with(w, project, row, rc::assignees_of(w, tid), rc::tags_of(w, tid), #{ copy: true }, author, at);
    map[`${tid}`] = made.id;
    let events = made.events;
    for c in w.tasks.where("parent_id", tid).list() {
        if c.active == false { continue; }
        let sub = copy_tree(w, project, c, c.name, made.id, map, author, at);
        for e in sub.events { events.push(e); }
        for k in sub.map.keys() { map[k] = sub.map[k]; }
    }
    #{ id: made.id, events: events, map: map }
}

// The sub-tasks a duplicate of task `tid` copies: active ones, and theirs (`tasks` is
// table("task")). copy_tree walks the same way.
fn copied_subtasks(tasks, tid) {
    let out = [];
    for c in tasks.where("parent_id", tid).list() {
        if c.active == false { continue; }
        out.push(c);
        for g in copied_subtasks(tasks, parse_int(`${c.id}`)) { out.push(g); }
    }
    out
}

// Duplicates task `t`: the copy "<name> (copy)", its sub-tasks, then the dependencies both ways
// (each copy waits on what its original waited on, mapped to the copies inside the tree; what
// waited on an original waits on its copy too). Returns #{ id, events }.
fn duplicate(w, project, t, author, at) {
    let made = copy_tree(w, project, t, `${t.name} (copy)`, (), #{}, author, at);
    let map = made.map;
    for old in map.keys() {
        let new_id = map[old];
        for d in w.deps.where("task_id", parse_int(old)).list() {
            let bid = `${parse_int(`${d.depends_on_id}`)}`;
            w.deps.insert(#{ task_id: new_id, depends_on_id: if map.contains(bid) { map[bid] } else { parse_int(bid) } });
        }
        // What waited on an original waits on its copy too, but only tasks the author may
        // change: Odoo's copy runs as the user, so a task they can't write isn't updated
        // (security review, P02).
        for d in w.deps.where("depends_on_id", parse_int(old)).list() {
            let did = `${parse_int(`${d.task_id}`)}`;
            if map.contains(did) { continue; }
            let waiting = w.tasks.get(parse_int(did));
            if !acc::can_change_task(w.assignees, w.followers, waiting, author) { continue; }
            w.deps.insert(#{ task_id: parse_int(did), depends_on_id: new_id });
        }
    }
    #{ id: made.id, events: made.events }
}
