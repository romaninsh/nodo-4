// A record form's own fields, as Odoo saves them on a to-do or a project task (P02 review #2,
// lifted from save_todo in P01 review #10): title, stars, deadline, assignees, tags and the
// description with its version. save_todo, save_task and create_task share it (multi_edit
// and P08's sub-task form can follow). Pure but for reads through `ctx`'s handles; the link
// rows are written by the caller (lib/task/write.rhai apply_links for tasks).
import "odoo_mail" as m;
import "board" as b;
import "tags" as tg;
import "html_history" as h;
import "task_access" as acc;

// The deadline as sent ("" clears it): #{ value, old } (datetimes or ()), or () when not sent.
// The caller renders the two labels in the author's time zone (table deadline_label, which a
// lib can't read: FEEDBACK.md) and passes them as ctx.deadline: #{ value, old_label, new_label }.
fn deadline_input(t, raw) {
    if raw == () { return (); }
    let picked = if raw == "" { () } else { b::valid_day(raw) };
    if raw != "" && picked == () { fail(b::date_range_message()); }
    #{
        value: if picked == () { () } else { m::seconds(picked) },
        old: if t.date_deadline == () { () } else { m::seconds(date(t.date_deadline)) },
    }
}

// What saving `args` on record `t` changes. `ctx`: #{ author, people (table("person")), tags
// (table("tag")), old_ids (current assignee uids), current_tags (tag ids), lang, at,
// deadline (deadline_input + labels, or ()), title_refusal (the empty-title words),
// check_company (tasks: a new assignee must be in the task's company), text_row (the row
// holding description and html_field_history: a to-do's todo_text, else `t`), create (a new
// record: no description version, an empty assignee list is no change) }.
// Refuses with fail(). Returns #{ patch, text (description, html_field_history), lines, add
// (person rows with `uid`), remove (uids), link_add, link_remove (tag ids), create_tags }.
fn fields(t, args, ctx) {
    let me = parse_int(`${ctx.author.id}`);
    let patch = #{};
    let lines = [];
    if args.name != () {
        let c = b::apply_name(t, args.name);
        if c != () && c.refuse != () { fail(if ctx.title_refusal == () { c.refuse } else { ctx.title_refusal }); }
        if c != () { for k in c.patch.keys() { patch[k] = c.patch[k]; } lines.push(c.line); }
    }
    if args.priority != () {
        let c = b::apply_priority(t, `${args.priority}`);
        if c != () && c.refuse != () { fail(c.refuse); }
        if c != () { for k in c.patch.keys() { patch[k] = c.patch[k]; } lines.push(c.line); }
    }
    if ctx.deadline != () {
        let c = b::apply_deadline(t, ctx.deadline.value, ctx.deadline.old_label, ctx.deadline.new_label);
        if c != () { for k in c.patch.keys() { patch[k] = c.patch[k]; } lines.push(c.line); }
    }

    // Assignees. On a task, Odoo's Assignees field offers only active internal users of the
    // task's company (user_ids domain: company_id =? task.company_id OR company_ids in it;
    // portal users only as project-sharing editors, which apply_users refuses with all portal
    // users). Odoo's write doesn't check it again, so a new assignee outside it is refused here
    // rather than written; existing ones stay, as in Odoo.
    let add = [];
    let remove = [];
    if args.user_ids != () && !(ctx.create == true && args.user_ids.len() == 0) {
        let people = #{};
        for id in ctx.old_ids { people[`${id}`] = ctx.people.get(id); }
        for raw in args.user_ids {
            let id = parse_int(`${raw}`);
            if people[`${id}`] == () { people[`${id}`] = ctx.people.get(id); }
        }
        let c = b::apply_users(ctx.old_ids, args.user_ids, people);
        if c.refuse != () { fail(c.refuse); }
        if ctx.check_company == true {
            for id in c.add {
                let p = people[`${id}`];
                let same = p.company_id != () && t.company_id != () && parse_int(`${p.company_id}`) == parse_int(`${t.company_id}`);
                if t.company_id != () && !same && !acc::has_id(p.company_ids, t.company_id) {
                    fail(`${b::person_name(p)} can't be assigned: not in this task's company`);
                }
            }
        }
        remove = c.remove;
        if c.line != () { lines.push(c.line); }
        for id in c.add {
            let u = people[`${id}`];
            u.uid = id;
            add.push(u);
        }
    }

    // Tags: the picked set (existing tags), plus new names (found by name, else created).
    let current_tags = ctx.current_tags;
    let target = [];
    if args.tag_ids != () {
        for raw in args.tag_ids {
            let id = parse_int(`${raw}`);
            if target.contains(id) { continue; }
            if ctx.tags.get(id) == () { fail(`Tag ${id} doesn't exist`); }
            target.push(id);
        }
    } else {
        target = current_tags;
    }
    let create_tags = [];
    let names = tg::clean_names(args.new_tags);
    if names.len() > 0 {
        let all_tags = ctx.tags.list();
        for n in names {
            let id = tg::find(all_tags, n.name, ctx.lang, ());
            if id == () { create_tags.push(n); } else if !target.contains(id) { target.push(id); }
        }
    }
    let link_add = [];
    for id in target { if !current_tags.contains(id) { link_add.push(id); } }
    let link_remove = [];
    for id in current_tags { if !target.contains(id) { link_remove.push(id); } }

    // Description: sanitised, a version when it changed (not on a create), never dropping
    // Odoo's formatting (a text that had checklists or inline styles and comes back with none
    // is refused). No tracking line: Odoo doesn't track it.
    let text = #{};
    if args.description != () {
        let src = if ctx.text_row == () { t } else { ctx.text_row };
        let clean = html::sanitize(`${args.description}`);
        let stored = if src.description == () { "" } else { src.description };
        let rich = |x| x.contains("o_checklist") || x.contains("style=");
        if clean != stored && rich.call(stored) && !rich.call(clean) {
            fail("This change would remove the description's checklists and formatting");
        }
        if clean != stored {
            text.description = clean;
            let diff = if ctx.create == true { "" } else { h::make_patch(clean, stored) };
            if diff != "" {
                let hist = if src.html_field_history == () { #{} } else { src.html_field_history };
                hist.description = h::revision(src.html_field_history, diff, me, ctx.author["partner.name"], ctx.at);
                text.html_field_history = hist;
            }
        }
    }
    #{ patch: patch, text: text, lines: lines, add: add, remove: remove, link_add: link_add, link_remove: link_remove, create_tags: create_tags }
}

// Did `f` (fields' answer) change anything?
fn fields_changed(f) {
    f.patch.len() > 0 || f.text.len() > 0 || f.add.len() > 0 || f.remove.len() > 0 || f.link_add.len() > 0 || f.link_remove.len() > 0 || f.create_tags.len() > 0
}
