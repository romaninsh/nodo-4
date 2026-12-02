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

    let tc = tag_changes(ctx.tags, ctx.current_tags, args.tag_ids, args.new_tags, ctx.lang);

    // Description: rf::description (sanitised, never dropping Odoo's formatting, a version).
    let text = #{};
    if args.description != () {
        let src = if ctx.text_row == () { t } else { ctx.text_row };
        text = description(src, args.description, #{ history: ctx.create != true, author: ctx.author, at: ctx.at });
    }
    #{ patch: patch, text: text, lines: lines, add: add, remove: remove, link_add: tc.link_add, link_remove: tc.link_remove, create_tags: tc.create_tags }
}

// Tags of a record form (a to-do, a task, P06 a project): the picked set `tag_ids` (existing
// tags; () keeps `current`), plus `new_tags` names found by name, else to create. `tags` is
// table("tag"). Each caller writes its own link rows (task_tag, project_tag). Returns
// #{ link_add, link_remove (tag ids), create_tags (#{ name, color } to create) }.
fn tag_changes(tags, current, tag_ids, new_tags, lang) {
    let target = [];
    if tag_ids != () {
        for raw in tag_ids {
            let id = parse_int(`${raw}`);
            if target.contains(id) { continue; }
            if tags.get(id) == () { fail("Pick a tag from the list"); }
            target.push(id);
        }
    } else {
        target = current;
    }
    let create_tags = [];
    let names = tg::clean_names(new_tags);
    if names.len() > 0 {
        let all_tags = tags.list();
        for n in names {
            let id = tg::find(all_tags, n.name, lang, ());
            if id == () { create_tags.push(n); } else if !target.contains(id) { target.push(id); }
        }
    }
    let link_add = [];
    for id in target { if !current.contains(id) { link_add.push(id); } }
    let link_remove = [];
    for id in current { if !target.contains(id) { link_remove.push(id); } }
    #{ link_add: link_add, link_remove: link_remove, create_tags: create_tags }
}

// An HTML description as typed (`raw`) over the stored one (`src.description`), for a to-do, a
// task or (P06) a project: sanitised as Odoo's Html fields are (html::sanitize is an allowlist:
// tab/newline/entity-disguised javascript:, data:text/html, svg, math, forms and handlers are
// dropped; tests/scenarios/project_edit.yaml#description-is-sanitised), never dropping Odoo's formatting
// (a text that had checklists or inline styles and comes back with none is refused), and with a
// version in html_field_history when `opts.history` (to-dos and tasks; a project has none).
// `opts`: #{ history, author, at }. Returns #{ description, html_field_history } with only what
// changed (#{} when nothing did). No tracking line: Odoo doesn't track it.
fn description(src, raw, opts) {
    let text = #{};
    let clean = html::sanitize(`${raw}`);
    let stored = if src.description == () { "" } else { src.description };
    let rich = |x| x.contains("o_checklist") || x.contains("style=");
    if clean != stored && rich.call(stored) && !rich.call(clean) {
        fail("This change would remove the description's checklists and formatting");
    }
    if clean == stored { return text; }
    text.description = clean;
    if opts.history == true {
        let diff = h::make_patch(clean, stored);
        if diff != "" {
            let hist = if src.html_field_history == () { #{} } else { src.html_field_history };
            hist.description = h::revision(src.html_field_history, diff, parse_int(`${opts.author.id}`), opts.author["partner.name"], opts.at);
            text.html_field_history = hist;
        }
    }
    text
}

// Did `f` (fields' answer) change anything?
fn fields_changed(f) {
    f.patch.len() > 0 || f.text.len() > 0 || f.add.len() > 0 || f.remove.len() > 0 || f.link_add.len() > 0 || f.link_remove.len() > 0 || f.create_tags.len() > 0
}
