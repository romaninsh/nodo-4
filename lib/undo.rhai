// A toast's Undo, kept on the server (P05 architecture review #2; P07 review #3: one helper for
// every kind). The action that removes something issues a token and answers with it; the Undo
// action redeems it. Nothing of what comes back is taken from the client: it is the `payload`
// kept here. `t` is table("undo") (nodo's SQLite).
// Spec: agents/chunks/P07-columns/architecture-review.md #3.

// Keeps `payload` for an Undo of `kind` ("activity", "stage") on record (`scope_model`,
// `scope_id`), what was undone `ref_id`, by person `uid`. Returns the token.
fn issue(t, kind, scope_model, scope_id, ref_id, payload, uid) {
    let token = random_string(32, "0123456789abcdef");
    t.insert(#{ token: token, kind: kind, scope_model: scope_model, scope_id: parse_int(`${scope_id}`), ref_id: parse_int(`${ref_id}`),
        payload: payload, issued_by: parse_int(`${uid}`), issued_at: now() });
    token
}

// The kept row for `token`, or a refusal in the kind's words (`words`: #{ gone, scope,
// already }): no token, a token of another kind or person, or older than two minutes (the
// toast's lifetime and then some) → gone; another record → scope; used already → already.
// Returns the row (`payload`, `ref_id`, `id`); the caller checks what is kind-specific, puts it
// back, then calls done().
fn redeem(t, token, kind, scope_model, scope_id, uid, words) {
    let tok = if token == () { "" } else { `${token}` };
    if tok == "" { fail(words.gone); }
    let u = t.where("token", tok).first();
    if u == () || u.kind != kind || parse_int(`${u.issued_by}`) != parse_int(`${uid}`) { fail(words.gone); }
    if u.scope_model != scope_model || parse_int(`${u.scope_id}`) != parse_int(`${scope_id}`) { fail(words.scope); }
    if u.restored_at != () { fail(words.already); }
    if date(u.issued_at).add_minutes(2) < now() { fail(words.gone); }
    u.payload = if type_of(u.payload) == "string" { parse_json(u.payload) } else { u.payload };
    u
}

// Marks the Undo used (a second one answers `already`).
fn done(t, id) {
    t.patch(id, #{ restored_at: now() });
}
