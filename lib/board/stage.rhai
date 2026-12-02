// A new column (project_task_type) as Odoo's create writes it, one place for every writer
// (P07 groundwork, "One stage-defaults helper"): add_column (my column), task/assignees.rhai's
// seven default columns, project/create.rhai's four first columns of a project and add_stage
// (a project board's column). Reads no tables.
// Spec: agents/chunks/P07-columns/notes/groundwork.md.
import "tags" as tg;
import "odoo_mail" as m;

// The insert map: `name` under en_US and, for a writer in another language, theirs too
// (tags.rhai new_tag); `user_id` the owner (() for a project's stage, which has none);
// `sequence`; `fold` true / false, or () to leave it NULL (Odoo's add from a board); `active`;
// the rating defaults Odoo's model gives every stage (`rating_status` stage, monthly,
// `rotting_threshold_days` 0, `auto_validation_state` false, the request deadline now + 30 days
// in whole seconds). The caller inserts it, then patches `label` (the English name) for the
// scenario tests' store, as lib/tags.rhai create does.
fn new_stage(label, lang, user_id, sequence, fold, at) {
    let row = #{
        name: tg::new_tag(label, lang, ()).name,
        sequence: sequence,
        active: true,
        rating_status: "stage",
        rating_status_period: "monthly",
        rotting_threshold_days: 0,
        auto_validation_state: false,
        rating_request_deadline: m::seconds(at.add_days(30)),
    };
    if user_id != () { row.user_id = user_id; }
    if fold != () { row.fold = fold; }
    row
}

// Odoo's seven default personal columns for a user who has none (Inbox … Cancelled, the last
// two folded), numbered 1-7. One insert each: the English name is given as `label` (name.en_US),
// so the store and Postgres get it from the same write.
fn default_personal(user_id, at) {
    let names = ["Inbox", "Today", "This Week", "This Month", "Later", "Done", "Cancelled"];
    let out = [];
    for i in 0..names.len() {
        let s = new_stage(names[i], "en_US", user_id, i + 1, i >= 5, at);
        s.remove("name");
        s.label = names[i];
        out.push(s);
    }
    out
}
