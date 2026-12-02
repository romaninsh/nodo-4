// "Convert to Task" (chunk 09): the pure parts of convert_to_task. Helpers read no tables: the
// action passes rows and handles. Spec: agents/chunks/09-convert/notes/convert.md, email.md.
// P03: the stage's template is no longer rendered here: the conversion emits the stage event and
// Send pending emails renders it (lib/mail/templates.rhai).
import "odoo_mail" as m;
import "task/stage" as st;

// Odoo's onchange on the project: a to-do that isn't done, cancelled or waiting becomes
// "In Progress", and the write stamps the stage date; otherwise both stay. (P01: the stage
// writer's rule, lib/task/stage.rhai.)
fn keeps_state(state) { st::keeps_state(state) }

// mail.tracking.duration.mixin (lib/task/stage.rhai).
fn duration(old, stage_id, at) { st::duration(old, stage_id, at) }

// "Task Converted from To-Do" for the project followers subscribed to its "Task Created"
// (Odoo's message_notify in project.task write). None follow it in the demo: written from the
// code, not checked against an Odoo row.
fn converted_notice(task_id, author, at) {
    m::user_notice("project.task", task_id, "<p>Task Converted from To-Do</p>", (), author, at)
}

// The dialog's line: what will happen (approved wireframe, convert.html §2).
fn consequence(title, project, stage_name, customer_name, line_label) {
    let bits = [];
    if stage_name != () { bits.push(`stage ${stage_name}`); }
    if customer_name != () { bits.push(`customer ${customer_name}`); }
    if line_label != () { bits.push(`billed on ${line_label}`); }
    let what = "";
    for i in 0..bits.len() { if i > 0 { what += ", "; } what += bits[i]; }
    let out = `"${title}" becomes a task in ${project.label}`;
    if what != "" { out += ` (${what})`; }
    out += " and leaves your To-do board.";
    if customer_name != () { out += ` ${customer_name} is emailed "Reception of ${title}".`; }
    out
}
