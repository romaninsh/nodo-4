// The row rule of the chatter tables keyed on (res_model, res_id): follower, attachment,
// activity (P05, agents/chunks/P05-project-chatter/notes/record-table.md; the user's Q-H6). A
// row is readable when its record is: a to-do or project task todo_detail's rule lets me read,
// or a project Odoo's project read rule lets me read (lib/project.rhai `readable`). Included
// whole as each table's `script:` (a rule script can't import a lib/ helper, and Vantage can't
// say "this relation OR that one": FEEDBACK.md). Raw SQL, so scenario tests can't run it; the
// writers are body-checked actions on the shared exception list.
// Keep in step with table/todo_detail.yaml (the task half), table/project_record.yaml (the
// project half) and table/message.yaml (the same with `model` for `res_model`).
// Companies and groups come from the session (set at sign-in, action/sign_in.yaml).
let me = session.uid;
let partner = session.partner_id;
let mine = "{";
for c in session.company_ids { if mine != "{" { mine += ","; } mine += `${c}`; }
mine += "}";
// A session row keeps the flag as 1 (SQLite); an MCP view or assumed session may pass true.
let manager = session.is_project_manager == true || session.is_project_manager == 1;
let tasks = "SELECT pt.id FROM project_task pt WHERE pt.is_template IS NOT TRUE AND ((pt.project_id IS NULL AND pt.parent_id IS NULL AND (pt.id IN (SELECT r.task_id FROM project_task_user_rel r WHERE r.user_id = {}) OR pt.id IN (SELECT f.res_id FROM mail_followers f WHERE f.res_model = 'project.task' AND f.partner_id = {}))) OR (pt.project_id IS NOT NULL AND (pt.company_id IS NULL OR pt.company_id = ANY(CAST({} AS integer[])))";
let params = [me, partner, mine];
if !manager {
  tasks += " AND (pt.project_id IN (SELECT pp.id FROM project_project pp WHERE pp.privacy_visibility IN ('employees', 'portal')) OR pt.project_id IN (SELECT a.project_project_id FROM project_allowed_internal_users_rel a WHERE a.res_users_id = {}) OR pt.id IN (SELECT r2.task_id FROM project_task_user_rel r2 WHERE r2.user_id = {}) OR pt.id IN (SELECT f2.res_id FROM mail_followers f2 WHERE f2.res_model = 'project.task' AND f2.partner_id = {}))";
  params += [me, me, partner];
}
tasks += "))";
let projects = "SELECT p.id FROM project_project p WHERE (p.company_id IS NULL OR p.company_id = ANY(CAST({} AS integer[])))";
params += [mine];
if !manager {
  projects += " AND (p.privacy_visibility IN ('employees', 'portal') OR p.id IN (SELECT a2.project_project_id FROM project_allowed_internal_users_rel a2 WHERE a2.res_users_id = {}))";
  params += [me];
}
table.with_condition(sql::expr("((res_model = 'project.task' AND res_id::integer IN (" + tasks + ")) OR (res_model = 'project.project' AND res_id::integer IN (" + projects + ")))", params));
table.before_insert(|record| throw "Changed through the chatter's actions only");
table.before_update(|record| throw "Changed through the chatter's actions only");
table.before_delete(|id| throw "Changed through the chatter's actions only");
