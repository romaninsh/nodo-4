// A project board's columns (P07): the gate every column action asks, and the board's columns
// in Odoo's order. A column is a stage (project_task_type with no owner, `task_stage`) linked to
// projects by project_task_type_rel (`project_column`, id "<project>:<stage>"). Stages are
// shared: a change to one is a change on every board that uses it (Q-P7-1).
// Spec: agents/chunks/P07-columns/notes/*.md.
import "project" as pj;

// The gate (column-menu.md "Who"): the project actions' own (pj::require_manage: signed in, a
// project manager by the session's flag, the same fact person.can_manage_columns shows, P06
// review #15, who can read project `project_id` by Odoo's rule, checked there since the rules
// are lifted in these actions), and the project not archived. `what` is the refusal's verb
// ("add", "change"). Returns #{ author, p, pid }.
fn require(people, projects, project_id, uid, manager_flag, what) {
    let c = pj::require_manage(projects, people, project_id, uid, manager_flag, `${what} columns`);
    if c.p.active != true { fail("This project is archived"); }
    c.pid = pj::key(project_id);
    c
}

// The gate for a row action on a `project_column` row: require(), and the column's stage, which
// must be a project's stage (no owner). Returns #{ author, p, pid, sid, stage }.
fn require_column(people, projects, stages, row, uid, manager_flag) {
    let c = require(people, projects, row.project_id, uid, manager_flag, "change");
    let sid = pj::key(row.type_id);
    let stage = stages.get(sid);
    if stage == () || stage.user_id != () { fail("That column isn't on this board"); }
    c.sid = sid;
    c.stage = stage;
    c
}

// The other projects linked to stage `sid` (ids), all of them, readable or not: a shared stage
// is shared whoever can see the other boards. ALL of them only because its callers
// (delete_stage, archive_stage) are on project_column's exception list, which lifts the
// project read rule: a caller not on that list would undercount (P07 review #5). Kept in Rhai
// so the scenario tests compute it.
fn other_projects(columns, sid, pid) {
    let out = [];
    for r in columns.where("type_id", sid).list() {
        let p = pj::key(r.project_id);
        if p != pid && !out.contains(p) { out.push(p); }
    }
    out
}

// This project's columns as its board shows them: active stages, by (sequence, id), each
// #{ nid, sequence } (the shape lib/board.rhai resequence takes). The sequences are the
// stages' own (`stages` is table("task_stage")).
fn board(columns, stages, pid) {
    let cols = [];
    for r in columns.where("project_id", pid).list() {
        let s = stages.get(pj::key(r.type_id));
        if s == () || s.active == false { continue; }
        let c = #{ nid: pj::key(s.id), sequence: if s.sequence == () { 0 } else { s.sequence } };
        let i = 0;
        while i < cols.len() && (cols[i].sequence < c.sequence || (cols[i].sequence == c.sequence && cols[i].nid < c.nid)) { i += 1; }
        cols.insert(i, c);
    }
    cols
}

// The link row of (pid, sid), or ().
fn link(columns, pid, sid) {
    columns.where("project_id", pid).where("type_id", sid).first()
}
