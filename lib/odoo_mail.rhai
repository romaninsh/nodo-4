// Odoo chatter rows, built as maps for the board and chatter actions to insert.
// Spec: agents/chunks/01-board/notes/create-side-effects.md, toggle-done.md,
// move-and-priority.md; agents/chunks/03-chatter/notes/*.md. Helpers read no tables: the
// action passes what they need.

// Text for an Odoo HTML field (markupsafe's entities).
fn escape(text) {
    let s = `${text}`;
    s.replace("&", "&amp;");
    s.replace("<", "&lt;");
    s.replace(">", "&gt;");
    s.replace("\"", "&#34;");
    s.replace("'", "&#39;");
    s
}

// Odoo's datetimes are whole seconds.
fn seconds(d) {
    date(d.format("%Y-%m-%d %H:%M:%S"))
}

fn digits(n) {
    random_string(1, "123456789") + random_string(n - 1, "0123456789")
}

fn mail_id(part) {
    let n = now();
    `<${digits(15)}.${n.format("%s")}.${n.format("%6f")}${random_string(9, "0123456789")}-openerp-${part}@nodo>`
}

fn message_id(res_id) { record_message_id("project.task", res_id) }

// A message's Message-Id on any record (Odoo's `<…-openerp-<id>-<model>@…>`).
fn record_message_id(model, res_id) { mail_id(`${res_id}-${model}`) }

fn notify_message_id() { mail_id("message-notify") }

// `person` is a row of table `person` (res_users with partner.name / partner.email).
fn email_from(person) {
    let name = person["partner.name"];
    let email = person["partner.email"];
    if email == () || email == "" { `${name}` } else { `"${name}" <${email}>` }
}

// "Task Created" on a new to-do.
fn created(task_id, author, at) {
    #{
        model: "project.task",
        res_id: task_id,
        message_type: "notification",
        subtype_id: 29,
        body: "<div><p>This new task is not part of any project.</p></div>",
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        record_company_id: author.company_id,
        message_id: message_id(task_id),
        email_add_signature: true,
        date: seconds(at),
    }
}

// "Task Created" on a new task of a project (P01; Odoo's message 5332 on task 232).
fn created_in_project(task_id, project_name, author, at) {
    let msg = created(task_id, author, at);
    msg.body = "<div><p>This new task has been created in the \"" + escape(project_name) + "\" project.</p></div>";
    msg
}

// A notice to chosen people (Odoo's message_notify: message_type user_notification, Note,
// internal, threaded as a notify id, with the company and the signature) on (model, res_id).
// `layout` is Odoo's email layout (() for mail.mail_notification_layout). The assignment,
// transfer, follower-invite, activity and conversion notices are built on it (P02 review #3);
// callers set `subject` and other differences on the map.
fn user_notice(model, res_id, body, layout, author, at) {
    #{
        model: model,
        res_id: res_id,
        message_type: "user_notification",
        subtype_id: 2,
        is_internal: true,
        body: body,
        email_layout_xmlid: if layout == () { "mail.mail_notification_layout" } else { layout },
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        record_company_id: author.company_id,
        email_add_signature: true,
        message_id: notify_message_id(),
        date: seconds(at),
    }
}

// "You have been assigned to <title>" for a co-assignee (written once, clean title).
fn assigned(task_id, title, assignee, author, at) {
    let who = escape(assignee["partner.name"]);
    let what = escape(title);
    // Backtick strings take no escapes: the newlines come from "\n".
    let msg = user_notice("project.task", task_id, "<div>\n    Dear " + who + ",\n    <br><br>\n    <span style=\"margin-top:8px\">You have been assigned to the Task " + what + ".</span>\n</div>", (), author, at);
    msg.subject = `You have been assigned to ${title}`;
    // For the event only (nt::notify keeps it out of the row): the email's heading.
    msg.record_name = title;
    msg
}

// Q1: Odoo's inbox only, whatever the person's email setting; never a mail_mail row.
fn inbox_notification(message_id, assignee, author) {
    #{
        author_id: author.partner_id,
        mail_message_id: message_id,
        res_partner_id: assignee.partner_id,
        notification_type: "inbox",
        notification_status: "sent",
        // is_read left NULL, as Odoo writes it (NULL counts as unread).
    }
}

fn state_label(s) {
    switch s {
        "01_in_progress" => "In Progress",
        "02_changes_requested" => "Changes Requested",
        "03_approved" => "Approved",
        "04_waiting_normal" => "Waiting",
        "1_done" => "Done",
        "1_canceled" => "Cancelled",
        _ => ""
    }
}

fn state_subtype(s) {
    switch s {
        "01_in_progress" => 31,
        "02_changes_requested" => 32,
        "03_approved" => 33,
        "04_waiting_normal" => 36,
        "1_done" => 35,
        "1_canceled" => 34,
        _ => 2
    }
}

fn priority_label(p) {
    switch p {
        "1" => "Medium priority",
        "2" => "High priority",
        "3" => "Urgent",
        _ => "Low priority"
    }
}

// One tracking line: `old → <b>new</b> <i>(Label)</i>`. An empty value is written `none` when
// it is given ("None": a project's or account's fields, message 5459); with `none` () an empty
// old value leaves the old part out (`→ <b>…`) and an empty new one is blank, as Odoo's template
// does for a task's fields.
fn tracking_line(line, none) {
    let empty = |v| v == () || `${v}` == "";
    let old = if empty.call(line.old) { if none == () { "" } else { none + " " } } else { escape(line.old) + " " };
    let nv = if empty.call(line["new"]) { if none == () { "" } else { none } } else { escape(line["new"]) };
    old + "→ <b>" + nv + "</b> <i>(" + line.label + ")</i>"
}

// The body of one tracking message: `lines` #{ seq, label, old, new } in Odoo's tracking order
// (by seq, stable), joined by <br>, in <div>…\n</div>.
fn tracking_body(lines, none) {
    let sorted = [];
    for l in lines {
        let i = 0;
        while i < sorted.len() && sorted[i].seq <= l.seq { i += 1; }
        sorted.insert(i, l);
    }
    let body = "<div>";
    for i in 0..sorted.len() {
        if i > 0 { body += "<br>"; }
        body += tracking_line(sorted[i], none);
    }
    body + "\n</div>"
}

// ONE tracking message for one save of record (model, res_id), for tasks, projects and
// accounts (P06 review #5). `opts`: #{ none (see tracking_line), new_state, parent_id }. With a
// new state the message is posted with that state's subtype, threaded under `parent_id`, with
// the company and the signature; otherwise it is logged as a note (subtype 2, internal, notify
// message id, no company, no signature).
// Spec: agents/chunks/02-form/notes/open-and-save.md; P06 notes/project-form.md.
fn tracking_message(model, res_id, author, lines, opts, at) {
    let msg = #{
        model: model,
        res_id: res_id,
        message_type: "tracking",
        body: tracking_body(lines, opts.none),
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        date: seconds(at),
    };
    if opts.new_state != () {
        msg.subtype_id = state_subtype(opts.new_state);
        msg.record_company_id = author.company_id;
        msg.message_id = record_message_id(model, res_id);
        msg.email_add_signature = true;
        if opts.parent_id != () { msg.parent_id = opts.parent_id; }
    } else {
        msg.subtype_id = 2;
        msg.is_internal = true;
        msg.message_id = notify_message_id();
        msg.email_add_signature = false;
    }
    msg
}

// A task's tracking (seq: Title 1, Priority 2, Assignees 3, State 5, Deadline 7): empty values
// left out; posted when `new_state` is given, else logged.
fn tracking(task_id, author, lines, new_state, parent_id, at) {
    tracking_message("project.task", task_id, author, lines, #{ none: (), new_state: new_state, parent_id: parent_id }, at)
}

// A state change alone, posted (threaded under `parent_id`, company set).
fn state_tracking(task_id, author, old_state, new_state, parent_id, at) {
    tracking(task_id, author, [#{ seq: 5, label: "State", old: state_label(old_state), "new": state_label(new_state) }], new_state, parent_id, at)
}

// A priority change alone, logged as a note (no parent, no company, no signature).
fn priority_tracking(task_id, author, old_p, new_p, at) {
    tracking(task_id, author, [#{ seq: 2, label: "Priority", old: priority_label(old_p), "new": priority_label(new_p) }], (), (), at)
}

// Any other tracked field alone (Title, Deadline), logged as a note like the priority.
fn field_tracking(task_id, author, label, old_text, new_text, at) {
    let seq = if label == "Title" { 1 } else if label == "Assignees" { 3 } else { 7 };
    tracking(task_id, author, [#{ seq: seq, label: label, old: old_text, "new": new_text }], (), (), at)
}

// The "Task Created" log note on a duplicate (Odoo's _message_log shape).
fn copied(task_id, author, at) {
    #{
        model: "project.task",
        res_id: task_id,
        message_type: "notification",
        subtype_id: 2,
        is_internal: true,
        body: "<p>Task Created</p>",
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        message_id: notify_message_id(),
        email_add_signature: false,
        date: seconds(at),
    }
}

// "Task Transferred from Project <a>…</a> to <a>…</a>" for the new project's followers of its
// "Task Created" (P02, change-project.md: Odoo's message_notify in project.task write). Same
// shape as the conversion's notice (lib/convert.rhai converted_notice). Written from the code,
// not checked against an Odoo row (no demo follower has "Task Created").
// Odoo's link to a record in a message body (P05's project chatter reuses it).
fn record_link(model, id, label) {
    "<a href=\"#\" data-oe-model=\"" + model + "\" data-oe-id=\"" + `${id}` + "\">" + escape(label) + "</a>"
}

fn transferred(task_id, old_project, new_project, author, at) {
    user_notice("project.task", task_id, "<p>Task Transferred from Project " + record_link("project.project", old_project.id, old_project.label) + " to " + record_link("project.project", new_project.id, new_project.label) + "</p>", (), author, at)
}

// ---------------------------------------------------------------- chunk 03, the chatter
// Spec: agents/chunks/03-chatter/notes/send-and-log.md, followers.md.

// May this person be @mentioned or added as a follower? An active internal user with the
// To-do group (Q-C3; the sign-in rule). `person` is a row of table `person`.
fn colleague(person) {
    person != () && person.active == true && person.share != true && person.is_regular == true
}

// Odoo's textwrap.shorten(text, 100, placeholder="..."): whitespace collapsed, whole words
// kept while they fit with the placeholder.
fn shorten(text, width) {
    let words = [];
    for w in `${text}`.split(" ") {
        let x = w;
        x.trim();
        if x != "" { words.push(x); }
    }
    let joined = "";
    for i in 0..words.len() { if i > 0 { joined += " "; } joined += words[i]; }
    if joined.len() <= width { return joined; }
    let out = "";
    for w in words {
        let next = if out == "" { w } else { out + " " + w };
        if next.len() + 3 > width { break; }
        out = next;
    }
    out + "..."
}

// A link as Odoo's linkify writes it; a bare host gets its "/" (https://example.com/).
fn url_link(url) {
    let href = url;
    let scheme = href.index_of("://");
    if scheme >= 0 && href.index_of("/", scheme + 3) < 0 { href += "/"; }
    `<a target="_blank" rel="noreferrer noopener" href="${escape(href)}">${escape(url)}</a>`
}

fn mention_link(partner_id, name) {
    `<a href="/odoo/res.partner/${partner_id}" class="o_mail_redirect" data-oe-id="${partner_id}" data-oe-model="res.partner" target="_blank">@${escape(name)}</a>`
}

// Text without links: escaped, each "@<name>" of a mentioned partner a mention link, newlines
// as <br>. `ms` is sorted longest name first, so "@Sam" never eats "@Sam Newman".
fn plain_html(seg, ms) {
    let e = escape(seg);
    for i in 0..ms.len() { e.replace("@" + escape(ms[i].name), `[[nodo-mention-${i}]]`); }
    for i in 0..ms.len() { e.replace(`[[nodo-mention-${i}]]`, mention_link(ms[i].partner_id, ms[i].name)); }
    e.replace("\n", "<br>");
    e
}

// The stored body for text typed in the composer. `mentions` are #{ partner_id, name }.
fn html_body(text, mentions) {
    let s = `${text}`;
    s.replace("\r", "");
    s.trim();
    let ms = [];
    for m in mentions {
        let i = 0;
        while i < ms.len() && ms[i].name.len() >= m.name.len() { i += 1; }
        ms.insert(i, m);
    }
    let out = "";
    let rest = s;
    loop {
        let a = rest.index_of("http://");
        let b = rest.index_of("https://");
        let i = if a < 0 { b } else if b < 0 { a } else if a < b { a } else { b };
        if i < 0 { out += plain_html(rest, ms); break; }
        out += plain_html(rest.sub_string(0, i), ms);
        let tail = rest.sub_string(i);
        let end = tail.len();
        for stop in [" ", "\n", "\t"] {
            let k = tail.index_of(stop);
            if k >= 0 && k < end { end = k; }
        }
        out += url_link(tail.sub_string(0, end));
        rest = tail.sub_string(end);
    }
    "<p>" + out + "</p>"
}

// The marker Odoo appends to an edited (or deleted) message.
fn edited_span(at) {
    `<span class="o-mail-Message-edited" data-o-datetime="${at.format("%Y-%m-%d %H:%M:%S")}"></span>`
}

// An edited body: the marker inside the closing </p>.
fn with_edited(body, at) {
    let b = `${body}`;
    if b.ends_with("</p>") {
        b.sub_string(0, b.len() - 4) + edited_span(at) + "</p>"
    } else {
        b + edited_span(at)
    }
}

// A Send message (note false: subtype Messages) or Log note (note true: subtype Notes) on
// record (model, res_id), `label` its name, `author` a person row. Odoo writes the record's
// name as the subject on a task (5306) and none on a project (5442, 5443): P05 groundwork #5.
fn comment(model, res_id, label, author, body, note, parent_id, at) {
    let rid = parse_int(`${res_id}`);
    let msg = #{
        model: model,
        res_id: rid,
        message_type: "comment",
        subtype_id: if note == true { 2 } else { 1 },
        body: body,
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        record_company_id: author.company_id,
        email_add_signature: true,
        message_id: record_message_id(model, rid),
        date: seconds(at),
    };
    if model == "project.task" { msg.subject = shorten(label, 100); }
    if parent_id != () { msg.parent_id = parent_id; }
    msg
}

// "You’ve been added as a follower of <title>" (Add Followers with Notify) on (model, res_id),
// no parent.
fn invite(model, res_id, title, text, author, at) {
    let t = escape(`${text}`);
    t.replace("\r", "");
    t.replace("\n", "<br>");
    let msg = user_notice(model, res_id, "<div data-oe-version=\"2.0\">" + t + "</div>", "mail.mail_notification_invite", author, at);
    msg.subject = "You’ve been added as a follower of " + title;
    msg.email_add_signature = false;
    msg.reply_to_force_new = true;
    // For the event only (nt::notify keeps it out of the row): the email's heading.
    msg.record_name = title;
    msg
}

// Follower rows and default subtypes: lib/mail/followers.rhai.

// A deadline as Odoo writes it in UTC: "Dec 5, 2026, 9:00 AM (GMT+00:00)". Other time zones
// come from table deadline_label (Postgres); this is its UTC fallback.
fn deadline_utc(d) {
    d.format("%b %-d, %Y, %-I:%M %p") + " (GMT+00:00)"
}

// ---------------------------------------------------------------- chunk 04, activities
// Spec: agents/chunks/04-activities/notes/schedule-edit-cancel.md, mark-done.md,
// add-a-todo-wizard.md.

// Text inside Odoo's stored HTML as its sanitiser leaves it: only &, < and > are entities
// (quotes and apostrophes stay as they are, as in messages 5215-5219).
fn text_escape(text) {
    let s = `${text}`;
    s.replace("&", "&amp;");
    s.replace("<", "&lt;");
    s.replace(">", "&gt;");
    s
}

// A note typed in nodo-4's plain box (Q-A5), stored as Odoo's editor stores it (activity 105):
// one block per line, the first `<div data-oe-version="2.0">`, the rest `<div>`, joined with
// nothing between them; an empty line is `<div><br></div>`. () for empty text.
fn note_html(text) {
    if text == () { return (); }
    let s = `${text}`;
    s.replace("\r", "");
    let check = s;
    check.trim();
    if check == "" { return (); }
    let lines = s.split("\n");
    let out = "";
    for i in 0..lines.len() {
        let inner = if lines[i] == "" { "<br>" } else { text_escape(lines[i]) };
        out += if i == 0 { "<div data-oe-version=\"2.0\">" } else { "<div>" };
        out += inner + "</div>";
    }
    out
}

// The plain text of a note when it is exactly what note_html would write for it, else ()
// (formatting Odoo wrote: shown read-only and never rewritten). An empty note is "".
fn plain_note(html) {
    if html == () || html == "" { return ""; }
    let s = `${html}`;
    let head = "<div data-oe-version=\"2.0\">";
    if !s.starts_with(head) || !s.ends_with("</div>") { return (); }
    let body = "<div>" + s.sub_string(head.len());
    let parts = body.split("</div>");
    // The text after the last </div> is "".
    if parts[parts.len() - 1] != "" { return (); }
    let lines = [];
    for i in 0..parts.len() - 1 {
        let p = parts[i];
        if !p.starts_with("<div>") { return (); }
        let inner = p.sub_string(5);
        if inner == "<br>" { lines.push(""); continue; }
        if inner.contains("<") || inner.contains(">") { return (); }
        let t = inner;
        t.replace("&lt;", "<");
        t.replace("&gt;", ">");
        t.replace("&amp;", "&");
        lines.push(t);
    }
    let text = "";
    for i in 0..lines.len() { if i > 0 { text += "\n"; } text += lines[i]; }
    if note_html(text) != s { return (); }
    text
}

// A date as en_US writes it: MM/DD/YYYY.
fn us_date(d) {
    date(d).format("%m/%d/%Y")
}

// What Odoo's templates call a record's model ("Task", "Project").
fn model_word(model) {
    if model == "project.project" { "Project" } else { "Task" }
}

// The "assigned to you" notice (template mail.message_activity_assigned), as message 5215, on
// record (model, res_id). `summary` is the activity's summary, else the type's name;
// `assignee` and `author` are person rows; `deadline` the activity's date.
fn activity_assigned(model, res_id, res_name, summary, assignee, author, deadline, at) {
    let body = "<div style=\"margin:0px; padding:0px; font-size:13px\">\n    \n    Dear <span>" + text_escape(assignee["partner.name"]) + "</span>,\n    <br><br>\n    <p>\n        <span>" + text_escape(author["partner.name"]) + "</span>\n        has just assigned you the following activity on document\n        \"" + text_escape(res_name) + "\" (" + model_word(model) + "):\n        </p><ul>\n            <li>\n                <span>" + text_escape(summary) + "</span>\n                - deadline: <span>" + us_date(deadline) + "</span>\n            </li>\n        </ul>\n    \n</div>";
    let msg = user_notice(model, res_id, body, (), author, at);
    msg.subject = "\"" + res_name + ": " + summary + "\" assigned to you";
    msg.record_name = res_name;
    msg
}

// The done message's body (template mail.message_activity_done), as messages 5216-5219.
// `originally` is the assignee's name when it wasn't me, else ().
fn activity_done_body(icon, summary, note, feedback, originally) {
    let icon_attr = if icon == () || icon == "" { "" } else { " data-icon=\"" + icon + "\"" };
    let body = "<div>\n    <p class=\"o_mail_activity_title mb-1\">\n        <span class=\"oi oi-fw oi-filled\"" + icon_attr + "></span>";
    if summary != () && summary != "" {
        body += "\n        <span>" + text_escape(summary) + "</span>";
    }
    if originally != () {
        body += "\n         (originally assigned to <span>" + text_escape(originally) + "</span>)";
    }
    body += "\n    </p>";
    let note_text = if note == () { "" } else { html::text(`${note}`) };
    note_text.trim();
    if note_text != "" {
        body += "\n    <div class=\"o_mail_activity_note pb-2\">\n        <div class=\"fst-italic\">" + note + "</div>\n    </div>";
    }
    let fb = if feedback == () { "" } else { `${feedback}` };
    fb.replace("\r", "");
    let fb_check = fb;
    fb_check.trim();
    if fb_check != "" {
        let lines = fb.split("\n");
        let joined = "";
        for i in 0..lines.len() {
            if i > 0 { joined += "\n            <br>\n            "; }
            joined += text_escape(lines[i]);
        }
        body += "\n    <div>\n            " + joined + "\n    </div>";
    }
    body + "\n</div>"
}

// The done message: posted on record (model, res_id) with subtype Activities (3), no subject,
// not flagged internal (Odoo leaves is_internal NULL). `activity` is the activity row.
fn activity_done(model, res_id, activity, icon, feedback, originally, author, parent_id, at) {
    let msg = #{
        model: model,
        res_id: res_id,
        message_type: "notification",
        subtype_id: 3,
        mail_activity_type_id: parse_int(`${activity.activity_type_id}`),
        body: activity_done_body(icon, activity.summary, activity.note, feedback, originally),
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        record_company_id: author.company_id,
        email_add_signature: true,
        message_id: record_message_id(model, res_id),
        date: seconds(at),
    };
    if parent_id != () { msg.parent_id = parent_id; }
    msg
}

// ---------------------------------------------------------------- P06, projects
// Spec: agents/chunks/P06-project-edit/notes/new-project.md, project-form.md.

// A log note Odoo's _message_log writes on a create ("Project created", "Analytic Account
// created": messages 5457, 5458): notification, Note, internal, a notify message id, no company,
// no signature, no subject.
fn logged(model, res_id, text, author, at) {
    #{
        model: model,
        res_id: res_id,
        message_type: "notification",
        subtype_id: 2,
        is_internal: true,
        body: "<p>" + escape(text) + "</p>",
        author_id: author.partner_id,
        email_from: email_from(author),
        reply_to: email_from(author),
        message_id: notify_message_id(),
        email_add_signature: false,
        date: seconds(at),
    }
}

// A project's or analytic account's tracking note (seq: Odoo's tracking sequence, then field
// name): an empty value written "None" on either side (message 5459); always logged.
fn tracking_note(model, res_id, lines, author, at) {
    tracking_message(model, res_id, author, lines, #{ none: "None", new_state: (), parent_id: () }, at)
}

// "You have been assigned to the Project <name>" to a new project manager (message 5450), with
// the project's new name.
fn project_assigned(project_id, name, manager, author, at) {
    let body = "<span><span>Dear " + escape(manager["partner.name"]) + ",</span>\n    <br><br>\n    <span style=\"margin-top:8px\">You have been assigned to the Project " + escape(name) + ".</span>\n    <br></span>";
    let msg = user_notice("project.project", project_id, body, (), author, at);
    msg.subject = `You have been assigned to ${name}`;
    msg.record_name = name;
    msg
}

// A date as Odoo's tracking prints it: "Dec 31, 2026".
fn tracking_date(d) {
    if d == () || `${d}` == "" { return (); }
    date(`${d}`.sub_string(0, 10)).format("%b %-d, %Y")
}

// Odoo's seven default personal stages for a user who has none.
fn default_stages(user_id, at) {
    let names = ["Inbox", "Today", "This Week", "This Month", "Later", "Done", "Cancelled"];
    let out = [];
    for i in 0..names.len() {
        out.push(#{
            label: names[i],
            sequence: i + 1,
            fold: i >= 5,
            user_id: user_id,
            active: true,
            rating_status: "stage",
            rating_status_period: "monthly",
            rotting_threshold_days: 0,
            auto_validation_state: false,
            rating_request_deadline: seconds(at.add_days(30)),
        });
    }
    out
}
