// nodo's events (agents/chunks/P01-boards/notes/events.md; the user, Q-B1/Q-B2, 2026-12-02).
// Every notice and every customer email Odoo would send becomes one `outbox` row (nodo's own
// SQLite file, table/outbox.yaml), written by the same action as Odoo's rows. Nothing is sent
// in an action: an admin's "Send pending emails" (action/send_pending_emails.yaml, P03)
// delivers each event and ticks it off. Nothing runs on a schedule (the user, P03 Q-E1).
//
// Kinds:
// - "notify": a message already written in Odoo for `partner_ids` (an assignment notice, a
//   tracking message told to followers, a posted message, Send again). `payload.channels` says
//   how each recipient reads it in Odoo (#{ "<partner>": "inbox" | "email" }), so the sender
//   emails only the "email" ones today and may push the rest.
// - "stage_template": render the stage's mail template for the customer and post it.
// - "rating_request": ask the customer for a rating (rating_rating row and the message).
//
// ONE payload shape (P03 processor.md "The payload"), built here only:
//   author_uid, author_partner_id, author_name, signature, lang   the person whose save it was
//   company_id      the record's company (() → the author's)
//   record_name     the record's name at the save
//   channels, again                              notify only
//   partner_id, partner_name, stage_id, old_stage_id, tracking_message_id   template, rating
//   rated_partner_id                             rating: the single assignee's partner, or ()
//
// The writer takes the `outbox` table handle (a lib/ helper has no table() of its own).

// How many failed tries an event gets before the sender gives up (the 6th failure).
fn max_attempts() { 6 }

// The author's part of every payload. `author` is a `person` row (res_users with partner.*).
fn author_payload(author, company_id, record_name) {
    #{
        author_uid: author.id,
        author_partner_id: author.partner_id,
        author_name: author["partner.name"],
        signature: author.signature,
        lang: author["partner.lang"],
        company_id: company_id,
        record_name: record_name,
    }
}

// The payload of a stage's customer events (stage_template, rating_request): the author's part,
// the customer, the stage entered and the tracking message the new message is threaded under.
fn stage_payload(author, company_id, record_name, partner_id, partner_name, stage_id, old_stage_id, tracking_id, rated_partner_id) {
    let p = author_payload(author, company_id, record_name);
    p.partner_id = partner_id;
    p.partner_name = partner_name;
    p.stage_id = stage_id;
    p.old_stage_id = old_stage_id;
    p.tracking_message_id = tracking_id;
    p.rated_partner_id = rated_partner_id;
    p
}

// A `notify` event for message `msg_row` (with id, model, res_id) and recipients `pids`.
// `channels` #{ "<pid>": "inbox" | "email" }; `opts.again` (Send again) and `opts.dedupe`.
fn notify_event(outbox, msg_row, pids, channels, author, record_name, company_id, opts, action, at) {
    let payload = author_payload(author, company_id, record_name);
    payload.channels = channels;
    if opts.again == true { payload.again = true; }
    emit(outbox, "notify", msg_row.model, msg_row.res_id,
        #{ message_id: msg_row.id, partner_ids: pids, payload: payload, dedupe: opts.dedupe },
        action, author.id, at)
}

// A stage event (`e` one of lib/task/stage.rhai stage_events' rows) on task `task_id`.
fn stage_event(outbox, e, task_id, action, me, at) {
    emit(outbox, e.kind, "project.task", task_id, #{ template_id: e.template_id, payload: e.payload }, action, me, at)
}

// The row for one event. `fields` may carry template_id, message_id, partner_ids, payload;
// `action` names the action that emitted it. Returns the new id.
fn emit(outbox, kind, model, res_id, fields, action, me, at) {
    let row = #{
        kind: kind,
        model: model,
        res_id: res_id,
        template_id: fields.template_id,
        message_id: fields.message_id,
        partner_ids: fields.partner_ids,
        payload: if fields.payload == () { #{} } else { fields.payload },
        action: action,
        state: "pending",
        attempts: 0,
        sent_count: 0,
        created_at: at,
        created_uid: me,
    };
    row.dedupe_key = dedupe_key(kind, model, res_id, fields, at);
    outbox.insert(row)
}

// `<kind>:<model>:<res_id>:<message or template>`: the sender and a retried action never
// handle one event twice. A message's notice is one event; a template or rating is one per
// moment it was asked for (a task can enter New twice).
fn dedupe_key(kind, model, res_id, fields, at) {
    let what = if fields.message_id != () { `m${fields.message_id}` }
        else if fields.template_id != () { `t${fields.template_id}@${at.format("%Y-%m-%dT%H:%M:%S")}` }
        else { `@${at.format("%Y-%m-%dT%H:%M:%S")}` };
    let extra = if fields.dedupe != () { `:${fields.dedupe}` } else { "" };
    `${kind}:${model}:${res_id}:${what}${extra}`
}

// The record's name of an event: the payload's (older events carry `task_name`), else the
// message subject `fallback`.
fn record_name(event, fallback) {
    let p = if type_of(event.payload) == "map" { event.payload } else { #{} };
    if p.record_name != () { return p.record_name; }
    if p.task_name != () { return p.task_name; }
    fallback
}

// The event's state after one handling: `outcome` is "done" | "retry" | "failed" | "skipped" |
// "held"; a retry on the last allowed attempt is a "failed" (the caller settles the
// notifications first: give_up below). Returns the patch.
fn settle(event, outcome, error, sent, message_id, at) {
    let attempts = (if event.attempts == () { 0 } else { parse_int(`${event.attempts}`) }) + 1;
    let before = if event.sent_count == () { 0 } else { parse_int(`${event.sent_count}`) };
    let patch = #{
        state: outcome,
        attempts: attempts,
        sent_count: before + sent,
        error: error,
        processed_at: at,
        requeued: false,
    };
    if message_id != () { patch.message_id = message_id; }
    patch
}

// May the admin put this event back (Try again / Send again on the Pending events page)?
fn can_requeue(event) { event.state == "failed" || event.state == "held" }

// Putting an event back: waiting again, tries from zero, and marked `requeued` so the next
// handling also sends the notifications that failed before (cleared by settle).
fn requeue_patch() { #{ state: "pending", attempts: 0, error: (), requeued: true } }

// Does a handling send the failed notifications too? Send again from the chatter (`again`), or
// an event the admin put back.
fn sends_failed(event) {
    let p = if type_of(event.payload) == "map" { event.payload } else { #{} };
    p.again == true || event.requeued == true || event.requeued == 1
}

// Does a passing failure on this handling give up (the 6th failure)?
fn gives_up(event) {
    let attempts = if event.attempts == () { 0 } else { parse_int(`${event.attempts}`) };
    attempts + 1 >= max_attempts()
}
