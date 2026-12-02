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
