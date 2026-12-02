// "Convert to Task" (chunk 09): the pure parts of convert_to_task. Helpers read no tables: the
// action passes rows and handles. Spec: agents/chunks/09-convert/notes/convert.md, email.md.
import "odoo_mail" as m;
import "task_access" as acc;

// May `person` pick `project` in the dialog? Odoo's list: active, not a template, not a
// company's internal timesheet project, company empty or one of mine, and readable (managers
// every project; others "employees"/"portal" projects or those they are a team member of).
// The `project` table's row rule says the same in SQL for the picker.
fn pickable(project, person) {
    if project == () || person == () { return false; }
    if project.active != true || project.is_template == true || project.is_internal == true { return false; }
    if project.company_id != () && !acc::has_id(person.company_ids, project.company_id) { return false; }
    person.is_project_manager == true || project.privacy_visibility == "employees" || project.privacy_visibility == "portal"
        || acc::has_id(project.member_ids, person.id)
}

// Odoo's onchange on the project: a to-do that isn't done, cancelled or waiting becomes
// "In Progress", and the write stamps the stage date; otherwise both stay.
fn keeps_state(state) {
    state == "1_done" || state == "1_canceled" || state == "04_waiting_normal"
}

// mail.tracking.duration.mixin: the minutes spent in the old stage added to its total, then
// the new stage and now. `old` is the stored map (a to-do's is #{ d, s: 0 }).
fn duration(old, stage_id, at) {
    let d = if type_of(old) == "map" { old } else { #{} };
    let now_s = at.format("%Y-%m-%d %H:%M:%S");
    if d.s != () && d.d != () {
        let key = `${d.s}`;
        let since = date(`${d.d}`);
        let minutes = (parse_int(at.format("%s")) - parse_int(since.format("%s"))) / 60;
        let before = if d.contains(key) && d[key] != () { parse_int(`${d[key]}`) } else { 0 };
        d[key] = before + minutes;
    }
    d.s = stage_id;
    d.d = now_s;
    d
}

// Text with trailing spaces and newlines removed.
fn rstrip(text) {
    let s = text;
    while s.len() > 0 && (s.ends_with(" ") || s.ends_with("\n") || s.ends_with("\t") || s.ends_with("\r")) {
        s = s.sub_string(0, s.len() - 1);
    }
    s
}

// A signature inside a mail quote: every opening tag gets data-o-mail-quote="1", as Odoo's
// mail rendering marks it.
fn quoted(html) {
    let out = "";
    let rest = `${html}`;
    loop {
        let i = rest.index_of("<");
        if i < 0 { out += rest; break; }
        out += rest.sub_string(0, i);
        rest = rest.sub_string(i);
        let close = rest.index_of(">");
        if close < 0 { out += rest; break; }
        let tag = rest.sub_string(0, close + 1);
        rest = rest.sub_string(close + 1);
        if tag.starts_with("</") || tag.starts_with("<!") || tag.contains("data-o-mail-quote") { out += tag; continue; }
        let name_end = tag.len() - 1;
        for stop in [" ", "/", ">"] {
            let k = tag.index_of(stop, 1);
            if k >= 1 && k < name_end { name_end = k; }
        }
        out += tag.sub_string(0, name_end) + " data-o-mail-quote=\"1\"" + tag.sub_string(name_end);
    }
    out
}

// The stage's email template rendered for a task, as Odoo's QWeb renders the placeholders the
// "Reception of …" template uses: `{{ object.name }}` in the subject, the customer's name
// ("customer" without one) and the author's signature block. Returns #{ subject, body }, or ()
// when the template uses anything else (nodo-4 refuses to write what it can't render).
// `template` is a `mail_template` row; `signature` the author's res_users.signature or ().
fn render(template, task_name, customer_name, signature) {
    if template == () || template.subject == () || template.body_html == () { return (); }
    let subject = if type_of(template.subject) == "map" { template.subject.en_US } else { `${template.subject}` };
    let body = if type_of(template.body_html) == "map" { template.body_html.en_US } else { `${template.body_html}` };
    if subject == () || body == () { return (); }
    subject.replace("{{ object.name }}", `${task_name}`);
    if subject.contains("{{") { return (); }

    // The customer's name.
    let open = "<t t-out=\"object.partner_id.name or 'customer'\">";
    let a = body.index_of(open);
    if a >= 0 {
        let b = body.index_of("</t>", a);
        if b < 0 { return (); }
        let who = if customer_name == () || customer_name == "" { "customer" } else { customer_name };
        body = body.sub_string(0, a) + m::escape(who) + body.sub_string(b + 4);
    }

    // The signature block: kept with the signature, gone without one; the whitespace around
    // the <t> goes either way (QWeb's output).
    let sig_open = "<t t-if=\"user.signature\">";
    let s = body.index_of(sig_open);
    if s >= 0 {
        let inner_open = "<t t-out=\"user.signature or ''\">";
        let i = body.index_of(inner_open, s);
        if i < 0 { return (); }
        let i_end = body.index_of("</t>", i);
        if i_end < 0 { return (); }
        let block_end = body.index_of("</t>", i_end + 4);
        if block_end < 0 { return (); }
        let has_sig = signature != () && html::text(`${signature}`) != "";
        let before = rstrip(body.sub_string(0, s));
        let after = body.sub_string(block_end + 4);
        if has_sig {
            let inner = body.sub_string(s + sig_open.len(), i - s - sig_open.len())
                + quoted(signature)
                + body.sub_string(i_end + 4, block_end - i_end - 4);
            body = before + rstrip(inner) + after;
        } else {
            body = before + after;
        }
    }
    if body.contains("t-out") || body.contains("t-if") || body.contains("t-esc") || body.contains("{{") { return (); }
    #{ subject: subject, body: body }
}

// The "Reception of …" message: a note posted by the template (auto_comment), under the
// tracking message, with Odoo's light layout and no signature of its own.
fn template_message(task_id, rendered, author, parent_id, at) {
    #{
        model: "project.task",
        res_id: task_id,
        message_type: "auto_comment",
        subtype_id: 2,
        subject: rendered.subject,
        body: rendered.body,
        author_id: author.partner_id,
        email_from: m::email_from(author),
        reply_to: m::email_from(author),
        email_layout_xmlid: "mail.mail_notification_light",
        email_add_signature: false,
        reply_to_force_new: false,
        record_company_id: author.company_id,
        message_id: m::message_id(task_id),
        parent_id: parent_id,
        date: m::seconds(at),
    }
}

// "Task Converted from To-Do" for the project followers subscribed to its "Task Created"
// (Odoo's message_notify in project.task write). None follow it in the demo: written from the
// code, not checked against an Odoo row.
fn converted_notice(task_id, author, at) {
    #{
        model: "project.task",
        res_id: task_id,
        message_type: "user_notification",
        subtype_id: 2,
        is_internal: true,
        body: "<p>Task Converted from To-Do</p>",
        email_layout_xmlid: "mail.mail_notification_layout",
        author_id: author.partner_id,
        email_from: m::email_from(author),
        reply_to: m::email_from(author),
        record_company_id: author.company_id,
        email_add_signature: true,
        message_id: m::notify_message_id(),
        date: m::seconds(at),
    }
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
