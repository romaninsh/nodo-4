// Odoo's quick-add title keywords (#tag, @user, !, !!, !!!), on the text alone.
// Spec: agents/chunks/01-board/notes/quick-add-keywords.md. Same grammar as Odoo's regexes.

fn is_space(c) {
    let s = `${c}`;
    s == " " || s == "\t" || s == "\n" || s == "\r"
}

fn is_bang(w) {
    w == "!" || w == "!!" || w == "!!!"
}

fn is_keyword(w) {
    ((w.starts_with("#") || w.starts_with("@")) && w.len() > 1) || is_bang(w)
}

// Words with the whitespace typed before each: [#{ pre, w }].
fn tokens(text) {
    let out = [];
    let pre = "";
    let word = "";
    for c in text.chars() {
        if is_space(c) {
            if word != "" { out.push(#{ pre: pre, w: word, kind: "text" }); pre = ""; word = ""; }
            pre += `${c}`;
        } else {
            word += `${c}`;
        }
    }
    if word != "" { out.push(#{ pre: pre, w: word, kind: "text" }); }
    out
}

// #{ keywords, priority, tag_words, user_words, tokens } where each token has `kind`:
// "text", "tag", "user" or "bang". name(parsed, resolved_user_words) rebuilds the title.
fn parse(text) {
    let toks = tokens(text);
    let none = #{ keywords: false, priority: 0, tag_words: [], user_words: [], tokens: toks, raw: text };
    if text == "" || toks.len() < 2 { return none; }
    let first = text.sub_string(0, 1);
    if first == "#" || first == "!" || first == "@" || is_space(first) { return none; }

    // The trailing run of keyword words (never the first word).
    let i = toks.len() - 1;
    let has_tu = false;
    let has_pr = false;
    while i >= 1 && is_keyword(toks[i].w) {
        if is_bang(toks[i].w) { has_pr = true; } else { has_tu = true; }
        i -= 1;
    }
    if !has_tu && !has_pr { return none; }

    let tag_words = [];
    let user_words = [];
    let priority = 0;
    let seen_bang = false;
    let out = [];
    for k in 0..toks.len() {
        let t = toks[k];
        if k >= 1 {
            let w = t.w;
            if has_tu && w.starts_with("#") && w.len() > 1 {
                t.kind = "tag";
                tag_words.push(w.sub_string(1, w.len() - 1));
            } else if has_tu && w.starts_with("@") && w.len() > 1 {
                t.kind = "user";
                user_words.push(w.sub_string(1, w.len() - 1));
            } else if has_pr && is_bang(w) {
                t.kind = "bang";
                if !seen_bang { priority = w.len(); seen_bang = true; }
            }
        }
        out.push(t);
    }
    #{ keywords: true, priority: priority, tag_words: tag_words, user_words: user_words, tokens: out, raw: text }
}

// The cleaned title: taken words go with the whitespace before them; an @word stays unless
// it is in `resolved` (the user words the action could assign). Trimmed.
fn name(parsed, resolved) {
    if !parsed.keywords { return parsed.raw; }
    let s = "";
    for t in parsed.tokens {
        let drop = t.kind == "tag" || t.kind == "bang" || (t.kind == "user" && resolved.contains(t.w.sub_string(1, t.w.len() - 1)));
        if !drop { s += t.pre + t.w; }
    }
    s.trim();
    s
}
