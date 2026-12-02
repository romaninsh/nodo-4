// A project task moving to another project, or getting another customer (P02), as Odoo's
// project.task write() changes it: project, company, customer and phone, sales order item and
// order, milestone, stage (kept when the new project has it, else its first: the stage writer
// then resets the state), the new project's followers, the transfer notice, sub-tasks along.
// Mostly pure: rows in, patches and tracking lines out; reads through the `w` handles map
// (lib/task/write.rhai handles, plus `partners` and `sale_lines` from `with_sales`).
// Spec: agents/chunks/P02-task-form/notes/change-project.md, customer.md.
import "odoo_mail" as m;
import "task/stage" as st;
import "project" as prj;
import "sale_line" as sl;
import "mail/followers" as fl;
import "mail/notify" as nt;
import "task/create" as cr;
import "task/write" as wr;
import "task_access" as acc;

// Q-F3 (the user, 2026-12-02): time logged on a task locks its project and customer until the
// Timesheets area moves the time entries with them. The page shows the same words before Save
// (web/nodo/src/lib/taskForm.ts TIME_LOCK): keep the two alike.
fn time_lock() { "Time is logged on this task; changing its project or customer comes with Timesheets" }

// The handles a move or customer change reads on top of lib/task/write.rhai's `w`.
fn with_sales(w, partners, sale_lines) {
    let x = w;
    x.partners = partners;
    x.sale_lines = sale_lines;
    x
}

fn same_id(a, b) { a != () && b != () && parse_int(`${a}`) == parse_int(`${b}`) }
fn opt_int(v) { if v == () { () } else { parse_int(`${v}`) } }

// Names for the tracking lines, read from the rows (a task's own name columns are computed
// by the database and may lag behind a write in the same save).
fn partner_label(w, id) {
    if id == () { return "None"; }
    let p = w.partners.get(parse_int(`${id}`));
    if p == () || p.name == () { "None" } else { p.name }
}
fn project_label(w, id) {
    if id == () { return "None"; }
    let p = w.projects.get(parse_int(`${id}`));
    if p == () || p.label == () { "None" } else { p.label }
}
fn line_label(w, t) {
    if t.sale_line_id == () { return "None"; }
    if t.sale_line_label != () { return t.sale_line_label; }
    let l = w.sale_lines.get(parse_int(`${t.sale_line_id}`));
    if l == () { "None" } else { sl::sale_line_label(l) }
}

// Moving task `t` (its row) to `project` (a `project` row), by `author` (a person row).
// Refuses with fail(). Returns () when the project doesn't change, else #{ patch, lines,
// stage_change (st::stage_change's answer, or () when the stage stays), old_stage, new_stage,
// task } where `task` is `t` with the move applied (names included), for a customer change
// in the same save.
fn project_change(w, t, project, author, at) {
    if project == () { fail("A task always belongs to a project: pick another one"); }
    if same_id(t.project_id, project.id) { return (); }
    prj::require_usable(project, author);
    if t.company_id != () && project.company_id != () && !same_id(t.company_id, project.company_id) {
        fail("That project is in another company");
    }
    if t.has_timesheets == true { fail(time_lock()); }
    let pid = parse_int(`${project.id}`);
    let patch = #{ project_id: pid, company_id: opt_int(project.company_id) };
    let lines = [#{ seq: 4, label: "Project", old: project_label(w, t.project_id), "new": project.label }];
    let after = t;
    after.project_id = pid;
    after.project_name = project.label;
    after.company_id = patch.company_id;

    // Customer (sale_project._compute_partner_id): not billable → none; billable and none yet →
    // the project's; else kept.
    let billable = project.allow_billable == true;
    let customer = if t.partner_id == () { () } else { w.partners.get(parse_int(`${t.partner_id}`)) };
    let old_customer_name = partner_label(w, t.partner_id);
    if !billable {
        if t.partner_id != () {
            patch.partner_id = ();
            patch.partner_phone = ();
            lines.push(#{ seq: 10, label: "Customer", old: old_customer_name, "new": "None" });
        }
        customer = ();
    } else if t.partner_id == () && project.partner_id != () {
        customer = w.partners.get(parse_int(`${project.partner_id}`));
        if customer != () {
            patch.partner_id = parse_int(`${customer.id}`);
            patch.partner_phone = customer.phone;
            lines.push(#{ seq: 10, label: "Customer", old: "None", "new": customer.name });
        }
    }
    after.partner_id = if customer == () { () } else { parse_int(`${customer.id}`) };
    after.partner_name = if customer == () { () } else { customer.name };

    // Sales order item (_compute_sale_line): none on a project that isn't billable; a line
    // already set stays; else the rule of lib/sale_line.rhai.
    let line = ();
    if billable && customer != () {
        if t.sale_line_id != () {
            line = #{ sale_line_id: parse_int(`${t.sale_line_id}`), sale_order_id: opt_int(t.sale_order_id), label: line_label(w, t) };
        } else {
            line = sl::task_sale_line(project, customer, patch.company_id, w.sale_lines);
        }
    }
    let new_line_id = if line == () { () } else { line.sale_line_id };
    if opt_int(t.sale_line_id) != new_line_id {
        patch.sale_line_id = new_line_id;
        patch.sale_order_id = if line == () { () } else { line.sale_order_id };
        lines.push(#{ seq: 100, label: "Sales Order Item", old: line_label(w, t), "new": if line == () { "None" } else { line.label } });
    }
    after.sale_line_id = new_line_id;
    after.sale_order_id = if line == () { () } else { line.sale_order_id };
    after.sale_line_label = if line == () { () } else { line.label };

    // Milestone: another project's milestone is reset.
    if t.milestone_id != () {
        patch.milestone_id = ();
        lines.push(#{ seq: 21, label: "Milestone", old: if t.milestone_name == () { "None" } else { t.milestone_name }, "new": "None" });
        after.milestone_id = ();
    }

    // Stage: kept when the new project has it (the duration re-stamped), else its first.
    let stage_change = ();
    let old_stage = ();
    let new_stage = ();
    // P07 review #1: an archived stage (link row kept) is not the new project's.
    let current = if t.stage_id == () { () } else { w.stages.get(parse_int(`${t.stage_id}`)) };
    let keeps = current != () && current.active != false && w.columns.where("project_id", pid).where("type_id", parse_int(`${t.stage_id}`)).count() > 0;
    let first = if keeps { () } else { st::first_project_stage(w.columns, w.stages, pid) };
    if keeps {
        patch.duration_tracking = st::duration(t.duration_tracking, parse_int(`${t.stage_id}`), at);
    } else if first != () {
        old_stage = current;
        new_stage = first;
        stage_change = st::stage_change(t, old_stage, new_stage, at);
    } else {
        patch.stage_id = ();
        lines.push(#{ seq: 6, label: "Stage", old: if t.stage_name == () { "None" } else { t.stage_name }, "new": "None" });
    }
    #{ patch: patch, lines: lines, stage_change: stage_change, old_stage: old_stage, new_stage: new_stage, task: after }
}

// May task `t` get `customer` (a `partner` row, or () for none), picked by `author`? Odoo
// (customer.md): `_ensure_company_consistency_with_partner` refuses a customer of another
// company than the task's, and the field offers only partners the user may read (the partner
// rule: no company, or one of the user's companies). So: a customer without a company always;
// one with a company only when it is the task's company (a task with a company), or one of my
// companies (a task without one). Security review, P02: no longer fails open without a company.
fn customer_allowed(t, customer, author) {
    if customer == () || customer.company_id == () { return true; }
    if t.company_id != () { return same_id(customer.company_id, t.company_id); }
    author != () && acc::has_id(author.company_ids, customer.company_id)
}

// Task `t` (moved already when the same save moves it) getting `customer` (a `partner` row, or
// () to clear it) on `project` (its project row). Returns () when nothing changes, else
// #{ patch, lines }: customer, phone, sales order item and order (kept when its order is the
// new customer's, else Odoo's rule).
fn customer_change(w, t, project, customer, author, at) {
    let new_id = if customer == () { () } else { parse_int(`${customer.id}`) };
    if opt_int(t.partner_id) == new_id { return (); }
    if project == () || project.allow_billable != true { fail("Customers are set on billable projects only"); }
    if t.has_timesheets == true { fail(time_lock()); }
    if !customer_allowed(t, customer, author) { fail("That customer belongs to another company"); }
    let patch = #{ partner_id: new_id, partner_phone: if customer == () { () } else { customer.phone } };
    let lines = [#{ seq: 10, label: "Customer", old: partner_label(w, t.partner_id), "new": if customer == () { "None" } else { customer.name } }];
    let line = ();
    if customer != () {
        if sl::keeps_line(w.sale_lines, t.sale_line_id, customer, project) {
            line = #{ sale_line_id: parse_int(`${t.sale_line_id}`), sale_order_id: opt_int(t.sale_order_id), label: line_label(w, t) };
        } else {
            line = sl::task_sale_line(project, customer, t.company_id, w.sale_lines);
        }
    }
    let new_line_id = if line == () { () } else { line.sale_line_id };
    if opt_int(t.sale_line_id) != new_line_id {
        patch.sale_line_id = new_line_id;
        patch.sale_order_id = if line == () { () } else { line.sale_order_id };
        lines.push(#{ seq: 100, label: "Sales Order Item", old: line_label(w, t), "new": if line == () { "None" } else { line.label } });
    }
    #{ patch: patch, lines: lines }
}

// `a` then `b` in one save (move, then customer): patches merged (b wins), one line per field
// from a's old value to b's new one.
fn merge(a, b) {
    if a == () { return b; }
    if b == () { return a; }
    let out = a;
    for k in b.patch.keys() { out.patch[k] = b.patch[k]; }
    for l in b.lines {
        let found = false;
        for i in 0..out.lines.len() {
            if out.lines[i].label == l.label {
                out.lines[i]["new"] = l["new"];
                found = true;
            }
        }
        if !found { out.lines.push(l); }
    }
    out
}

// After the row write: the new project's followers follow the task (their task subtypes
// added, none removed), and its followers of "Task Created" (but the author) get the transfer
// notice (and its event). Returns the notice's message id or ().
fn follow_and_notify(w, tid, old_project, project, author, at) {
    let to = [];
    for f in cr::project_followers(project) {
        fl::subscribe_adding(w.followers, w.follower_subtypes, "project.task", tid, f.partner_id, f.subtypes);
        if f.task_created && f.partner_id != author.partner_id { to.push(#{ partner_id: f.partner_id }); }
    }
    if to.len() == 0 || old_project == () { return (); }
    nt::notify(w, m::transferred(tid, old_project, project, author, at), to, author, at)
}

// Moves the sub-tasks shown under task `tid` along to `project` (Q-F4): each its own move, row
// and ONE tracking message (through the stage writer when its stage resets), its followers.
// Returns the event kinds.
fn carry_subtasks(w, tid, project, author, at) {
    let events = [];
    for sub in shown_under(w.tasks, tid) {
        let ch = project_change(w, sub, project, author, at);
        if ch == () { continue; }
        let sid = parse_int(`${sub.id}`);
        // The task hook stamps write_uid / write_date.
        w.tasks.patch(sid, ch.patch);
        let flow = st::combine(sub, ch.stage_change, ());
        if flow == () {
            w.messages.insert(m::tracking(sid, author, ch.lines, (), (), at));
        } else {
            for l in ch.lines { flow.lines.push(l); }
            let out = wr::write(w, sub, flow, ch.old_stage, ch.new_stage, author, at);
            for e in out.events { events.push(e); }
        }
        for f in cr::project_followers(project) {
            fl::subscribe_adding(w.followers, w.follower_subtypes, "project.task", sid, f.partner_id, f.subtypes);
        }
    }
    events
}

// The sub-tasks shown under task `tid` (display_in_project false), and theirs, active or not:
// they move with it (Q-F4).
fn shown_under(tasks, tid) {
    let out = [];
    for c in tasks.where("parent_id", tid).list() {
        if c.display_in_project == true { continue; }
        out.push(c);
        for g in shown_under(tasks, parse_int(`${c.id}`)) { out.push(g); }
    }
    out
}
