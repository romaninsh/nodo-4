// The board orders, one place (P04, review P01 #14; agents/chunks/P04-my-tasks/notes/
// move-in-my-columns.md). Two comparators and ONE insertion sort that takes the comparator by
// name ("todo" | "task"): To-do's move_card and set_priority, the project board's move_task and
// My Tasks' move_my_card all sort through `sorted`. Pure: rows in, rows out. Every row carries
// `nid` (its id as an int).

fn seq(r) { if r.sequence == () { 0 } else { r.sequence } }

// To-do's card order (Odoo's project_todo kanban): state, priority desc, deadline asc (none
// last), sequence, id desc. The same order as table/todo.yaml `board_rank`.
fn todo_cmp(a, b) {
    if a.state != b.state { return if a.state < b.state { -1 } else { 1 }; }
    let pa = if a.priority == () { "0" } else { a.priority };
    let pb = if b.priority == () { "0" } else { b.priority };
    if pa != pb { return if pa > pb { -1 } else { 1 }; }
    if a.date_deadline != b.date_deadline {
        if a.date_deadline == () { return 1; }
        if b.date_deadline == () { return -1; }
        return if a.date_deadline < b.date_deadline { -1 } else { 1 };
    }
    let sa = seq(a);
    let sb = seq(b);
    if sa != sb { return if sa < sb { -1 } else { 1 }; }
    if a.nid == b.nid { 0 } else if a.nid > b.nid { -1 } else { 1 }
}

// The project card order (Odoo's project kanban, also My Tasks): priority desc, sequence,
// state, deadline (none last), id desc. The same order as table/board_task.yaml and
// table/work_card.yaml `board_rank` / `my_rank` (the boards' SQL sort): change them together.
fn task_cmp(a, b) {
    let pa = if a.priority == () { "0" } else { a.priority };
    let pb = if b.priority == () { "0" } else { b.priority };
    if pa != pb { return if pa > pb { -1 } else { 1 }; }
    let sa = seq(a);
    let sb = seq(b);
    if sa != sb { return if sa < sb { -1 } else { 1 }; }
    let ta = if a.state == () { "" } else { a.state };
    let tb = if b.state == () { "" } else { b.state };
    if ta != tb { return if ta < tb { -1 } else { 1 }; }
    if a.date_deadline != b.date_deadline {
        if a.date_deadline == () { return 1; }
        if b.date_deadline == () { return -1; }
        return if `${a.date_deadline}` < `${b.date_deadline}` { -1 } else { 1 };
    }
    if a.nid == b.nid { 0 } else if a.nid > b.nid { -1 } else { 1 }
}

fn cmp(kind, a, b) { if kind == "task" { task_cmp(a, b) } else { todo_cmp(a, b) } }

// Insertion sort with the named comparator (columns hold a handful of cards).
fn sorted(rows, kind) {
    let out = [];
    for r in rows {
        let i = 0;
        while i < out.len() && cmp(kind, out[i], r) <= 0 { i += 1; }
        out.insert(i, r);
    }
    out
}
