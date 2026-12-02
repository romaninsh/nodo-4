// Tags (chunk 06): finding a tag by its typed name, creating and renaming one the way Odoo does.
// project_tags.name is translated jsonb ({"en_US": "Office", "fr_FR": "Bureau"}): read in the
// reader's language, falling back to en_US; created with en_US plus the writer's language;
// renamed in the writer's language, every other language kept.
// Spec: agents/chunks/06-tags/notes/translated-names.md, my-tags.md, search-more.md.

// The reader's language: session.lang, "en_US" when it is empty (the desktop's own session).
fn lang_of(lang) {
    if lang == () || lang == "" { "en_US" } else { lang }
}

// A tag's name as `lang` reads it: that language, else English (label: the stored row's
// en_US column, for a row without `name`).
fn shown(row, lang) {
    let names = row.name;
    if type_of(names) == "map" {
        let l = lang_of(lang);
        if names.contains(l) && names[l] != () && names[l] != "" { return names[l]; }
        if names.contains("en_US") && names.en_US != () { return names.en_US; }
    }
    row.label
}

// New tags as typed: plain names or #{ name, color } (the colour picked on the new chip,
// search-more.md). Names trimmed; empty ones and case-insensitive repeats dropped, in order.
// Each item is #{ name, color } with color () when none was picked; a picked colour outside
// 1..11 throws "Pick one of the 12 colours".
fn clean_names(raw) {
    let out = [];
    let seen = [];
    if raw == () { return out; }
    for r in raw {
        let color = ();
        let w = if type_of(r) == "map" { color = r.color; `${r.name}` } else { `${r}` };
        if type_of(r) == "map" && r.name == () { w = ""; }
        w.trim();
        if w == "" { continue; }
        if color != () {
            color = parse_int(`${color}`);
            if color < 1 || color > 11 { throw "Pick one of the 12 colours"; }
        }
        let lw = w.to_lower();
        if seen.contains(lw) { continue; }
        seen.push(lw);
        out.push(#{ name: w, color: color });
    }
    out
}

// The id of the tag among `rows` (pass table("tag").list()) whose name as `lang` reads it
// equals `w` ignoring case (Odoo's name_create `=ilike`), else (). Rows whose id is `except`
// are skipped (a rename's own tag). Compared here rather than in a query, so it reads the same
// in Postgres and in the scenario tests' store; tags are few.
fn find(rows, w, lang, except) {
    let lw = w.to_lower();
    for x in rows {
        let id = parse_int(`${x.id}`);
        if except != () && id == except { continue; }
        let s = shown(x, lang);
        if s != () && s.to_lower() == lw { return id; }
    }
    ()
}

// A new tag's row: the name under en_US (Odoo's fallback, on every tag) and, for a writer in
// another language, under theirs too, as Odoo's create does. `color` is 1-11.
fn new_tag(name, lang, color) {
    let names = #{ en_US: name };
    let l = lang_of(lang);
    if l != "en_US" { names[l] = name; }
    #{ name: names, color: color }
}

// Creates the tag through `tags` (pass table("tag")) and returns its id. The insert writes the
// whole `name` jsonb; the patch of `label` (its en_US key) changes nothing in Postgres, and gives
// the scenario tests' in-memory store, which keeps `label` as a column of its own, the English
// name that board.yaml and form.yaml look tags up by (FEEDBACK.md, "nested_path in scenario
// tests"). One write can't carry both: Postgres refuses `name` whole and by its key together.
// `color` () picks a random one of 1-11, as Odoo's _get_default_color (the one place it is
// drawn; architecture review #5).
fn create(tags, name, lang, color) {
    let c = if color == () { random_int(1, 11) } else { color };
    let id = tags.insert(new_tag(name, lang, c));
    tags.patch(id, #{ label: name });
    id
}

// The quick adds' #words (P01 review #7): each cleaned word's tag, found by name (`find`) or
// created (`create`), one per spelling group; returns the tag ids. `tags` is table("tag").
fn ids_for_words(tags, words, lang) {
    let all = tags.list();
    let out = [];
    for n in clean_names(words) {
        let id = find(all, n.name, lang, ());
        if id == () { id = create(tags, n.name, lang, ()); }
        if !out.contains(id) { out.push(id); }
    }
    out
}

// ids_for_words, then a link row per tag on `task_id` (`links` is the link table: todo_tag,
// task_tag).
fn link_words(tags, links, task_id, words, lang) {
    for id in ids_for_words(tags, words, lang) { links.insert(#{ project_task_id: task_id, project_tags_id: id }); }
}

// `names` renamed to `label` in `lang`: that key set, en_US too when it is missing, the other
// languages kept (Odoo's write on a translated field).
fn renamed(names, label, lang) {
    let out = if type_of(names) == "map" { names } else { #{} };
    out[lang_of(lang)] = label;
    if !out.contains("en_US") || out.en_US == () { out.en_US = label; }
    out
}

// Odoo's rule (tags_own_write_rule, tags_manager_rule): the refusal for `me` changing `row`, or
// () when they may. Managers may change any tag.
fn refusal(row, me, is_manager) {
    if is_manager == true { return (); }
    if row.on_project == true { return "This tag is used by a project; only a project manager can change it"; }
    if row.create_uid == () || parse_int(`${row.create_uid}`) != me { return "You can only change tags you created"; }
    ()
}
