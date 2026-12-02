// Followers of a record, as Odoo's mail.followers and message_subscribe write them
// (architecture review #4). The writers take table handles (a lib/ helper has no table() of
// its own) and the record's Odoo `model`, so Project and CRM subscribe as the to-dos do.
// Pass `table("follower")` and `table("follower_subtype")` from the action. Every narrowed
// read is a function of its own: a handle argument is a copy, so a `where` never sticks to
// the caller's handle that later inserts.

// The subtypes a new follower of `model` gets when the caller names none (Odoo's
// message_subscribe without subtype_ids): default, for any model or `model`, not hidden;
// internal ones only for internal users. `subtypes` are rows of table `subtype`.
fn default_subtypes(subtypes, model, internal_user) {
    let out = [];
    for s in subtypes {
        if s["default"] != true || s.hidden == true { continue; }
        if s.res_model != () && s.res_model != model { continue; }
        if s.internal == true && !internal_user { continue; }
        out.push(parse_int(`${s.id}`));
    }
    out
}

// The follower row of `partner_id` on (model, res_id), or ().
fn follower_of(followers, model, res_id, partner_id) {
    followers.where("res_model", model).where("res_id", res_id).where("partner_id", partner_id).first()
}

// The subtype rows of follower `fid`.
fn subtype_rows(follower_subtypes, fid) {
    follower_subtypes.where("mail_followers_id", fid).list()
}

// Does follower `fid` follow subtype `subtype_id`?
fn has_subtype(follower_subtypes, fid, subtype_id) {
    follower_subtypes.where("mail_followers_id", fid).where("mail_message_subtype_id", subtype_id).count() > 0
}

// The user (a `person` row) of partner `pid`, or ().
fn user_of(people, pid) {
    people.where("partner_id", pid).first()
}

// Is `partner_id` following (model, res_id)?
fn is_following(followers, model, res_id, partner_id) {
    followers.where("res_model", model).where("res_id", res_id).where("partner_id", partner_id).count() > 0
}

// A new follower row with its subtype rows, unchecked; returns its id. `extra` is merged
// into the follower row (audit columns of a backfill), #{} for none.
fn add_follower(followers, follower_subtypes, model, res_id, partner_id, subtype_ids, extra) {
    let f = #{ res_model: model, res_id: res_id, partner_id: partner_id };
    f.mixin(extra);
    let fid = followers.insert(f);
    for s in subtype_ids { follower_subtypes.insert(#{ mail_followers_id: fid, mail_message_subtype_id: s }); }
    fid
}

// Odoo's message_subscribe for `partner_ids` on (model, res_id), in order: each partner not
// following yet gets a follower row with `subtype_ids`; one already following is left as it
// is. Returns the partner ids added.
fn subscribe(followers, follower_subtypes, model, res_id, partner_ids, subtype_ids) {
    let added = [];
    for pid in partner_ids {
        if is_following(followers, model, res_id, pid) { continue; }
        add_follower(followers, follower_subtypes, model, res_id, pid, subtype_ids, #{});
        added.push(pid);
    }
    added
}

// As subscribe for one partner, but a follower already there gets the subtypes of
// `subtype_ids` it lacks (none removed): the project's followers on a converted task.
fn subscribe_adding(followers, follower_subtypes, model, res_id, partner_id, subtype_ids) {
    let have = follower_of(followers, model, res_id, partner_id);
    if have == () {
        add_follower(followers, follower_subtypes, model, res_id, partner_id, subtype_ids, #{});
        return;
    }
    let got = [];
    for s in subtype_rows(follower_subtypes, have.id) { got.push(parse_int(`${s.mail_message_subtype_id}`)); }
    for s in subtype_ids {
        if !got.contains(s) { follower_subtypes.insert(#{ mail_followers_id: have.id, mail_message_subtype_id: s }); }
    }
}

// The partners following (model, res_id) with `subtype_id` who are active internal users,
// without `except_partner` (the author) and without repeats, in follower order: who gets an
// inbox notification for a message of that subtype. `people` is table("person").
fn subtype_recipients(followers, follower_subtypes, people, model, res_id, subtype_id, except_partner) {
    let out = [];
    for f in followers.where("res_model", model).where("res_id", res_id).list() {
        let pid = parse_int(`${f.partner_id}`);
        if pid == except_partner || out.contains(pid) { continue; }
        if !has_subtype(follower_subtypes, f.id, subtype_id) { continue; }
        let u = user_of(people, pid);
        if u == () || u.share == true || u.active != true { continue; }
        out.push(pid);
    }
    out
}
