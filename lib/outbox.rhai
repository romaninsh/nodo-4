// nodo's events (agents/chunks/P01-boards/notes/events.md; the user, Q-B1/Q-B2, 2026-12-02).
// Every notice and every customer email Odoo would send becomes one `outbox` row (nodo's own
// SQLite file, table/outbox.yaml), written by the same action as Odoo's rows. Nothing is sent
// in an action: a separate processor (P03) delivers each event and ticks it off.
//
// Kinds:
// - "notify": a message already written in Odoo for `partner_ids` (an assignment notice, a
//   tracking message told to followers, a posted message, a converted task's Reception, Send
//   again). `payload.channels` says how each recipient reads it in Odoo (#{ "<partner>": "inbox"
//   | "email" }), so the processor emails only the "email" ones today and may push the rest.
// - "stage_template": render the stage's mail template for the customer and post it (P03).
// - "rating_request": ask the customer for a rating (P03 writes rating_rating and the message).
//
// The writer takes the `outbox` table handle (a lib/ helper has no table() of its own).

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
        created_at: at,
        created_uid: me,
    };
    row.dedupe_key = dedupe_key(kind, model, res_id, fields, at);
    outbox.insert(row)
}

// `<kind>:<model>:<res_id>:<message or template>`: the processor and a retried action never
// handle one event twice. A message's notice is one event; a template or rating is one per
// moment it was asked for (a task can enter New twice).
fn dedupe_key(kind, model, res_id, fields, at) {
    let what = if fields.message_id != () { `m${fields.message_id}` }
        else if fields.template_id != () { `t${fields.template_id}@${at.format("%Y-%m-%dT%H:%M:%S")}` }
        else { `@${at.format("%Y-%m-%dT%H:%M:%S")}` };
    let extra = if fields.dedupe != () { `:${fields.dedupe}` } else { "" };
    `${kind}:${model}:${res_id}:${what}${extra}`
}
