// A rating request, as Odoo's rating_send_request writes it (P03 ratings.md; Odoo's rating 9
// and message 5335 on task 232): the customer's open rating on the record (reused, never
// doubled: _rating_get_access_token) or a new row, then the request message (template 29),
// written by lib/mail/customer_email.rhai. Model names are parameters (project.task today,
// helpdesk.ticket later). Helpers read no tables: the caller passes handles.

// Odoo's rating access token: uuid4().hex, 32 lowercase hex digits.
fn token() { random_string(32, "0123456789abcdef") }

// The customer's open (unanswered) rating on (`model`, `res_id`), or ().
fn open_rating(ratings, model, res_id, partner_id) {
    for r in ratings.where("res_model", model).where("res_id", res_id).where("partner_id", partner_id).list() {
        if r.consumed != true { return r; }
    }
    ()
}

// The id of model `name` in ir_model (`models` is table("odoo_model")), or ().
fn model_id(models, name) {
    let r = models.where("model", name).first();
    if r == () { () } else { parse_int(`${r.id}`) }
}

// A new rating row as row 9: nothing answered yet, a fresh token, written by the save's author.
// `rec` and `parent` are #{ model, id, name } (a task and its project; parent may be ()).
fn new_rating(models, rec, parent, partner_id, rated_partner_id, author_uid) {
    #{
        res_model: rec.model,
        res_model_id: model_id(models, rec.model),
        res_id: parse_int(`${rec.id}`),
        res_name: rec.name,
        parent_res_model: if parent == () { () } else { parent.model },
        parent_res_model_id: if parent == () { () } else { model_id(models, parent.model) },
        parent_res_id: if parent == () || parent.id == () { () } else { parse_int(`${parent.id}`) },
        parent_res_name: if parent == () { () } else { parent.name },
        partner_id: partner_id,
        rated_partner_id: rated_partner_id,
        rating: 0.0,
        rating_text: "none",
        is_internal: false,
        access_token: token(),
        create_uid: author_uid,
        write_uid: author_uid,
    }
}

// Why a held request waits (the Pending events page; Q-E2).
fn held_text() { "Waits for the customer's rating page" }
