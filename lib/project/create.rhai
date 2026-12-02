// A new project, as Odoo's project.project create() writes it with hr_timesheet, sale_project and
// sale_timesheet installed (P06; projects 16 and 18 in Odoo): the analytic account, the alias,
// the project with Odoo's defaults, the customer as collaborator on a shared project, "Project
// created", the manager following it, and the four first columns (Q-P6-1). The New project
// dialog (create_project) and later templates create through here.
// Spec: agents/chunks/P06-project-edit/notes/new-project.md, groundwork.md.
import "odoo_mail" as m;
import "mail/followers" as fl;
import "project/account" as acct;
import "project/visibility" as vis;

// `h` (built by the action): mail (lib/mail/notify.rhai handles), defaults (the project_defaults
// row), projects, accounts, aliases, collaborators, stages, columns, subtypes, companies (table
// handles).

// Odoo's model default for a project's first columns (project.project _default_type_ids): four
// new stages, each its own row, the last folded (the user's Q-P6-1).
fn default_columns(h, project_id, author, at) {
    let names = [["New", 5, false], ["In Progress", 10, false], ["Done", 15, false], ["Cancelled", 20, true]];
    for n in names {
        let sid = h.stages.insert(#{
            name: #{ en_US: n[0] },
            sequence: n[1],
            fold: n[2],
            active: true,
            rating_status: "stage",
            rating_status_period: "monthly",
            rotting_threshold_days: 0,
            auto_validation_state: false,
            rating_request_deadline: m::seconds(at.add_days(30)),
            create_uid: author.id, write_uid: author.id, create_date: at, write_date: at,
        });
        h.stages.patch(sid, #{ label: n[0] });
        h.columns.insert(#{ project_id: project_id, type_id: sid });
    }
}

// Odoo's alias domain for a new alias: the project's company's, else the creator's company's
// (mail.alias.mixin; none is configured in the demo, so NULL as Odoo's rows).
fn alias_domain(h, company_id, author) {
    let cid = if company_id != () { company_id } else { author.company_id };
    let c = if cid == () { () } else { h.companies.get(cid) };
    if c == () { () } else { c.alias_domain_id }
}

// Creates the project. `vals`: name (trimmed, not empty), partner (a `partner` row or ()),
// company_id (the customer's company, or ()), date_start, date (ISO dates or ()). The caller
// has checked them. Returns the project id.
fn create(h, vals, author, at) {
    let d = h.defaults;
    let stamps = #{ create_uid: author.id, write_uid: author.id, create_date: at, write_date: at };
    let partner_id = if vals.partner == () { () } else { parse_int(`${vals.partner.id}`) };

    // 1. The analytic account (timesheets are on by default).
    let account_id = acct::create(h, vals.name, vals.company_id, partner_id, author, at);

    // 2. The alias, written before the project and pointed at it after (Odoo's two steps).
    let alias = #{
        alias_model_id: d.task_model_id,
        alias_parent_model_id: d.project_model_id,
        alias_defaults: "{}",
        alias_contact: "everyone",
        alias_status: "not_tested",
        alias_incoming_local: false,
        alias_domain_id: alias_domain(h, vals.company_id, author),
    };
    alias.mixin(stamps);
    let alias_id = h.aliases.insert(alias);

    // 3. The project with Odoo's defaults.
    let row = #{
        name: #{ en_US: vals.name },
        label_tasks: #{ en_US: "Tasks" },
        privacy_visibility: "portal",
        user_id: author.id,
        sequence: 10,
        active: true,
        last_update_status: "to_define",
        stage_id: d.project_stage_id,
        date_last_stage_update: m::seconds(at),
        duration_tracking: #{ d: at.format("%Y-%m-%d %H:%M:%S"), s: d.project_stage_id },
        allow_timesheets: true,
        account_id: account_id,
        alias_id: alias_id,
        timesheet_product_id: d.timesheet_product_id,
        billing_type: "not_billable",
        // sale_project's onchange: a customer makes it billable (Q-P6-3).
        allow_billable: partner_id != (),
        partner_id: partner_id,
        date_start: vals.date_start,
        date: vals.date,
        company_id: vals.company_id,
    };
    row.mixin(stamps);
    let pid = h.projects.insert(row);
    h.projects.patch(pid, #{ label: vals.name });
    h.aliases.patch(alias_id, #{ alias_parent_thread_id: pid, alias_defaults: "{'project_id': " + pid + "}" });

    // 4. The customer may see a shared project.
    if partner_id != () { vis::ensure_collaborator(h, pid, partner_id, author, at); }

    // 5. "Project created"; the manager (the creator) follows.
    h.mail.messages.insert(m::logged("project.project", pid, "Project created", author, at));
    fl::subscribe(h.mail.followers, h.mail.follower_subtypes, "project.project", pid, [author.partner_id],
        fl::default_subtypes(h.subtypes.list(), "project.project", true));

    // 6. The four first columns (Q-P6-1).
    default_columns(h, pid, author, at);
    pid
}
