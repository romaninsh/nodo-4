// A repeating task's next occurrence, as Odoo creates it when the newest task of a recurrence
// is closed (the user's Q-B3; recurrence-next.md, tasks 235 → 238 and 245 → 246 in Odoo).
// `create_next` writes through lib/task/write.rhai's handles map; the rest is pure.
// Q-R1: nodo writes no spare project_task_recurrence row.
import "odoo_mail" as m;
import "task/create" as cr;
import "task/stage" as st;

// The timestamp + `interval` × `unit` (day, week, month, year), as Python's relativedelta:
// months and years keep the day and clip it to the month's last day; the time stays.
fn delta_add(ts, interval, unit) {
    let n = if interval == () { 1 } else { parse_int(`${interval}`) };
    let d = date(`${ts}`);
    switch unit {
        "day" => d.add_days(n),
        "week" => d.add_days(7 * n),
        "month" => d.add_months(n),
        "year" => d.add_months(12 * n),
        _ => d.add_days(n)
    }
}

// Does closing `task` make a next occurrence? It has a recurrence, it is the newest task of it
// (`newest_id`, archived included), and the recurrence goes on: not "until", or no deadline,
// or the next deadline (as a UTC date) on or before the end date.
fn should_repeat(task, rec, newest_id) {
    if task.recurrence_id == () || rec == () { return false; }
    if parse_int(`${task.id}`) != newest_id { return false; }
    if rec.repeat_type != "until" || task.date_deadline == () { return true; }
    if rec.repeat_until == () { return false; }
    let next = delta_add(task.date_deadline, rec.repeat_interval, rec.repeat_unit);
    next.format("%Y-%m-%d") <= `${rec.repeat_until}`.sub_string(0, 10)
}

// The project's first stage by (sequence, id), from `project_column` rows (with `type_id`,
// `sequence`), or ().
fn first_stage(columns) {
    let best = ();
    for c in columns {
        let seq = if c.sequence == () { 0 } else { c.sequence };
        let id = parse_int(`${c.type_id}`);
        if best == () || seq < best.seq || (seq == best.seq && id < best.id) { best = #{ seq: seq, id: id }; }
    }
    if best == () { () } else { best.id }
}

// The copy's row (recurrence-next.md "The new occurrence"): the closed task's values, the first
// stage, priority 0, In Progress, colour NULL → 0, deadline + the delta (`rec` of the parent for
// a sub-task), stamps now, a new access token on portal projects, numbers 0, no parent unless
// the caller gives one.
fn next_row(task, rec, stage_id, fold, portal, at) {
    let row = #{
        name: task.name,
        project_id: task.project_id,
        partner_id: task.partner_id,
        partner_phone: task.partner_phone,
        company_id: task.company_id,
        sale_line_id: task.sale_line_id,
        sale_order_id: task.sale_order_id,
        milestone_id: task.milestone_id,
        email_from: task.email_from,
        displayed_image_id: task.displayed_image_id,
        task_properties: task.task_properties,
        allocated_hours: task.allocated_hours,
        sequence: task.sequence,
        active: true,
        is_template: task.is_template,
        description: task.description,
        stage_id: stage_id,
        state: "01_in_progress",
        priority: "0",
        color: if task.color == () { 0 } else { task.color },
        date_deadline: if task.date_deadline == () || rec == () { () } else { m::seconds(delta_add(task.date_deadline, rec.repeat_interval, rec.repeat_unit)) },
        recurrence_id: task.recurrence_id,
        recurring_task: task.recurring_task == true,
        display_in_project: true,
        has_template_ancestor: false,
        date_last_stage_update: m::seconds(at),
        date_end: if fold { m::seconds(at) } else { () },
        duration_tracking: #{ d: at.format("%Y-%m-%d %H:%M:%S"), s: stage_id },
        working_hours_open: 0.0,
        working_hours_close: 0.0,
        working_days_open: 0.0,
        working_days_close: 0.0,
        rating_last_value: 0.0,
        remaining_hours: 0.0,
        effective_hours: 0.0,
        total_hours_spent: 0.0,
        progress: 0.0,
        overtime: 0.0,
        subtask_effective_hours: 0.0,
    };
    if portal { row.access_token = cr::access_token(); }
    row
}

// The active assignees (person rows with `uid`) and the tag ids of task `tid`.
fn assignees_of(w, tid) {
    let out = [];
    for r in w.assignees.where("task_id", tid).list() {
        let p = w.people.get(parse_int(`${r.user_id}`));
        if p == () || p.active != true { continue; }
        p.uid = parse_int(`${r.user_id}`);
        out.push(p);
    }
    out
}

fn tags_of(w, tid) {
    let out = [];
    for l in w.task_tags.where("project_task_id", tid).list() { out.push(parse_int(`${l.project_tags_id}`)); }
    out
}

// Copies `task` (and, recursively, its active sub-tasks) under `parent_id`, recording old id →
// new id in `map`. `rec` gives the delta (the closed task's recurrence for every level).
fn copy_tree(w, project, task, rec, parent_id, stage, map, author, at) {
    let row = next_row(task, rec, stage.id, stage.fold, project.privacy_visibility == "portal", at);
    if parent_id != () {
        row.parent_id = parent_id;
        row.recurrence_id = task.recurrence_id;
        row.recurring_task = task.recurring_task == true;
        // a sub-task of the same project isn't shown on the board (Odoo's display_in_project)
        row.display_in_project = task.project_id != () && parse_int(`${task.project_id}`) != parse_int(`${project.id}`);
    }
    let tid = parse_int(`${task.id}`);
    let made = cr::create_task(w, project, row, assignees_of(w, tid), tags_of(w, tid), author, at);
    map[`${tid}`] = made.id;
    let events = made.events;
    for c in w.tasks.where("parent_id", tid).list() {
        if c.active == false { continue; }
        let sub = copy_tree(w, project, c, rec, made.id, stage, map, author, at);
        for e in sub.events { events.push(e); }
        // a map argument is a copy: take the sub-tree's ids back
        for k in sub.map.keys() { map[k] = sub.map[k]; }
    }
    #{ id: made.id, events: events, map: map }
}

// Closing `task` (already patched closed): its next occurrence when Odoo makes one, else ().
// Copies the task and its sub-tasks, the dependencies when the project uses them (mapped to
// the copies), and sets the copy Waiting when one of its blockers is open (no message).
// Returns #{ id, deadline, events } or ().
fn create_next(w, task, author, at) {
    if task.recurrence_id == () { return (); }
    let rid = parse_int(`${task.recurrence_id}`);
    let rec = w.recurrences.get(rid);
    let newest = 0;
    for t in w.tasks.where("recurrence_id", rid).list() {
        let i = parse_int(`${t.id}`);
        if i > newest { newest = i; }
    }
    if !should_repeat(task, rec, newest) { return (); }
    let project = w.projects.get(parse_int(`${task.project_id}`));
    // P07 review #1: only the project's active stages (an archived column keeps its link row).
    let active = [];
    for c in w.columns.where("project_id", parse_int(`${task.project_id}`)).list() {
        let s = w.stages.get(parse_int(`${c.type_id}`));
        if s != () && s.active != false { active.push(c); }
    }
    let first = first_stage(active);
    let sid = if first == () { parse_int(`${task.stage_id}`) } else { first };
    let srow = w.stages.get(sid);
    let stage = #{ id: sid, fold: srow != () && srow.fold == true };

    let made = copy_tree(w, project, task, rec, (), stage, #{}, author, at);
    let map = made.map;

    // Dependencies (projects that use them): each copy waits on what its original waited on,
    // and what waited on an original waits on its copy too.
    if project != () && project.allow_task_dependencies == true {
        for old in map.keys() {
            let new_id = map[old];
            for d in w.deps.where("task_id", parse_int(old)).list() {
                let bid = `${parse_int(`${d.depends_on_id}`)}`;
                let blocker = if map.contains(bid) { map[bid] } else { parse_int(bid) };
                w.deps.insert(#{ task_id: new_id, depends_on_id: blocker });
            }
            for d in w.deps.where("depends_on_id", parse_int(old)).list() {
                let did = `${parse_int(`${d.task_id}`)}`;
                if map.contains(did) { continue; }
                w.deps.insert(#{ task_id: parse_int(did), depends_on_id: new_id });
            }
        }
        for old in map.keys() {
            let new_id = map[old];
            if st::waits_on_open(w.deps, w.tasks, new_id, -1, ()) { w.tasks.patch(new_id, #{ state: "04_waiting_normal" }); }
        }
    }
    let saved = w.tasks.get(made.id);
    #{ id: made.id, deadline: if saved == () { () } else { saved.date_deadline }, events: made.events }
}
