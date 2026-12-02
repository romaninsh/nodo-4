// Odoo's mail templates (mail_template), rendered as Odoo renders them, over a FIXED list of
// expressions nodo knows how to fill (P03 templates.md; moved here from lib/convert.rhai,
// review #13). Odoo's expressions are Python; nodo never evaluates them: each supported one is
// matched exactly (or built from `or`, `==`, `X if C else Y`, a quoted text and a field of a
// value named by t-set) and looked up in the context `context()` builds. Anything else makes the
// template unrenderable: render() answers #{ refused: "<expression>" } and nothing is written.
//
// QWeb supported: t-out / t-esc (escaped; the signature is HTML), t-if / t-elif / t-else, t-set
// with t-value, t-attf-<attr> with {{ }}, t-att-<attr>, and {{ }} in the subject and address
// fields. Odoo's output clean-up is copied: the whitespace before a block <t> (t-if, t-elif,
// t-else, t-set) and at the end of its body goes when it holds a line break; style attributes are
// compacted ("font-size: 13px;" → "font-size:13px"); relative links and images become absolute
// with the base URL. Checked byte for byte against Odoo's messages 5297 / 5333 / 5339 (template
// 28) and 5335 (template 29).
// Helpers read no tables: the action passes rows and handles.
import "odoo_mail" as m;

// ---- Values

fn falsy(v) {
    if v == () { return true; }
    let t = type_of(v);
    if t == "bool" { return !v; }
    if t == "string" { return v == ""; }
    if t == "i64" || t == "f64" { return v == 0; }
    if t == "array" || t == "map" { return v.len() == 0; }
    false
}

fn as_text(v) {
    if v == () { return ""; }
    if type_of(v) == "bool" { return if v { "True" } else { "" }; }
    `${v}`
}

// `"Name" <email>` (Odoo's email_formatted), or the name alone without an address.
fn formatted(name, email) {
    if email == () || email == "" { return as_text(name); }
    `"${name}" <${email}>`
}

// A translated template field (#{ en_US: … }): English, the only language in use here.
fn translated(v) {
    if v == () { return (); }
    if type_of(v) == "map" {
        if v.en_US != () { return v.en_US; }
        for k in v.keys() { return v[k]; }
        return ();
    }
    `${v}`
}

// The context the expressions read. `f` carries what the action read:
//   task_name; partner (the task's customer: #{ id, name, email, lang } or ());
//   author #{ name, email, signature, company_name } (the person whose save it was);
//   company (the task's project's company: #{ name, phone, email, website } or ());
//   stage #{ name, rating_status, rating_status_period };
//   rating_partner, operator (#{ id, name, email, lang } or ()), access_token; base_url.
fn context(f) {
    let partner = f.partner;
    let author = f.author;
    let company = f.company;
    let stage = if f.stage == () { #{} } else { f.stage };
    let sig = author.signature;
    if sig == () || html::text(`${sig}`) == "" { sig = ""; }
    let vals = #{};
    vals["object.name"] = f.task_name;
    vals["object.partner_id.name"] = if partner == () { () } else { partner.name };
    vals["user.signature"] = sig;
    vals["user.email_formatted"] = formatted(author.name, author.email);
    vals["user.env.company.name"] = author.company_name;
    vals["object.project_id.company_id.name"] = if company == () { () } else { company.name };
    vals["object.project_id.company_id.phone"] = if company == () { () } else { company.phone };
    vals["object.project_id.company_id.email"] = if company == () { () } else { company.email };
    vals["object.project_id.company_id.website"] = if company == () { () } else { company.website };
    vals["object.stage_id.name"] = stage.name;
    vals["object.stage_id.rating_status"] = stage.rating_status;
    vals["object.stage_id.rating_status_period"] = stage.rating_status_period;
    let rp = f.rating_partner;
    vals["object._rating_get_partner()"] = if rp == () { () } else {
        #{ id: rp.id, name: rp.name, lang: rp.lang, email_formatted: formatted(rp.name, rp.email) } };
    let op = f.operator;
    vals["object._rating_get_operator()"] = if op == () { () } else {
        #{ id: op.id, name: op.name, lang: op.lang, email_formatted: formatted(op.name, op.email) } };
    vals["object._rating_get_access_token()"] = f.access_token;
    #{ vals: vals, sets: #{}, html: ["user.signature"], base_url: f.base_url }
}

// ---- Expressions

fn refuse(e) { throw `nodo-template: ${e}`; }

// The index of `op` in `e` outside quotes and parentheses, or -1.
fn find_top(e, op) {
    let cs = e.to_chars();
    let n = cs.len();
    let k = op.len();
    let depth = 0;
    let quote = ();
    let i = 0;
    while i < n {
        let c = cs[i];
        if quote != () {
            if c == quote { quote = (); }
        } else if c == '\'' || c == '"' {
            quote = c;
        } else if c == '(' {
            depth += 1;
        } else if c == ')' {
            depth -= 1;
        } else if depth == 0 && i + k <= n && e.sub_string(i, k) == op {
            return i;
        }
        i += 1;
    }
    -1
}

// Is `e` one parenthesised expression, "( … )"?
fn wrapped(e) {
    if !e.starts_with("(") || !e.ends_with(")") { return false; }
    let cs = e.to_chars();
    let depth = 0;
    for i in 0..cs.len() {
        if cs[i] == '(' { depth += 1; }
        if cs[i] == ')' { depth -= 1; if depth == 0 && i < cs.len() - 1 { return false; } }
    }
    true
}

fn ev(expr, ctx) {
    let e = `${expr}`;
    e.trim();
    if wrapped(e) { return ev(e.sub_string(1, e.len() - 2), ctx); }
    if e in ctx.vals { return ctx.vals[e]; }
    if e in ctx.sets { return ctx.sets[e]; }
    let i = find_top(e, " if ");
    if i > 0 {
        let rest = e.sub_string(i + 4);
        let j = find_top(rest, " else ");
        if j > 0 {
            let cond = ev(rest.sub_string(0, j), ctx);
            return if falsy(cond) { ev(rest.sub_string(j + 6), ctx) } else { ev(e.sub_string(0, i), ctx) };
        }
    }
    let k = find_top(e, " or ");
    if k > 0 {
        let a = ev(e.sub_string(0, k), ctx);
        return if falsy(a) { ev(e.sub_string(k + 4), ctx) } else { a };
    }
    let q = find_top(e, " == ");
    if q > 0 {
        return as_text(ev(e.sub_string(0, q), ctx)) == as_text(ev(e.sub_string(q + 4), ctx));
    }
    if e.len() >= 2 && ((e.starts_with("'") && e.ends_with("'")) || (e.starts_with("\"") && e.ends_with("\""))) {
        return e.sub_string(1, e.len() - 2);
    }
    // A field of a known value: `partner.name` (t-set), `object._rating_get_operator().name`.
    let d = -1;
    let cs = e.to_chars();
    for p in 0..cs.len() { if cs[p] == '.' { d = p; } }
    if d > 0 {
        let base = e.sub_string(0, d);
        let attr = e.sub_string(d + 1);
        if base in ctx.vals || base in ctx.sets {
            let v = if base in ctx.vals { ctx.vals[base] } else { ctx.sets[base] };
            if v == () { return (); }
            if type_of(v) == "map" && attr in v { return v[attr]; }
        }
    }
    refuse(e)
}

// Is expression `e` (its first operand) HTML, inserted as it is?
fn is_html(e, ctx) {
    let head = `${e}`;
    head.trim();
    let k = find_top(head, " or ");
    if k > 0 { head = head.sub_string(0, k); }
    ctx.html.contains(head)
}

// `{{ expr }}` holes in a text (subject, addresses, t-attf values).
fn interpolate(text, ctx) {
    if text == () { return (); }
    let out = "";
    let rest = `${text}`;
    loop {
        let a = rest.index_of("{{");
        if a < 0 { out += rest; break; }
        let b = rest.index_of("}}", a);
        if b < 0 { refuse(rest); }
        out += rest.sub_string(0, a);
        out += as_text(ev(rest.sub_string(a + 2, b - a - 2), ctx));
        rest = rest.sub_string(b + 2);
    }
    out
}

// ---- HTML: a small parser into nodes, enough for Odoo's templates.

fn is_void(tag) {
    ["br", "img", "hr", "input", "meta", "link", "col", "area", "base", "wbr", "source"].contains(tag)
}

fn is_space(c) { c == ' ' || c == '\n' || c == '\t' || c == '\r' }

// One opening tag's text ("<a href=…>") → #{ tag, attrs: [[name, value]], closed }.
fn parse_tag(text) {
    let cs = text.to_chars();
    let n = cs.len();
    let i = 1;
    let tag = "";
    while i < n && !is_space(cs[i]) && cs[i] != '>' && cs[i] != '/' { tag += cs[i]; i += 1; }
    let attrs = [];
    let closed = false;
    while i < n {
        let c = cs[i];
        if is_space(c) { i += 1; continue; }
        if c == '>' { break; }
        if c == '/' { closed = true; i += 1; continue; }
        let name = "";
        while i < n && !is_space(cs[i]) && cs[i] != '=' && cs[i] != '>' && cs[i] != '/' { name += cs[i]; i += 1; }
        let value = ();
        if i < n && cs[i] == '=' {
            i += 1;
            let q = cs[i];
            value = "";
            if q == '"' || q == '\'' {
                i += 1;
                while i < n && cs[i] != q { value += cs[i]; i += 1; }
                i += 1;
            } else {
                while i < n && !is_space(cs[i]) && cs[i] != '>' { value += cs[i]; i += 1; }
            }
        }
        attrs.push([name, value]);
    }
    #{ tag: tag.to_lower(), attrs: attrs, closed: closed }
}

// Nodes from `src` at `pos` until the closing tag of `close` (or the end).
// Returns #{ nodes, pos }.
fn parse_nodes(src, pos, close) {
    let nodes = [];
    let n = src.len();
    let p = pos;
    while p < n {
        let lt = src.index_of("<", p);
        if lt < 0 { nodes.push(#{ t: "text", s: src.sub_string(p) }); p = n; break; }
        if lt > p { nodes.push(#{ t: "text", s: src.sub_string(p, lt - p) }); }
        if src.sub_string(lt, 4) == "<!--" {
            let e = src.index_of("-->", lt);
            let stop = if e < 0 { n } else { e + 3 };
            nodes.push(#{ t: "text", s: src.sub_string(lt, stop - lt) });
            p = stop;
            continue;
        }
        let gt = src.index_of(">", lt);
        if gt < 0 { nodes.push(#{ t: "text", s: src.sub_string(lt) }); p = n; break; }
        // a ">" inside a double-quoted attribute value: take the next one
        loop {
            let piece = src.sub_string(lt, gt - lt + 1);
            if piece.split("\"").len() % 2 == 1 { break; }
            let more = src.index_of(">", gt + 1);
            if more < 0 { break; }
            gt = more;
        }
        let text = src.sub_string(lt, gt - lt + 1);
        p = gt + 1;
        if text.starts_with("</") {
            return #{ nodes: nodes, pos: p };
        }
        let tg = parse_tag(text);
        let el = #{ t: "el", tag: tg.tag, attrs: tg.attrs, kids: [] };
        if !tg.closed && !is_void(tg.tag) {
            let inner = parse_nodes(src, p, tg.tag);
            el.kids = inner.nodes;
            p = inner.pos;
        }
        nodes.push(el);
    }
    #{ nodes: nodes, pos: p }
}

// ---- Rendering

// Trailing whitespace that holds a line break goes (QWeb around block <t>).
fn strip_break(s) {
    let cs = s.to_chars();
    let i = cs.len();
    let broke = false;
    while i > 0 && is_space(cs[i - 1]) { if cs[i - 1] == '\n' { broke = true; } i -= 1; }
    if broke { s.sub_string(0, i) } else { s }
}

fn attr_of(el, name) {
    for a in el.attrs { if a[0] == name { return a[1]; } }
    ()
}

fn has_attr(el, name) {
    for a in el.attrs { if a[0] == name { return true; } }
    false
}

fn is_block_t(el) {
    el.t == "el" && el.tag == "t" && (has_attr(el, "t-if") || has_attr(el, "t-elif") || has_attr(el, "t-else") || has_attr(el, "t-set") || has_attr(el, "t-foreach"))
}

// "font-size: 13px;" → "font-size:13px", declarations joined by "; " (Odoo's sanitizer).
fn compact_style(style) {
    let out = [];
    for d in `${style}`.split(";") {
        let decl = d;
        decl.trim();
        if decl == "" { continue; }
        let c = decl.index_of(":");
        if c < 0 { out.push(decl); continue; }
        let prop = decl.sub_string(0, c);
        let val = decl.sub_string(c + 1);
        prop.trim();
        val.trim();
        out.push(`${prop}:${val}`);
    }
    let s = "";
    for i in 0..out.len() { if i > 0 { s += "; "; } s += out[i]; }
    s
}

fn absolute(url, base) {
    let u = `${url}`;
    if base != () && u.starts_with("/") && !u.starts_with("//") { return `${base}${u}`; }
    u
}

// A signature inside a mail quote: every opening tag gets data-o-mail-quote="1", as Odoo's
// mail rendering marks it.
fn quoted(html) {
    let out = "";
    let rest = `${html}`;
    loop {
        let i = rest.index_of("<");
        if i < 0 { out += rest; break; }
        out += rest.sub_string(0, i);
        rest = rest.sub_string(i);
        let close = rest.index_of(">");
        if close < 0 { out += rest; break; }
        let tag = rest.sub_string(0, close + 1);
        rest = rest.sub_string(close + 1);
        if tag.starts_with("</") || tag.starts_with("<!") || tag.contains("data-o-mail-quote") { out += tag; continue; }
        let name_end = tag.len() - 1;
        for stop in [" ", "/", ">"] {
            let k = tag.index_of(stop, 1);
            if k >= 1 && k < name_end { name_end = k; }
        }
        out += tag.sub_string(0, name_end) + " data-o-mail-quote=\"1\"" + tag.sub_string(name_end);
    }
    out
}

// t-out's value as HTML: escaped text, or the HTML value itself.
fn out_value(expr, ctx) {
    let v = ev(expr, ctx);
    if is_html(expr, ctx) { return quoted(as_text(v)); }
    m::escape(as_text(v))
}

// Renders `nodes`; `strip_end`: the body of a block <t> loses its trailing line break.
// Returns #{ out, sets } (t-set values flow on to later siblings).
fn render_nodes(nodes, ctx, strip_end) {
    let parts = [];
    let c = ctx;
    let chain_done = true;
    let n = nodes.len();
    for i in 0..n {
        let node = nodes[i];
        if node.t == "text" {
            let s = node.s;
            if strip_end && i == n - 1 { s = strip_break(s); }
            parts.push(s);
            continue;
        }
        if is_block_t(node) && i > 0 && nodes[i - 1].t == "text" {
            parts[parts.len() - 1] = strip_break(parts[parts.len() - 1]);
        }
        // conditions (t-if / t-elif / t-else), on <t> and on plain elements
        let show = true;
        if has_attr(node, "t-if") {
            show = !falsy(ev(attr_of(node, "t-if"), c));
            chain_done = show;
        } else if has_attr(node, "t-elif") {
            if chain_done { show = false; } else { show = !falsy(ev(attr_of(node, "t-elif"), c)); chain_done = show; }
        } else if has_attr(node, "t-else") {
            show = !chain_done;
            chain_done = true;
        }
        if !show { parts.push(""); continue; }
        if node.tag == "t" {
            for a in node.attrs {
                if a[0].starts_with("t-") && !["t-if", "t-elif", "t-else", "t-set", "t-value", "t-out", "t-esc"].contains(a[0]) { refuse(`${a[0]}="${a[1]}"`); }
            }
            if has_attr(node, "t-set") {
                c.sets[attr_of(node, "t-set")] = ev(attr_of(node, "t-value"), c);
                parts.push("");
                continue;
            }
            let expr = if has_attr(node, "t-out") { attr_of(node, "t-out") } else { attr_of(node, "t-esc") };
            if expr != () {
                let v = ev(expr, c);
                if v == () { parts.push(render_nodes(node.kids, c, false).out); } else { parts.push(out_value(expr, c)); }
                continue;
            }
            parts.push(render_nodes(node.kids, c, is_block_t(node)).out);
            continue;
        }
        // a plain element: its attributes in order, directives rendered in place
        let open = `<${node.tag}`;
        let content = ();
        for a in node.attrs {
            let name = a[0];
            let value = a[1];
            if ["t-if", "t-elif", "t-else"].contains(name) { continue; }
            if name == "t-out" || name == "t-esc" { content = out_value(value, c); continue; }
            if name.starts_with("t-attf-") {
                name = name.sub_string(7);
                value = m::escape(interpolate(value, c));
            } else if name.starts_with("t-att-") {
                name = name.sub_string(6);
                let v = ev(value, c);
                if v == () { continue; }
                value = m::escape(as_text(v));
            } else if name.starts_with("t-") {
                refuse(`${name}="${value}"`);
            }
            if value == () { open += ` ${name}`; continue; }
            if name == "style" { value = compact_style(value); }
            if name == "href" || name == "src" { value = absolute(value, c.base_url); }
            open += ` ${name}="${value}"`;
        }
        open += ">";
        if is_void(node.tag) { parts.push(open); continue; }
        let inner = if content != () { content } else { render_nodes(node.kids, c, false).out };
        parts.push(`${open}${inner}</${node.tag}>`);
    }
    let out = "";
    for p in parts { out += p; }
    #{ out: out, sets: c.sets }
}

// The template rendered for one record: #{ subject, body, email_from, partner_to, lang }, or
// #{ refused: "<expression>" } when it uses anything nodo can't fill in. `template` is a
// `mail_template` row, `ctx` context()'s answer.
fn render(template, ctx) {
    if template == () { return #{ refused: "the template is gone" }; }
    let body = translated(template.body_html);
    if body == () { return #{ refused: "an empty template" }; }
    try {
        let parsed = parse_nodes(body, 0, ());
        let html = render_nodes(parsed.nodes, ctx, false).out;
        return #{
            subject: interpolate(translated(template.subject), ctx),
            body: html,
            email_from: interpolate(template.email_from, ctx),
            partner_to: interpolate(template.partner_to, ctx),
            lang: interpolate(template.lang, ctx),
        };
    } catch (err) {
        let s = `${err}`;
        let k = s.index_of("nodo-template: ");
        if k < 0 { throw err; }
        return #{ refused: s.sub_string(k + 15) };
    }
}

// The message's Message-Id, built from its event so a second run finds the message an earlier
// run wrote (processor.md "Idempotency"): Odoo's format, nodo's host.
fn event_message_id(event) {
    let at = date(`${event.created_at}`);
    `<${event.id}.${at.format("%s")}.000000-openerp-${event.res_id}-${event.model}@nodo>`
}

// The message a template posts on record (`model`, `res_id`): `message_type` "auto_comment" (a stage's
// template, as 5333) or "notification" (the rating request, as 5335); a note under the tracking
// message, Odoo's light layout, no signature of its own. `author_partner_id` and `email_from`
// are the author (the save's author, or the rating's operator).
fn template_message(model, message_type, res_id, rendered, author_partner_id, email_from, company_id, message_id, parent_id, author_uid, at) {
    #{
        model: model,
        res_id: res_id,
        message_type: message_type,
        subtype_id: 2,
        subject: rendered.subject,
        body: rendered.body,
        author_id: author_partner_id,
        email_from: email_from,
        reply_to: email_from,
        email_layout_xmlid: "mail.mail_notification_light",
        email_add_signature: false,
        reply_to_force_new: false,
        record_company_id: company_id,
        message_id: message_id,
        parent_id: parent_id,
        create_uid: author_uid,
        write_uid: author_uid,
        date: m::seconds(at),
    }
}

// Why the event can't be handled, as the Pending events page says it.
fn refusal_text(refused) {
    `This stage's email uses something nodo can't fill in yet: ${refused}`
}
