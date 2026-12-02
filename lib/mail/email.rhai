// nodo-4's outgoing email: what Send pending emails (lib/mail/deliver.rhai) puts in an
// `email_out` row (the provider's own
// request shape lives in table/email_out.yaml). Helpers read no tables: the action passes what
// they need. Spec: agents/chunks/09-convert/notes/email.md.

import "odoo_mail" as m;

// `"Mitchell Admin" <admin@example.com>`, `Name <a@b>` or a bare `a@b` → #{ name, email }.
fn address(text) {
    if text == () { return #{ name: "", email: "" }; }
    let s = `${text}`;
    s.trim();
    let lt = s.index_of("<");
    let gt = s.index_of(">");
    if lt >= 0 && gt > lt {
        let name = s.sub_string(0, lt);
        name.trim();
        if name.starts_with("\"") && name.ends_with("\"") && name.len() >= 2 {
            name = name.sub_string(1, name.len() - 2);
        }
        let email = s.sub_string(lt + 1, gt - lt - 1);
        email.trim();
        #{ name: name, email: email }
    } else {
        #{ name: "", email: s }
    }
}

// The record's link in an email: ONE PLACE to switch on (Q-V8). nodo-4 has no customer portal
// yet, so the title goes out without a link: (). Later this returns the portal URL.
fn record_link(model, res_id) {
    ()
}

// What the email calls the record ("Your Task").
fn record_kind(model) {
    switch model {
        "project.task" => "Task",
        _ => "Document"
    }
}

// The plain-text part: the HTML's text, blank lines collapsed.
fn plain(html) {
    if html == () { return ""; }
    let t = html::text(`${html}`);
    t.trim();
    t
}

// The HTML email around a chatter message's body: "Your <kind>" and the record's title (a link
// when record_link gives one), the body, then the company's name and email in the footer.
// nodo-4's own simple layout: Odoo's layout isn't copied, and there is no "Powered by" line.
// `company` is a `company` row (#{ name, email }) or ().
fn layout(model, title, link, body, company) {
    let t = m::text_escape(if title == () { "" } else { title });
    let head = if link == () { t } else { `<a href="${m::escape(link)}" style="color:#714B67;text-decoration:none">${t}</a>` };
    let out = "<div style=\"font-family:Verdana,Arial,sans-serif;font-size:14px;color:#454748;max-width:600px;margin:0 auto;padding:16px\">";
    out += "<div style=\"font-size:12px;color:#8f8f8f\">Your " + record_kind(model) + "</div>";
    out += "<div style=\"font-size:20px;font-weight:bold;margin:2px 0 12px\">" + head + "</div>";
    out += "<div>" + (if body == () { "" } else { `${body}` }) + "</div>";
    if company != () && company.name != () {
        out += "<hr style=\"border:none;border-top:1px solid #ccc;margin:16px 0 8px\">";
        out += "<div style=\"font-size:12px;color:#8f8f8f\">" + m::text_escape(company.name);
        if company.email != () && company.email != "" { out += " · " + m::text_escape(company.email); }
        out += "</div>";
    }
    out + "</div>"
}

// The `email_out` row for one recipient of a message. `msg` is a `message` row, `to` a
// `partner` row, `author` a `partner` row or (), `title` the record's name.
fn outgoing(msg, to, author, title, company) {
    let from = address(msg.email_from);
    if from.email == "" && author != () { from = #{ name: author.name, email: author.email }; }
    let reply = address(if msg.reply_to == () { msg.email_from } else { msg.reply_to });
    let mid = if msg.message_id == () || msg.message_id == "" { `<nodo-${msg.id}@nodo>` } else { msg.message_id };
    let subject = if msg.subject != () && msg.subject != "" { msg.subject } else { title };
    let html = layout(msg.model, title, record_link(msg.model, msg.res_id), msg.body, company);
    #{
        id: `${mid}:${to.id}`,
        from_email: from.email,
        from_name: from.name,
        to_email: to.email,
        to_name: to.name,
        reply_to: reply.email,
        subject: if subject == () { "" } else { subject },
        html: html,
        text: plain(html),
        message_id: mid,
        references: (),
    }
}

// The provider's refusal as a person reads it: "server responded 503: …" stays, a long
// transport error is cut to one line of at most 200 characters.
fn reason(e) {
    let s = `${e}`;
    let nl = s.index_of("\n");
    if nl >= 0 { s = s.sub_string(0, nl); }
    // A called action's error arrives as "actions.deliver_email: <the provider's words>",
    // often wrapped in "Runtime error: "; the internal table name after " (table:" goes.
    loop {
        if s.starts_with("actions.") {
            let c = s.index_of(": ");
            if c < 0 { break; }
            s = s.sub_string(c + 2);
        } else if s.starts_with("Runtime error: ") {
            s = s.sub_string(15);
        } else {
            break;
        }
    }
    let t = s.index_of(" (table: ");
    if t >= 0 { s = s.sub_string(0, t); }
    // An unreachable provider: Vantage gives the send up after a while (FEEDBACK.md).
    if s.starts_with("the write gave up after") {
        s = "The email service couldn't be reached (" + s.sub_string(10) + ")";
    }
    if s.len() > 200 { s = s.sub_string(0, 200); }
    s
}
