// Odoo's description versions (html_field_history), pure: texts in, patches and lists out.
// Spec: agents/chunks/02-form/notes/description.md, "Our design".
// A text is split on "<" into "lines"; a patch is operations joined by "\n":
//   +@i:<lines…>   insert the lines after new line i
//   -@i[,j]        delete new lines i..j
//   R@i[,j]:<lines…> replace new lines i..j with the lines
// Every patch turns the NEW text back into the OLD one (a reverse patch).

// Drops the collaboration attribute ` data-last-history-commits="…"` and every newline.
fn strip_commits(html) {
    if html == () { return ""; }
    let s = `${html}`;
    let key = " data-last-history-commits=\"";
    loop {
        let at = s.index_of(key);
        if at < 0 { break; }
        let end = s.index_of("\"", at + key.len());
        if end < 0 { break; }
        s = s.sub_string(0, at) + s.sub_string(end + 1);
    }
    s.replace("\n", "");
    s
}

fn lines_of(text) { text.split("<") }

fn range_label(p, n) {
    if n <= 1 { `${p}` } else { `${p},${p + n - 1}` }
}

fn content_of(lines, from, to) {
    let s = "";
    for k in from..to { s += "<" + lines[k]; }
    s
}

// The reverse patch from `new_html` to `old_html`, one operation for the differing middle;
// "" when the texts are the same.
fn make_patch(new_html, old_html) {
    let a = lines_of(strip_commits(new_html));
    let b = lines_of(strip_commits(old_html));
    let na = a.len();
    let nb = b.len();
    let lim = if na < nb { na } else { nb };
    let p = 0;
    while p < lim && a[p] == b[p] { p += 1; }
    let s = 0;
    while s < lim - p && a[na - 1 - s] == b[nb - 1 - s] { s += 1; }
    let n_new = na - p - s;
    let n_old = nb - p - s;
    if n_new == 0 && n_old == 0 { return ""; }
    if n_new == 0 { return `+@${p - 1}:` + content_of(b, p, nb - s); }
    if n_old == 0 { return "-@" + range_label(p, n_new); }
    "R@" + range_label(p, n_new) + ":" + content_of(b, p, nb - s)
}

// Applies a patch to a text (operations from last to first, as Odoo's apply_patch).
fn apply_patch(html, patch) {
    let content = lines_of(strip_commits(html));
    if patch == () || patch == "" { return content_of_all(content); }
    let ops = patch.split("\n");
    let k = ops.len() - 1;
    while k >= 0 {
        let op = ops[k];
        k -= 1;
        if op == "" { continue; }
        let parts = op.split("<");
        let meta = parts[0];
        let kind = meta.sub_string(0, 1);
        let range = meta.sub_string(2);
        let colon = range.index_of(":");
        if colon >= 0 { range = range.sub_string(0, colon); }
        let idx = range.split(",");
        let start = parse_int(idx[0]);
        let end = if idx.len() > 1 { parse_int(idx[1]) } else { start };
        let add = [];
        for j in 1..parts.len() { add.push(parts[j]); }
        if kind == "-" || kind == "R" {
            for j in 0..(end - start + 1) { content.remove(start); }
        }
        if kind == "+" {
            let at = start + 1;
            for j in 0..add.len() { content.insert(at + j, add[j]); }
        } else if kind == "R" {
            for j in 0..add.len() { content.insert(start + j, add[j]); }
        }
    }
    content_of_all(content)
}

fn content_of_all(lines) {
    let s = "";
    for k in 0..lines.len() { if k > 0 { s += "<"; } s += lines[k]; }
    s
}

// Python isoformat of a naive UTC datetime: microseconds left out when they are 0.
fn iso(at) {
    let us = at.format("%6f");
    if us == "000000" { at.format("%Y-%m-%dT%H:%M:%S") } else { at.format("%Y-%m-%dT%H:%M:%S") + "." + us }
}

// The revision list after one more change, newest first, at most 300 entries.
// `history` is the stored html_field_history map (or ()); returns the new list for
// `description`.
fn revision(history, patch, uid, user_name, at) {
    let list = if history == () || history.description == () { [] } else { history.description };
    let next = if list.len() == 0 { 1 } else { parse_int(`${list[0].revision_id}`) + 1 };
    let out = [#{ patch: patch, revision_id: next, create_date: iso(at), create_uid: uid, create_user_name: user_name }];
    for r in list {
        if out.len() >= 300 { break; }
        out.push(r);
    }
    out
}

// The description as it was before revision `revision_id` was made: the current text with
// every revision >= revision_id applied, newest first. () when there is no such revision.
fn content_at(current, history, revision_id) {
    let list = if history == () || history.description == () { [] } else { history.description };
    let found = false;
    let text = strip_commits(current);
    for r in list {
        let rid = parse_int(`${r.revision_id}`);
        if rid >= revision_id {
            text = apply_patch(text, r.patch);
            if rid == revision_id { found = true; }
        }
    }
    if found { text } else { () }
}

// The Version History dialog's answer for a record `t` (description, html_field_history,
// create_date) (P02: to-dos and tasks alike). Without `revision_id`: the list of versions
// (newest first), the creation date and `creator_name`, and the version before the latest
// change (so opening the dialog is one run). With it: that version, compared with the current
// text when `compare`. Old versions are rebuilt from stored patches: cleaned before a page
// shows them.
fn version(t, revision_id, compare, creator_name) {
    if revision_id == () {
        let list = [];
        if t.html_field_history != () && t.html_field_history.description != () {
            for r in t.html_field_history.description {
                list.push(#{ revision_id: r.revision_id, create_date: r.create_date, create_uid: r.create_uid, create_user_name: r.create_user_name });
            }
        }
        let first = if list.len() == 0 { () } else { content_at(t.description, t.html_field_history, parse_int(`${list[0].revision_id}`)) };
        return #{
            revisions: list,
            create_date: t.create_date,
            create_user_name: creator_name,
            first_html: if first == () { () } else { html::sanitize(first) },
        };
    }
    let html = content_at(t.description, t.html_field_history, revision_id);
    if html == () { fail("That version doesn't exist"); }
    if compare == true { html = compare(if t.description == () { "" } else { t.description }, html); }
    #{ html: html::sanitize(html) }
}

// Our comparison for the Version History dialog: `current` with the words of `old` that are
// gone marked <del> and the new words marked <ins> (tags pass through from `current`).
fn tokens(html) {
    let out = [];
    let word = "";
    let in_tag = false;
    for c in html.chars() {
        let ch = `${c}`;
        if in_tag {
            word += ch;
            if ch == ">" { out.push(word); word = ""; in_tag = false; }
        } else if ch == "<" {
            if word != "" { out.push(word); }
            word = "<";
            in_tag = true;
        } else if ch == " " {
            word += ch;
            out.push(word);
            word = "";
        } else {
            word += ch;
        }
    }
    if word != "" { out.push(word); }
    out
}

fn is_tag(t) { t.starts_with("<") }

fn compare(current, old) {
    let a = tokens(strip_commits(old));
    let b = tokens(strip_commits(current));
    let na = a.len();
    let nb = b.len();
    let lim = if na < nb { na } else { nb };
    let p = 0;
    while p < lim && a[p] == b[p] { p += 1; }
    let s = 0;
    while s < lim - p && a[na - 1 - s] == b[nb - 1 - s] { s += 1; }
    let ma = na - p - s;
    let mb = nb - p - s;
    let out = "";
    for k in 0..p { out += b[k]; }
    // Longest common subsequence over the middle; past ~4000 cells the whole middle is marked.
    if ma > 0 && mb > 0 && ma * mb <= 4000 {
        let w = mb + 1;
        let dp = [];
        for k in 0..((ma + 1) * w) { dp.push(0); }
        let i = ma - 1;
        while i >= 0 {
            let j = mb - 1;
            while j >= 0 {
                dp[i * w + j] = if a[p + i] == b[p + j] { dp[(i + 1) * w + j + 1] + 1 } else {
                    let x = dp[(i + 1) * w + j];
                    let y = dp[i * w + j + 1];
                    if x > y { x } else { y }
                };
                j -= 1;
            }
            i -= 1;
        }
        let i = 0;
        let j = 0;
        while i < ma || j < mb {
            if i < ma && j < mb && a[p + i] == b[p + j] {
                out += b[p + j]; i += 1; j += 1;
            } else if j < mb && (i >= ma || dp[i * w + j + 1] >= dp[(i + 1) * w + j]) {
                let t = b[p + j];
                out += if is_tag(t) { t } else { "<ins>" + t + "</ins>" };
                j += 1;
            } else {
                let t = a[p + i];
                if !is_tag(t) { out += "<del>" + t + "</del>"; }
                i += 1;
            }
        }
    } else {
        for k in 0..ma { let t = a[p + k]; if !is_tag(t) { out += "<del>" + t + "</del>"; } }
        for k in 0..mb { let t = b[p + k]; out += if is_tag(t) { t } else { "<ins>" + t + "</ins>" }; }
    }
    for k in (nb - s)..nb { out += b[k]; }
    out
}
