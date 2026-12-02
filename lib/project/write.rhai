// One save of the project page (save_project, P06), as Odoo's project.project write() and its
// mail tracking do it: dates, name (and the analytic account), customer (Billable on, a
// collaborator on a shared project), manager (follows, a notice, a team member), visibility and
// team, company, the task feature switches, tags, description, the tasks' label; then the
// manager's notice, ONE tracking note in Odoo's order, and the account's own tracking note.
// Spec: agents/chunks/P06-project-edit/notes/project-form.md, visibility-and-team.md,
// settings.md.
import "project" as pj;
import "odoo_mail" as m;
import "mail/followers" as fl;
import "mail/notify" as nt;
import "tags" as tg;
import "record_fields" as rf;
import "task/move" as mv;
import "task_access" as acc;
import "project/account" as acct;
import "project/visibility" as vis;
import "project/features" as ft;

// Odoo's tracking order: (tracking sequence, field name). Email and Phone (1, 2) first, then
// the sequence-100 fields by name.
fn seq(field) {
    switch field {
        "email" => 1,
        "phone" => 2,
        "date" => 101,
        "name" => 102,
        "partner_id" => 103,
        "privacy_visibility" => 104,
        "user_id" => 105,
        _ => 200
    }
}

fn given(v) { v != () }

// An ISO date ("2026-12-31…") or () for empty.
fn day(v) {
    if v == () { return (); }
    let s = `${v}`;
    s.trim();
    if s == "" { return (); }
    s.sub_string(0, 10)
}

// 0, "" or "0" mean "none" for a picked id.
fn picked(v) {
    if v == () { return (); }
    let s = `${v}`;
    if s == "" || s == "0" { return (); }
    parse_int(s)
}

// The date rule of the dialog and the form: both or neither, the end not before the start.
fn check_dates(ds, de) {
    if (ds == ()) != (de == ()) { fail("Pick both dates, or neither"); }
    if ds != () && de < ds { fail("The end date can't be before the start date"); }
}

// A person who may manage or join a project of `company_id`: an active internal user working
// there (any company when it is ()).
fn works_for(person, company_id) {
    if person == () || person.active != true || person.share == true { return false; }
    company_id == () || acc::has_id(person.company_ids, company_id)
}

fn company_name(h, cid) {
    let c = if cid == () { () } else { h.companies.get(cid) };
    if c == () { "that company" } else { c.name }
}

fn partner_of(h, id) { if id == () { () } else { h.partners.get(parse_int(`${id}`)) } }

fn person_name(h, uid) {
    if uid == () { return (); }
    let u = h.people.get(parse_int(`${uid}`));
    if u == () { () } else { u["partner.name"] }
}

// Saves `args` (only the changed fields) on project `p` (its `project` row). `lang` is the
// writer's language. Returns #{ id, write_date, events }.
fn save(h, p, args, author, lang, at) {
    if p.active != true { fail("This project is archived: unarchive it to change it"); }
    let pid = pj::key(p.id);
    let me = parse_int(`${author.id}`);
    let patch = #{};
    let lines = [];
    let events = [];

    // ---- the values after the save
    let old_ds = day(p.date_start);
    let old_de = day(p.date);
    let ds = if given(args.date_start) { day(args.date_start) } else { old_ds };
    let de = if given(args.date) { day(args.date) } else { old_de };
    // Clearing one clears both (Odoo's form).
    if (given(args.date_start) && ds == ()) || (given(args.date) && de == ()) { ds = (); de = (); }
    check_dates(ds, de);

    let old_name = p.label;
    let name = old_name;
    if given(args.name) {
        name = `${args.name}`;
        name.trim();
        if name == "" { fail("Give the project a name"); }
    }

    let old_company = picked(p.company_id);
    let company = if given(args.company_id) { picked(args.company_id) } else { old_company };
    if company != () && h.companies.get(company) == () { fail("Pick a company from the list"); }
    // A new company must be one I work for (Odoo's company_id domain: the user's companies).
    if company != old_company && company != () && !acc::has_id(author.company_ids, company) { fail("Pick a company from the list"); }

    let old_partner_id = picked(p.partner_id);
    let partner_id = if given(args.partner_id) { picked(args.partner_id) } else { old_partner_id };
    let partner = partner_of(h, partner_id);
    if partner_id != () && partner == () { fail("Pick a customer from the list"); }
    if partner != () && company != () && partner.company_id != () && parse_int(`${partner.company_id}`) != company {
        fail(`This customer belongs to ${company_name(h, parse_int(`${partner.company_id}`))}: pick that company or another customer`);
    }
    // The partner rule is lifted in this action, so the read above proves nothing: a customer of
    // a company I don't work for is refused explicitly (mv::customer_allowed, the task form's rule;
    // Decisions "never rely on a lifted read").
    if (partner_id != old_partner_id || company != old_company) && !mv::customer_allowed(#{ company_id: company }, partner, author) {
        fail("That customer belongs to another company");
    }

    // Odoo's project company follows a new customer's when the project has none (the same stored
    // compute that sets it on create, checked in Odoo 2026-12-02).
    if partner_id != old_partner_id && !given(args.company_id) && company == () && partner != () && partner.company_id != () {
        company = parse_int(`${partner.company_id}`);
    }

    let old_manager = picked(p.user_id);
    let manager = if given(args.user_id) { picked(args.user_id) } else { old_manager };
    let manager_row = if manager == () { () } else { h.people.get(manager) };
    if manager != () && manager != old_manager && !works_for(manager_row, company) {
        if manager_row == () || manager_row.active != true || manager_row.share == true { fail("Pick a manager from the list"); }
        fail(`Pick a manager who works for ${company_name(h, company)}`);
    }
    // A company change drops a manager who doesn't work there (tracked).
    if company != old_company && manager != () && !works_for(manager_row, company) { manager = (); manager_row = (); }

    let old_vis = p.privacy_visibility;
    let visibility = if given(args.privacy_visibility) { `${args.privacy_visibility}` } else { old_vis };
    if !vis::values().contains(visibility) { fail("Pick who can see the project"); }

    // ---- dates
    if ds != old_ds { patch.date_start = ds; }
    if de != old_de {
        patch.date = de;
        lines.push(#{ seq: seq("date"), label: "Expiration Date", old: m::tracking_date(old_de), "new": m::tracking_date(de) });
    }

    // ---- name (+ the account, renamed after the project's tracking)
    let renamed = name != old_name;
    if renamed {
        patch.label = name;
        lines.push(#{ seq: seq("name"), label: "Name", old: old_name, "new": name });
    }

    // ---- customer
    if partner_id != old_partner_id {
        let before = partner_of(h, old_partner_id);
        patch.partner_id = partner_id;
        if partner_id != () { patch.allow_billable = true; }
        let old_email = if before == () { () } else { before.email };
        let new_email = if partner == () { () } else { partner.email };
        if old_email != new_email { lines.push(#{ seq: seq("email"), label: "Email", old: old_email, "new": new_email }); }
        let old_phone = if before == () { () } else { before.phone };
        let new_phone = if partner == () { () } else { partner.phone };
        if old_phone != new_phone { lines.push(#{ seq: seq("phone"), label: "Phone", old: old_phone, "new": new_phone }); }
        lines.push(#{ seq: seq("partner_id"), label: "Customer", old: if before == () { () } else { before.name }, "new": if partner == () { () } else { partner.name } });
        if partner_id != () && vis::for_customers(visibility) && visibility == old_vis { vis::ensure_collaborator(h, pid, partner_id, author, at); }
    }

    // ---- manager
    let manager_changed = manager != old_manager;
    if manager_changed {
        patch.user_id = manager;
        lines.push(#{ seq: seq("user_id"), label: "Project Manager", old: person_name(h, old_manager), "new": if manager_row == () { () } else { manager_row["partner.name"] } });
        if manager_row != () {
            fl::subscribe(h.mail.followers, h.mail.follower_subtypes, "project.project", pid, [manager_row.partner_id],
                fl::default_subtypes(h.subtypes.list(), "project.project", true));
        }
    }

    // ---- visibility and team
    if visibility != old_vis {
        patch.privacy_visibility = visibility;
        lines.push(#{ seq: seq("privacy_visibility"), label: "Visibility", old: vis::label(old_vis), "new": vis::label(visibility) });
        patch.mixin(vis::change(h, p, old_vis, visibility, partner_id, author, at));
    }
    let team = vis::member_ids(h, pid);
    let team_given = given(args.member_ids);
    if team_given {
        team = [];
        for raw in args.member_ids {
            let u = picked(raw);
            if u == () || team.contains(u) { continue; }
            let row = h.people.get(u);
            if !works_for(row, company) { fail(`${if row == () { "That person" } else { row["partner.name"] }} can't join this project's team`); }
            team.push(u);
        }
    }
    if company != old_company {
        let kept = [];
        for u in team { if works_for(h.people.get(u), company) { kept.push(u); } }
        team = kept;
    }
    // The manager is a team member of a team-only project (Odoo's compute).
    if vis::team_only(visibility) && manager != () && (manager_changed || visibility != old_vis || team_given) && !team.contains(manager) {
        team.push(manager);
    }
    if team_given || company != old_company || (vis::team_only(visibility) && manager != ()) {
        vis::set_members(h, pid, team);
    }

    // ---- company (settings.md "Company"; the user's Q-P6-8)
    if company != old_company {
        patch.company_id = company;
        if p.account_id != () {
            let a = h.accounts.get(pj::key(p.account_id));
            if a != () {
                if (a.line_count != () && a.line_count > 0) || (a.project_count != () && a.project_count > 1) {
                    fail("Its analytic account is used elsewhere, so its company can't change here");
                }
                h.accounts.patch(a.id, #{ company_id: company, write_uid: me, write_date: at });
            }
        }
        for t in h.tasks.where("project_id", pid).list() {
            h.tasks.patch(t.id, #{ company_id: company });
            if company == () { continue; }
            for r in h.assignees.where("task_id", parse_int(`${t.id}`)).list() {
                if !works_for(h.people.get(parse_int(`${r.user_id}`)), company) { h.assignees.delete(r.id); }
            }
        }
    }

    // ---- task features (per project only, Q-P6-2)
    if given(args.allow_task_dependencies) && (args.allow_task_dependencies == true) != (p.allow_task_dependencies == true) {
        patch.allow_task_dependencies = args.allow_task_dependencies == true;
        ft::dependencies(h, pid, args.allow_task_dependencies == true, author, at);
    }
    if given(args.allow_recurring_tasks) && (args.allow_recurring_tasks == true) != (p.allow_recurring_tasks == true) {
        patch.allow_recurring_tasks = args.allow_recurring_tasks == true;
        if args.allow_recurring_tasks != true { ft::recurring_off(h, pid); }
    }
    if given(args.allow_milestones) && (args.allow_milestones == true) != (p.allow_milestones == true) {
        patch.allow_milestones = args.allow_milestones == true;
    }
    if given(args.allow_timesheets) && (args.allow_timesheets == true) != (p.allow_timesheets == true) {
        patch.allow_timesheets = args.allow_timesheets == true;
        if args.allow_timesheets == true {
            let q = p;
            q.label = name;
            q.company_id = company;
            q.partner_id = partner_id;
            let aid = ft::timesheets_on(h, q, author, at);
            if aid != () { patch.account_id = aid; }
        }
    }

    // ---- tags (not tracked)
    // (rf::tag_changes, shared with the to-do and task forms; this writes the project's links.)
    if given(args.tag_ids) || given(args.new_tags) {
        let current = [];
        let links = #{};
        for r in h.project_tags.where("project_project_id", pid).list() {
            let t = parse_int(`${r.project_tags_id}`);
            current.push(t);
            links[`${t}`] = r.id;
        }
        let tc = rf::tag_changes(h.tags, current, args.tag_ids, args.new_tags, lang);
        let add = tc.link_add;
        for n in tc.create_tags { add.push(tg::create(h.tags, n.name, lang, n.color)); }
        for t in tc.link_remove { h.project_tags.delete(links[`${t}`]); }
        for t in add { h.project_tags.insert(#{ project_project_id: pid, project_tags_id: t }); }
    }

    // ---- description (rf::description: sanitised, Odoo's formatting kept; no versions on a
    // project), the tasks' label (not tracked)
    if given(args.description) {
        let d = rf::description(p, args.description, #{ history: false, author: author, at: at });
        if d.contains("description") { patch.description = if d.description == "" { () } else { d.description }; }
    }
    if given(args.label_tasks) {
        let l = `${args.label_tasks}`;
        l.trim();
        if l == "" { l = "Tasks"; }
        let names = if type_of(p.label_tasks) == "map" { p.label_tasks } else { #{} };
        let key = tg::lang_of(lang);
        if names[key] != l {
            names[key] = l;
            patch.label_tasks = names;
        }
    }

    if patch.len() > 0 || lines.len() > 0 {
        patch.write_uid = me;
        patch.write_date = at;
        h.projects.patch(pid, patch);
    }

    // ---- messages: the manager's notice, then the one tracking note, then the account's
    if manager_changed && manager_row != () && parse_int(`${manager_row.id}`) != me {
        nt::notify(h.mail, m::project_assigned(pid, name, manager_row, author, at), [manager_row], author, at);
        events.push("notify");
    }
    if lines.len() > 0 {
        h.mail.messages.insert(m::tracking_note("project.project", pid, lines, author, at));
    }
    if renamed && p.account_id != () { acct::rename(h, pj::key(p.account_id), old_name, name, author, at); }

    #{ id: pid, write_date: at, events: events }
}
