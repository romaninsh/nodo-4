// Board and form helpers shared by the row actions, multi_edit, save_todo and create_todo.
// Pure: rows in, patches and tracking lines out (writes stay in the action bodies).
// Spec: agents/chunks/01-board/notes/move-and-priority.md, search-filters-groupby.md,
// list-view.md; agents/chunks/02-form/notes/open-and-save.md, assignees-and-tags.md,
// description.md.
import "odoo_mail" as m;

// Per-field edits. Each returns () when the value doesn't change, #{ refuse: reason } when
// the value is refused, else #{ patch, line }: the todo patch and its tracking line
// #{ seq, label, old, new } for m::tracking (Odoo's tracking sequence and words).

fn apply_priority(row, value) {
    if !["0", "1", "2", "3"].contains(value) { return #{ refuse: "Priority is 0 to 3" }; }
    let old = if row.priority == () { "0" } else { row.priority };
    if old == value { return (); }
    #{ patch: #{ priority: value }, line: #{ seq: 2, label: "Priority", old: m::priority_label(old), "new": m::priority_label(value) } }
}

fn apply_name(row, value) {
    let name = if value == () { "" } else { `${value}` };
    name.trim();
    if name == "" { return #{ refuse: "Give the to-do a title" }; }
    if name == row.name { return (); }
    #{ patch: #{ name: name }, line: #{ seq: 1, label: "Title", old: row.name, "new": name } }
}

// `deadline` is the new value as a datetime or (); the labels are rendered by the caller in
// the author's time zone ("None" for an empty value).
fn apply_deadline(row, deadline, old_label, new_label) {
    let old = if row.date_deadline == () { () } else { m::seconds(date(row.date_deadline)) };
    if old == deadline { return (); }
    #{ patch: #{ date_deadline: deadline }, line: #{ seq: 7, label: "Deadline", old: old_label, "new": new_label } }
}

// The form's done check (Q4): true → 1_done; false → 01_in_progress (only from done).
// Adds `state`: the new state, for the posted message's subtype.
fn apply_state(row, done, at) {
    let old = if row.state == () { "01_in_progress" } else { row.state };
    let next = if done == true {
        if old == "1_done" { return (); }
        "1_done"
    } else {
        if old != "1_done" { return (); }
        "01_in_progress"
    };
    #{
        patch: #{ state: next, date_last_stage_update: m::seconds(at) },
        line: #{ seq: 5, label: "State", old: m::state_label(old), "new": m::state_label(next) },
        state: next,
    }
}

// May this person be assigned? A colleague: active, internal and a To-do user
// (base.group_user_regular), as for mentions and followers (chunk 05, colleagues only).
fn assignable(person) {
    m::colleague(person)
}

fn person_name(p) {
    if p == () { "" } else { let n = p["partner.name"]; if n == () { `${p.login}` } else { n } }
}

// Assignees, as Odoo's m2m write and tracking. `old_ids` the current user ids, `new_ids` the
// full new set (in the order the user picked them), `people` a map id-text → person row
// holding every id of both. Returns #{ refuse } or #{ add, remove, line } (line () when
// nothing changes). The old label lists the users by partner name then login; the new one is
// that list minus the removed users, then the added users in the order given.
fn apply_users(old_ids, new_ids, people) {
    let new_set = [];
    for raw in new_ids {
        let id = parse_int(`${raw}`);
        if !new_set.contains(id) { new_set.push(id); }
    }
    if new_set.len() == 0 { return #{ refuse: "A to-do needs at least one assignee" }; }
    let add = [];
    for id in new_set { if !old_ids.contains(id) { add.push(id); } }
    let remove = [];
    for id in old_ids { if !new_set.contains(id) { remove.push(id); } }
    for id in add {
        let p = people[`${id}`];
        if p == () { return #{ refuse: `User ${id} can't be assigned` }; }
        if !assignable(p) { return #{ refuse: `${person_name(p)} can't be assigned` }; }
    }
    if add.len() == 0 && remove.len() == 0 { return #{ add: add, remove: remove, line: () }; }

    // Old list in res_users order (partner name, login).
    let sorted = [];
    for id in old_ids {
        let p = people[`${id}`];
        let e = #{ id: id, name: person_name(p), lname: person_name(p).to_lower(), login: if p == () { "" } else { `${p.login}` } };
        let i = 0;
        while i < sorted.len() && (sorted[i].lname < e.lname || (sorted[i].lname == e.lname && sorted[i].login <= e.login)) { i += 1; }
        sorted.insert(i, e);
    }
    let old_names = [];
    let new_names = [];
    for s in sorted {
        old_names.push(s.name);
        if !remove.contains(s.id) { new_names.push(s.name); }
    }
    for id in add { new_names.push(person_name(people[`${id}`])); }
    #{ add: add, remove: remove, line: #{ seq: 3, label: "Assignees", old: join(old_names, ", "), "new": join(new_names, ", ") } }
}

fn join(list, sep) {
    let s = "";
    for i in 0..list.len() { if i > 0 { s += sep; } s += list[i]; }
    s
}

// The parent of a posted message (toggle_done's rule): the newest comment or email, else the
// newest message but assignment notices. `messages` are the to-do's message rows.
fn post_parent(messages) {
    let best = ();
    let fallback = ();
    for x in messages {
        let newer_best = best == () || x.date > best.date || (x.date == best.date && id_after(x.id, best.id));
        if (x.message_type == "comment" || x.message_type == "email") && newer_best { best = x; }
        let newer_fb = fallback == () || x.date > fallback.date || (x.date == fallback.date && id_after(x.id, fallback.id));
        if x.message_type != "user_notification" && newer_fb { fallback = x; }
    }
    let parent = if best != () { best } else { fallback };
    if parent == () { () } else { int_id(parent.id) }
}

// An id as an int; ids the scenario tests' store mints (UUIDs) stay as they are.
fn int_id(id) {
    let out = id;
    try { out = parse_int(`${id}`); } catch { }
    out
}

fn id_after(a, b) {
    let x = int_id(a);
    let y = int_id(b);
    if type_of(x) == type_of(y) { x > y } else { type_of(x) == "string" }
}

// A new to-do row with exactly the values Odoo's create writes (quick add, the form):
// the caller adds name-specific fields (date_assign, deadline, description, state).
fn new_todo_row(name, priority, at) {
    #{
        name: name,
        priority: priority,
        state: "01_in_progress",
        active: true,
        sequence: 10,
        display_in_project: true,
        has_template_ancestor: false,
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
        duration_tracking: #{ d: at.format("%Y-%m-%d %H:%M:%S"), s: 0 },
    }
}

// The user's first active personal stage by (sequence, id), from their stage rows; () when
// they have none (task/assignees.rhai first_column then inserts m::default_stages).
fn first_stage(stages) {
    let first = ();
    for s in stages {
        if s.active == false { continue; }
        if first == () || s.sequence < first.sequence || (s.sequence == first.sequence && parse_int(`${s.id}`) < parse_int(`${first.id}`)) { first = s; }
    }
    if first == () { () } else { parse_int(`${first.id}`) }
}

// Odoo's title for a to-do created without one (project_todo create): the description's
// first plain-text line, without "*", cut to 97 + "..." over 100; else "Untitled to-do".
// Odoo's html2plaintext marks first: <em> → "/", a link gets " [n]", an image "<file> [n]".
fn title_from_description(html) {
    if html == () || html == "" { return "Untitled to-do"; }
    let s = `${html}`;
    s.replace("<em>", "/");
    s.replace("</em>", "/");
    // Links and images, numbered in document order.
    let n = 0;
    let out = "";
    let rest = s;
    loop {
        let a = rest.index_of("</a>");
        let img = rest.index_of("<img");
        if a < 0 && img < 0 { out += rest; break; }
        if img >= 0 && (a < 0 || img < a) {
            let close = rest.index_of(">", img);
            if close < 0 { out += rest; break; }
            let tag = rest.sub_string(img, close - img + 1);
            let src_at = tag.index_of("src=\"");
            let file = "";
            if src_at >= 0 {
                let src = tag.sub_string(src_at + 5);
                let q = src.index_of("\"");
                if q >= 0 { src = src.sub_string(0, q); }
                let parts = src.split("/");
                file = parts[parts.len() - 1];
            }
            n += 1;
            out += rest.sub_string(0, img) + file + " [" + n + "]";
            rest = rest.sub_string(close + 1);
        } else {
            n += 1;
            out += rest.sub_string(0, a) + " [" + n + "]</a>";
            rest = rest.sub_string(a + 4);
        }
    }
    let text = html::text(out);
    text.replace("*", "");
    text.trim();
    let first = text.split("\n")[0];
    while first.contains("  ") { first.replace("  ", " "); }
    first.trim();
    if first == "" { return "Untitled to-do"; }
    if first.len() > 100 { first = first.sub_string(0, 97) + "..."; }
    first
}

// A date the user picked (YYYY-MM-DD or a full timestamp) as a date, or () when it isn't a
// real date between 1900 and 2100 (UX review: a typed 6-digit year reached the database).
// The actions refuse () with DATE_RANGE.
fn valid_day(text) {
    if text == () { return (); }
    let s = `${text}`;
    s.trim();
    if s == "" { return (); }
    let d = ();
    try { d = date(s); } catch { return (); }
    if d.year < 1900 || d.year > 2100 { return (); }
    d
}

fn date_range_message() { "Pick a date between 1900 and 2100" }

// ---------------------------------------------------------------- chunk 04, activities
// Spec: agents/chunks/04-activities/notes/schedule-edit-cancel.md, "Our design".

// May this activity type be used on a to-do? Active, for any model or project.task, and not
// Meeting (Q-A2: no calendar events in nodo-4). `t` is a row of table `activity_type`.
fn offered_type(t) {
    t != () && t.active == true && (t.res_model == () || t.res_model == "project.task") && t.category != "meeting"
}

// The types offered on to-dos, by sequence then id.
fn offered_types(types) {
    let out = [];
    for t in types {
        if !offered_type(t) { continue; }
        let i = 0;
        while i < out.len() && (seq(out[i]) < seq(t) || (seq(out[i]) == seq(t) && parse_int(`${out[i].id}`) < parse_int(`${t.id}`))) { i += 1; }
        out.insert(i, t);
    }
    out
}

// The first offered type (To-Do), or () when there is none.
fn default_type(types) {
    let o = offered_types(types);
    if o.len() == 0 { () } else { o[0] }
}

// What a new activity of this type starts with (mail_activity_type.py:_get_date_deadline and
// the dialog's computes). `previous_deadline` is the done activity's deadline for "Done &
// schedule next", else (); `today` the user's today. date_deadline is "YYYY-MM-DD".
fn activity_defaults(t, previous_deadline, today) {
    let summary = t.summary_label;
    if summary == () || summary == "" { summary = t.label; }
    let count = if t.delay_count == () { 0 } else { t.delay_count };
    let base = if t.delay_from == "previous_activity" && previous_deadline != () { date(previous_deadline) } else { date(today) };
    let d = if count == 0 { date(today) } else {
        switch t.delay_unit {
            "weeks" => base.add_days(7 * count),
            "months" => base.add_months(count),
            _ => base.add_days(count)
        }
    };
    #{
        summary: summary,
        date_deadline: d.format("%Y-%m-%d"),
        user_id: t.default_user_id,
        note: t.default_note_label,
    }
}

// Odoo's card order: state, priority desc, deadline asc (none last), sequence, id desc.
// Each row carries `nid` (its id as an int).
fn cmp(a, b) {
    if a.state != b.state { return if a.state < b.state { -1 } else { 1 }; }
    let pa = if a.priority == () { "0" } else { a.priority };
    let pb = if b.priority == () { "0" } else { b.priority };
    if pa != pb { return if pa > pb { -1 } else { 1 }; }
    if a.date_deadline != b.date_deadline {
        if a.date_deadline == () { return 1; }
        if b.date_deadline == () { return -1; }
        return if a.date_deadline < b.date_deadline { -1 } else { 1 };
    }
    let sa = if a.sequence == () { 0 } else { a.sequence };
    let sb = if b.sequence == () { 0 } else { b.sequence };
    if sa != sb { return if sa < sb { -1 } else { 1 }; }
    if a.nid == b.nid { 0 } else if a.nid > b.nid { -1 } else { 1 }
}

// Insertion sort with cmp (columns hold a handful of cards).
fn odoo_order(rows) {
    let out = [];
    for r in rows {
        let i = 0;
        while i < out.len() && cmp(out[i], r) <= 0 { i += 1; }
        out.insert(i, r);
    }
    out
}

fn seq(r) { if r.sequence == () { 0 } else { r.sequence } }

// The to-dos with these ids, each with `nid`, in one query. The scenario tests' in-memory
// store matches nothing on `where("id", …)` (FEEDBACK.md), so when the query comes back short
// it reads them one by one instead.
// Two handles on `todo`: the first is narrowed by the query, the second reads by id.
fn todos_by_id(todo, todo_by_id, ids) {
    let out = [];
    if ids.len() == 0 { return out; }
    let rows = todo.where("id", "in", ids).list();
    if rows.len() != ids.len() {
        rows = [];
        for id in ids {
            let t = todo_by_id.get(id);
            if t != () { rows.push(t); }
        }
    }
    for t in rows {
        t.nid = parse_int(`${t.id}`);
        out.push(t);
    }
    out
}

// Odoo's web_resequence: `before` is the column as shown before the drop (Odoo order; the
// moved card included when it was already there), `moved` the moved card's row, `after_id`
// the card it was dropped below (() = top). Returns [#{ id, sequence }] to write, every
// rewritten card included even when its number doesn't change.
fn resequence(before, moved, after_id) {
    let tid = moved.nid;
    let old_idx = before.len();
    let rest = [];
    for k in 0..before.len() {
        if before[k].nid == tid { old_idx = k; } else { rest.push(before[k]); }
    }
    let new_idx = 0;
    if after_id != () {
        for k in 0..rest.len() { if rest[k].nid == after_id { new_idx = k + 1; } }
    }
    rest.insert(new_idx, moved);

    let increasing = true;
    for k in 1..before.len() {
        if seq(before[k]) <= seq(before[k - 1]) { increasing = false; }
    }
    let lo = 0;
    let hi = rest.len() - 1;
    if increasing {
        lo = if old_idx < new_idx { old_idx } else { new_idx };
        hi = if old_idx > new_idx { old_idx } else { new_idx };
        if hi > rest.len() - 1 { hi = rest.len() - 1; }
    }
    let base = ();
    for k in lo..=hi {
        if base == () || seq(rest[k]) < base { base = seq(rest[k]); }
    }
    let out = [];
    for k in lo..=hi { out.push(#{ id: rest[k].nid, sequence: base + (k - lo) }); }
    out
}
