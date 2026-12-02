// "May I use this project?" (P02 review #5, P01 review #13; moved out of lib/convert.rhai):
// Odoo's list of projects a person may put a task in. The `project` table's row rule says the
// same in SQL for the pickers; the actions that lift it (convert_to_task, quick_add_task,
// create_task, save_task's move, toggle_favorite) ask here. P05 adds who reads and writes a
// project's chatter (readable / writable). Reads no tables.
import "task_access" as acc;

// Active, not a template, not a company's internal timesheet project, company empty or one of
// mine, and readable (managers every project; others "employees"/"portal" projects or those
// they are a team member of).
fn usable(project, person) {
    if project == () || person == () { return false; }
    if project.active != true || project.is_template == true || project.is_internal == true { return false; }
    if project.company_id != () && !acc::has_id(person.company_ids, project.company_id) { return false; }
    person.is_project_manager == true || project.privacy_visibility == "employees" || project.privacy_visibility == "portal"
        || acc::has_id(project.member_ids, person.id)
}

// The one refusal for a project that can't be used.
fn require_usable(project, person) {
    if !usable(project, person) { fail("Pick a project you can see"); }
}

// ---- P05, a project's own chatter (agents/chunks/P05-project-chatter/notes/
// project-chatter-access.md). Odoo's project READ rule (project_comp_rule, the manager rule,
// project_public_members_rule): company empty or one of mine; managers every project; anyone
// else "employees"/"portal" projects or those they are a team member of. Unlike `usable`,
// archived projects, templates and a company's internal project are readable (their chatter
// too), and following a team-only project doesn't open it. table/project_record.yaml says the
// same in SQL.
fn readable(project, person) {
    if project == () || person == () { return false; }
    if project.company_id != () && !acc::has_id(person.company_ids, project.company_id) { return false; }
    person.is_project_manager == true || project.privacy_visibility == "employees" || project.privacy_visibility == "portal"
        || acc::has_id(project.member_ids, person.id)
}

// Odoo's write on a project: project managers only (project users get read).
fn writable(project, person) {
    readable(project, person) && person.is_project_manager == true
}

// ---- P06: create, save, archive, delete (agents/chunks/P06-project-edit/notes/).

// A record id as the tables take it: an integer for Odoo's ids (given as a number or text), as
// it is for anything else (the scenario tests' UUIDs of new rows).
fn key(v) {
    if type_of(v) == "i64" { return v; }
    let s = `${v}`;
    if s == "" || s.contains("-") { return v; }
    parse_int(s)
}

// Am I a project manager? The session's flag, read once at sign-in (Decisions: group membership
// is read at sign-in), the same fact project_record's can_* columns read, so the screen and the
// actions agree (PR #25 review). A session row keeps the flag as 1 (SQLite).
fn session_manager(flag) { flag == true || flag == 1 }

// The person acting, with the session's manager flag in place of the live one.
fn author_of(people, uid, manager_flag) {
    if uid == () { fail("Sign in first"); }
    let author = people.get(uid);
    if author != () { author.is_project_manager = session_manager(manager_flag); }
    author
}

// The project `id` for a manager's action (`what`, the whole phrase: "change projects",
// "add columns"…): refused unless I am a project manager (the session's flag) who can read it.
// Returns #{ p, author }. Also the column actions' gate (lib/project/columns.rhai).
fn require_manage(projects, people, id, uid, manager_flag, what) {
    let author = author_of(people, uid, manager_flag);
    if author == () || author.is_project_manager != true { fail(`Only project managers can ${what}`); }
    if id == () || `${id}` == "" || `${id}` == "0" { fail("Which project?"); }
    let p = projects.get(key(id));
    if p == () || !readable(p, author) { fail("You can't open this project"); }
    #{ p: p, author: author }
}
