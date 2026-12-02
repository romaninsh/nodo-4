// A new project task, as Odoo's project.task create() writes it (P01): the board's quick add
// and a repeating task's next occurrence (recurrence-next.md) both create through
// `create_task`. Spec: agents/chunks/P01-boards/notes/quick-add-task.md (tasks 232 and 233 in
// Odoo), recurrence-next.md (238, 239).
import "board" as b;
import "odoo_mail" as m;
import "outbox" as ob;
import "mail/followers" as fl;
import "mail/notify" as nt;
import "task/assignees" as asg;
import "task/stage" as st;

// Odoo's UUID-shaped access token (portal sharing): quick add, the conversion, the next
// occurrence.
fn access_token() {
    let hex = "0123456789abcdef";
    random_string(8, hex) + "-" + random_string(4, hex) + "-4" + random_string(3, hex) + "-"
        + random_string(1, "89ab") + random_string(3, hex) + "-" + random_string(12, hex)
}

// What a task takes from its project (a create and the conversion): project, company, the
// customer and phone (billable projects: `customer` a `partner` row or ()), the sales order
// item (lib/sale_line.rhai) or ().
fn project_fields(project, customer, line) {
    #{
        project_id: parse_int(`${project.id}`),
        company_id: if project.company_id == () { () } else { parse_int(`${project.company_id}`) },
        partner_id: if customer == () { () } else { parse_int(`${customer.id}`) },
        partner_phone: if customer == () { () } else { project.partner_phone },
        sale_line_id: if line == () { () } else { line.sale_line_id },
        sale_order_id: if line == () { () } else { line.sale_order_id },
    }
}

// The quick add's task row: the shared numeric defaults of a new task (b::new_todo_row), the
// column's stage and its stamps, the project's fields, an access token on portal projects.
fn new_task_row(project, stage_id, title, priority, customer, line, at) {
    let row = b::new_todo_row(title, priority, at);
    row.mixin(project_fields(project, customer, line));
    row.stage_id = stage_id;
    row.date_last_stage_update = m::seconds(at);
    row.duration_tracking = #{ d: at.format("%Y-%m-%d %H:%M:%S"), s: stage_id };
    row.rating_last_value = 0.0;
    if project.privacy_visibility == "portal" { row.access_token = access_token(); }
    row
}

// The project's followers as the new task's followers (Odoo's _message_auto_subscribe): each
// partner with its project subtypes mapped to task subtypes (table/project.yaml follower_map).
// Returns [#{ partner_id, subtypes, task_created }].
fn project_followers(project) {
    let out = [];
    if project.follower_map == () { return out; }
    for f in project.follower_map {
        let subs = [];
        if f.subtypes != () { for s in f.subtypes { subs.push(parse_int(`${s}`)); } }
        out.push(#{ partner_id: parse_int(`${f.partner_id}`), subtypes: subs, task_created: f.task_created == true });
    }
    out
}

// Creates `row` (a task row map) in `project` (a `project` row) with `assignees` (person rows
// with `uid`) and `tag_ids`, writing what Odoo's create writes: the row (`date_assign` when it
// has assignees); followers in Odoo's order (me first, with my subtypes of the project when I
// follow it, else Messages; then the project's other followers; then each assignee in their
// first personal column); the tag links; "Task Created" told to the project's "Task Created"
// followers; one assignment notice per assignee but me; the stage's email template as an event
// (P03 posts it). `w` is lib/task/write.rhai's handles map. Returns #{ id, events }.
fn create_task(w, project, row, assignees, tag_ids, author, at) {
    create_task_with(w, project, row, assignees, tag_ids, #{}, author, at)
}

// As create_task; `opts.copy` (P02, a Duplicate: Odoo's copy() with mail_create_nosubscribe
// and mail_auto_subscribe_no_notify): the author follows only as a project follower, the "Task
// Created" log note (m::copied) instead of the project message, nobody told, no assignment
// notices.
fn create_task_with(w, project, row, assignees, tag_ids, opts, author, at) {
    let copy = opts.copy == true;
    let r = row;
    if assignees.len() > 0 { r.date_assign = m::seconds(at); }
    let id = w.tasks.insert(r);
    let me = parse_int(`${author.id}`);

    let pf = project_followers(project);
    if !copy {
        let mine = [1];
        for f in pf { if f.partner_id == author.partner_id { mine = f.subtypes; } }
        fl::subscribe(w.followers, w.follower_subtypes, "project.task", id, [author.partner_id], mine);
    }
    for f in pf { fl::subscribe(w.followers, w.follower_subtypes, "project.task", id, [f.partner_id], f.subtypes); }
    for u in assignees {
        asg::add_assignee(w.assignees, w.personal_stages, w.followers, w.follower_subtypes, "project.task", id, u, at);
    }
    for t in tag_ids { w.task_tags.insert(#{ project_task_id: id, project_tags_id: t }); }

    let created = if copy { m::copied(id, author, at) } else { m::created_in_project(id, project.label, author, at) };
    let created_id = w.messages.insert(created);
    if !copy {
        let told = [];
        for f in pf { if f.task_created && f.partner_id != author.partner_id { told.push(f.partner_id); } }
        nt::followers(w, created_id, created, told, author, at);
        for u in assignees {
            if parse_int(`${u.uid}`) == me { continue; }
            nt::notify(w, m::assigned(id, r.name, u, author, at), [u], author, at);
        }
    }

    // The stage's template (New: "Request Acknowledgment"); no rating on create.
    let events = [];
    let stage = if r.stage_id == () { () } else { w.stages.get(parse_int(`${r.stage_id}`)) };
    if stage != () {
        let task = r;
        task.partner_name = if project.partner_name == () || r.partner_id == () { () } else { project.partner_name };
        for e in st::stage_events(task, (), stage, author, created_id, at) {
            if e.kind != "stage_template" { continue; }
            ob::emit(w.outbox, e.kind, "project.task", id, #{ template_id: e.template_id, payload: e.payload }, w.action, me, at);
            events.push(e.kind);
        }
    }
    #{ id: id, events: events }
}
