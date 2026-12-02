// Deleting project tasks and what Odoo deletes with them (P02, shared with P06's project
// delete): each task's messages (with notifications and recipients), followers (with subtypes),
// activities, tag links, assignee rows and dependencies; the repeat settings when no other task
// uses them. The database clears sales order lines' link and cascades the rest.
// Spec: agents/chunks/P02-task-form/notes/duplicate-archive-delete.md;
// agents/chunks/P06-project-edit/notes/archive-and-delete.md.
// `h` holds the handles: mail (lib/mail/notify.rhai's map), activities, tasks, task_tags,
// assignees, deps, recurrences.
import "mail/records" as rec;
import "task/links" as lnk;

// `roots` (task rows) and every sub-task under them, any depth and in any project (Odoo's
// _get_all_subtasks before an unlink), each once, deepest first: a sub-task always comes before
// its parent. `tasks` is table("task").
fn with_subtasks(tasks, roots) {
    let all = [];
    let seen = [];
    for r in roots {
        let k = `${r.id}`;
        if !seen.contains(k) { seen.push(k); all.push(r); }
    }
    let i = 0;
    while i < all.len() {
        for s in tasks.where("parent_id", all[i].id).list() {
            let k = `${s.id}`;
            if !seen.contains(k) { seen.push(k); all.push(s); }
        }
        i += 1;
    }
    // Leaves first: a task goes out once none of the remaining ones is its sub-task (roots may
    // themselves be sub-tasks of other roots, so the breadth-first order alone isn't enough).
    let out = [];
    let left = all;
    while left.len() > 0 {
        let parents = [];
        for x in left { if x.parent_id != () { parents.push(`${x.parent_id}`); } }
        let keep = [];
        let moved = false;
        for x in left {
            if parents.contains(`${x.id}`) { keep.push(x); } else { out.push(x); moved = true; }
        }
        if !moved { for x in keep { out.push(x); } break; }
        left = keep;
    }
    out
}

// The refusals Odoo (and nodo, while files are postponed) makes for one task.
fn check(x) {
    if x.has_timesheets == true { fail("Time is logged on this task, so it can't be deleted"); }
    if x.has_files == true { fail("This task has files attached, so it can't be deleted here yet"); }
}

// Deletes the task rows `all` (task rows, in the order given) with their rows, then the repeat
// settings left without a task.
fn delete_tasks(h, all) {
    let recurrences = [];
    for x in all {
        let xid = parse_int(`${x.id}`);
        rec::delete_mail(h.mail, h.activities, "project.task", xid);
        lnk::delete_links(h.task_tags, h.assignees, xid);
        for d in h.deps.where("task_id", xid).list() { h.deps.delete(d.id); }
        for d in h.deps.where("depends_on_id", xid).list() { h.deps.delete(d.id); }
        if x.recurrence_id != () { recurrences.push(parse_int(`${x.recurrence_id}`)); }
        h.tasks.delete(xid);
    }
    // The last task of a repeat deletes its settings.
    for rid in recurrences {
        if h.tasks.where("recurrence_id", rid).count() == 0 && h.recurrences.get(rid) != () {
            h.recurrences.delete(rid);
        }
    }
}
