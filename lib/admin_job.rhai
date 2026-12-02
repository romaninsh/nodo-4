// An admin job: a scheduled action turned into a button an admin presses (README Decisions,
// "No scheduled jobs"; P03 architecture review #5). The shared parts: who may press it, which
// items one press takes, a tally of per-item outcomes, the summary the admin reads. Each job
// keeps only its selection and its per-item work (first one: send_pending_emails).

// Who presses: the runner (`runner_uid`), or the desktop's own admin session with nobody picked
// in the title bar (the desktop has full access and acts as the runner). Returns () when allowed,
// else the refusal: "Only <runner name> <what>". `uid` is session.uid, `desktop`
// session.is_desktop().
fn refusal(uid, desktop, runner_uid, runner_name, what) {
    if uid == () {
        if desktop { return (); }
        return "Sign in first";
    }
    if parse_int(`${uid}`) == runner_uid { return (); }
    `Only ${if runner_name == () { "the job's account" } else { runner_name }} ${what}`
}

// The oldest `limit` of `ids` (ints), in order.
fn pick(ids, limit) {
    let out = ids;
    out.sort();
    if out.len() > limit { out.truncate(limit); }
    out
}

// A tally of `outcomes` (names), each 0, plus `errors: []` and `items: 0`.
fn tally(outcomes) {
    let t = #{ errors: [], items: 0 };
    for o in outcomes { t[o] = 0; }
    t
}

// One item's outcome counted; `reason` (or ()) goes to errors for `bad` outcomes.
fn count(t, outcome, id, reason, bad) {
    let r = t;
    r[outcome] = (if r[outcome] == () { 0 } else { r[outcome] }) + 1;
    r.items += 1;
    if bad.contains(outcome) { r.errors.push(#{ id: id, reason: reason }); }
    r
}

// The sentence the admin reads and the toast level. `parts` is a list of
// #{ key, one, many, always } (the tally key, its singular and plural words; `always` shows it at
// zero); `warn` the keys that make it a warning. `empty` when the press found nothing.
fn summary(t, parts, warn, empty) {
    if t.items == 0 { return #{ text: empty, level: "success" }; }
    let bits = [];
    for p in parts {
        let n = if t[p.key] == () { 0 } else { t[p.key] };
        if n == 0 && p.always != true { continue; }
        bits.push(`${n} ${if n == 1 { p.one } else { p.many }}`);
    }
    let text = "";
    for i in 0..bits.len() { if i > 0 { text += ", "; } text += bits[i]; }
    let level = "success";
    for k in warn { if t[k] != () && t[k] > 0 { level = "warning"; } }
    #{ text: text, level: level }
}
