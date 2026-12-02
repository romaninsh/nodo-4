// A task's assignees and their personal columns (project.task.user_ids and
// project.task.stage.personal), as Odoo's create and write add them (architecture review #4).
// Writers take table handles: `stages` is table("personal_stage"), `assignees` the link table
// (todo_user, task_user), `followers` / `follower_subtypes` as in mail/followers.rhai.
import "board" as b;
import "mail/followers" as fl;
import "board/stage" as stg;

// The personal columns of `uid`, made sure of: when they have no active one, Odoo's seven
// default columns are inserted (with `extra` merged into each, #{} for none). Returns
// #{ first, created }: the first active column's id, and how many were created.
fn ensure_columns(stages, uid, at, extra) {
    let first = b::first_stage(stages_of(stages, uid));
    if first != () { return #{ first: first, created: 0 }; }
    let n = 0;
    for s in stg::default_personal(uid, at) {
        s.mixin(extra);
        let sid = stages.insert(s);
        if first == () { first = sid; }
        n += 1;
    }
    #{ first: first, created: n }
}

fn stages_of(stages, uid) {
    stages.where("user_id", uid).list()
}

// The first column of `uid`, by (sequence, id); the default columns created when they have
// none ("my first column, or create my default columns").
fn first_column(stages, uid, at) {
    ensure_columns(stages, uid, at, #{}).first
}

// Adds `person` (a person row with `uid` and `partner_id`) as an assignee of (model, res_id):
// their first column (or `person.column_id` when the caller chose one of theirs: My Tasks'
// quick add, P04), the assignee row in it, and a follower with Messages (subtype 1) when they
// don't follow yet. The notice is the caller's (mail/notify.rhai), after its other rows.
fn add_assignee(assignees, stages, followers, follower_subtypes, model, res_id, person, at) {
    let stage = if person.column_id != () { person.column_id } else { first_column(stages, person.uid, at) };
    assignees.insert(#{ task_id: res_id, user_id: person.uid, stage_id: stage });
    fl::subscribe(followers, follower_subtypes, model, res_id, [person.partner_id], [1]);
}
