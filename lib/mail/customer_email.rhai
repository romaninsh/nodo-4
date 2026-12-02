// A stage's customer email and a rating request, as Odoo writes them when the event is handled
// (P03 templates.md, ratings.md; moved out of send_pending_emails, architecture review #6): read
// what the template needs, render it (lib/mail/templates.rhai), then write the message, the
// rating row, the customer as addressee and follower, the email notification and the access
// token. The action keeps the gate, the selection, the delivery loop and the tally; it calls
// plan() outside and write() inside its atomic block (a lib helper has no table() of its own:
// it reads and writes through `h`, built with handles()).
import "odoo_mail" as m;
import "outbox" as ob;
import "mail/templates" as tp;
import "mail/rating" as rt;
import "mail/followers" as fl;
import "mail/notify" as nt;
import "task/create" as cr;
import "task/stage" as st;

// The tables plan() and write() use, from the action.
fn handles(mail, partners, people, companies, projects, stages, templates, ratings, models, tasks, subtypes) {
    let h = mail;
    h.partners = partners;
    h.people = people;
    h.companies = companies;
    h.projects = projects;
    h.stages = stages;
    h.templates = templates;
    h.ratings = ratings;
    h.models = models;
    h.tasks = tasks;
    h.subtypes = subtypes;
    h
}

// The records whose stage emails and rating requests nodo writes today.
fn supported(model) { model == "project.task" }

fn as_id(v) { if v == () { () } else { parse_int(`${v}`) } }

// The message an earlier handling of `ev` wrote (and maybe stopped before ticking the event
// off), found by the event's own Message-Id; or ().
fn written_before(h, ev) {
    if ev.message_id != () {
        let have = h.messages.get(parse_int(`${ev.message_id}`));
        if have != () { return have; }
    }
    h.messages.where("res_id", parse_int(`${ev.res_id}`)).where("message_id", tp::event_message_id(ev)).first()
}

// Everything the event will write, read and rendered: #{ refused } when the template uses
// something nodo can't fill in, else #{ msg, rating_row, cust, rating, a_pid }. `rec` is the
// record's row (a `task`), `base_url` Odoo's web.base.url.
fn plan(h, ev, rec, base_url, at) {
    let p = if type_of(ev.payload) == "map" { ev.payload } else { #{} };
    let rating = ev.kind == "rating_request";
    let model = ev.model;
    let rid = parse_int(`${ev.res_id}`);
    let cust_id = as_id(p.partner_id);
    let cust = if cust_id == () { () } else { h.partners.get(cust_id) };
    let author = h.people.get(parse_int(`${p.author_uid}`));
    if author == () { throw "The person who made this change isn't a user any more"; }
    let acompany = if author.company_id == () { () } else { h.companies.get(parse_int(`${author.company_id}`)) };
    let project = if rec.project_id == () { () } else { h.projects.get(parse_int(`${rec.project_id}`)) };
    let pcompany = if project == () || project.company_id == () { () } else { h.companies.get(parse_int(`${project.company_id}`)) };
    let stage = if p.stage_id == () { () } else { h.stages.get(parse_int(`${p.stage_id}`)) };
    let operator = if p.rated_partner_id == () { () } else { h.partners.get(parse_int(`${p.rated_partner_id}`)) };
    // The rating: the customer's open one, or a new one.
    let open = if rating && cust != () { rt::open_rating(h.ratings, model, rid, cust_id) } else { () };
    let rating_row = if rating && cust != () && open == () {
        rt::new_rating(h.models, #{ model: model, id: rid, name: rec.name },
            if rec.project_id == () { () } else { #{ model: "project.project", id: rec.project_id, name: rec.project_name } },
            cust_id, if operator == () { () } else { parse_int(`${operator.id}`) }, author.id)
    } else { () };
    let token = if open != () { open.access_token } else if rating_row != () { rating_row.access_token } else { () };
    let ctx = tp::context(#{
        task_name: ob::record_name(ev, rec.name),
        partner: if rating { () } else { cust },
        author: #{ name: author["partner.name"], email: author["partner.email"],
            signature: if p.signature != () { p.signature } else { author.signature },
            company_name: if acompany == () { () } else { acompany.name } },
        company: pcompany,
        stage: if stage == () { () } else { #{ name: st::stage_label(stage), rating_status: stage.rating_status, rating_status_period: stage.rating_status_period } },
        rating_partner: if rating { cust } else { () },
        operator: operator,
        access_token: token,
        base_url: base_url,
    });
    let r = tp::render(h.templates.get(parse_int(`${ev.template_id}`)), ctx);
    if r.refused != () { return #{ refused: tp::refusal_text(r.refused) }; }
    // Odoo's author: the rating's operator (template 29's email_from), else the mover.
    let a_pid = if rating && operator != () { parse_int(`${operator.id}`) } else { author.partner_id };
    let from = if r.email_from != () && r.email_from != "" { r.email_from } else { m::email_from(author) };
    let company_id = if p.company_id != () { parse_int(`${p.company_id}`) } else { author.company_id };
    let msg = tp::template_message(model, if rating { "notification" } else { "auto_comment" }, rid, r, a_pid, from,
        company_id, tp::event_message_id(ev), as_id(p.tracking_message_id), author.id, at);
    #{ msg: msg, rating_row: rating_row, cust: cust, rating: rating, a_pid: a_pid, needs_token: !rating && (rec.access_token == () || rec.access_token == "") }
}

// Writes the plan (inside the caller's atomic block): the rating row, the message, the customer
// addressed by email and following, the task's access token for a customer email, and the
// message id on the event. Returns the message id.
fn write(h, plan, ev, at) {
    let model = ev.model;
    let rid = parse_int(`${ev.res_id}`);
    if plan.rating_row != () { h.ratings.insert(plan.rating_row); }
    let nid = h.messages.insert(plan.msg);
    let cust = plan.cust;
    if cust != () {
        let cid = parse_int(`${cust.id}`);
        nt::address_email(h, nid, cust, plan.a_pid, at);
        if !fl::is_following(h.followers, model, rid, cid) {
            fl::subscribe(h.followers, h.follower_subtypes, model, rid, [cid], fl::default_subtypes(h.subtypes.list(), model, false));
        }
        if plan.needs_token { h.tasks.patch(rid, #{ access_token: cr::access_token() }); }
    }
    h.outbox.patch(parse_int(`${ev.id}`), #{ message_id: nid });
    nid
}

// What follows once the event's message is there: nobody to email ("Dear customer,"), a held
// rating request (Q-E2), or the customer to email. Returns #{ outcome, error, want }.
fn next_step(ev) {
    let p = if type_of(ev.payload) == "map" { ev.payload } else { #{} };
    let cust_id = as_id(p.partner_id);
    if cust_id == () { return #{ outcome: "done", error: (), want: () }; }
    if ev.kind == "rating_request" { return #{ outcome: "held", error: rt::held_text(), want: () }; }
    #{ outcome: (), error: (), want: [cust_id] }
}
