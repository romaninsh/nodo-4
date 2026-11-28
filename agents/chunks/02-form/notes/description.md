# Description: the HTML field, sanitising, version history, title from the first line

Studied 2026-11-28 on to-do 176: created with a two-line description, added a third line (saved
by leaving through the breadcrumb), opened Version History, compared, restored the first version
and saved. `project_task.description` and `html_field_history` read after each step.

## What Vantage already does

- Cleaning HTML on every write: `html::sanitize(text)` in the `todo` table's `normalise` hook
  (`vantage-queries/references/hooks.md`, "Rich text"): every caller, the API and the desktop
  included. Its default allow-list keeps text, lists, tables, headings, images, links, quotes,
  code, `class`, `style`, `id`, `data-*`, and removes scripts, event handlers, frames, forms and
  unsafe URLs. Stored HTML Odoo wrote comes back unchanged when nothing is unsafe.
- A plain-text view of HTML: `html::text(text)` (for the first-line rule below).
- Reading the history's metadata: a SQL `expr:` column over the jsonb (`open-and-save.md`,
  table `todo_detail`); no query per revision.
- The editor itself: a web component (below); Vantage has no editor to configure.

## What the user sees

- Under Deadline, an editor with the placeholder "Type Here...", no border, full width; Odoo's
  toolbar on selection (bold, italic, lists, headings, links, checklists, "/" commands),
  images by paste or drop, collaborative cursors, whiteboard. Markdown-like typing "**x**" stays
  literal (seen).
- Typed `<b>x</b>` is text, stored escaped: `second line &lt;b&gt;x&lt;/b&gt;` (seen).
- ⋮ → **Version History** opens "To-do History": left a timeline of versions ("2 minutes ago by
  Mitchell Admin" with avatar), newest first; right the selected version, a header "Showing
  <name>'s description from <date>", a "Show comparison" switch (added text green, removed red,
  "Comparing current description with <name>'s version from <date>"). Buttons "Restore history"
  (disabled on the current version) and "Discard". Restore asks "Are you sure you want to
  restore this version?" / "Restoring will replace the current content with the selected
  version. Any unsaved changes will be lost." / Restore · Cancel; then the editor shows the old
  text and the form is dirty (saved like any edit). With no history: a toast "The To-do
  description lacks any past content that could be restored at the moment." An empty old
  version reads "The To-do description was empty at the time."
- The timeline has one entry more than the stored revisions: the current text (dated by the
  newest revision) and, per revision, the text before it (the oldest dated by the to-do's
  creation, "10:26:03"). Screens: `shots/odoo-version-history*.png`.

## What the original's code does

- `project_task.py:description = fields.Html(sanitize_attributes=False)`; `html_sanitize`
  (`odoo/tools/mail.py:html_sanitize`, `SANITIZE_TAGS`): kills `script style iframe frame embed
  object meta link base head title noscript`, removes `html body` tags, removes forms and
  conditional comments, keeps all attributes (`sanitize_attributes=False` → `safe_attrs_only`
  off, so `style` and every `data-*` stay), `javascript:` URLs cleaned by lxml.
- The editor writes `<div data-oe-version="2.0" data-last-history-commits="…">` on the first
  block and `<div>` per line (not `<p>`); `data-last-history-commits` is the collaboration log
  (`html_editor/tools.py:handle_history_divergence`, Odoo's bus; around the request).
- History (`html_editor/models/html_field_history_mixin.py:HtmlFieldHistoryMixin.write`;
  `project_task.py:_get_versioned_fields` = `['description']`):
  - on create: nothing (`html_field_history` dropped, stays NULL);
  - on a write that changes `description` (after sanitising): a revision is **prepended** to
    `html_field_history['description']`:
    `{"patch": <reverse patch new → old>, "revision_id": <previous first id + 1, or 1>,
    "create_date": "<now, Python isoformat: 2026-11-28T10:26:16.738113>", "create_uid": <uid>,
    "create_user_name": "<user name>"}`; list cut to 300 (`_html_field_history_size_limit`);
  - the patch (`html_editor/models/diff_utils.py:generate_patch`): both texts lose `\n` and the
    `data-last-history-commits` attribute, are split on `<` into "lines", and difflib's
    `SequenceMatcher(None, new, old, False).get_grouped_opcodes(0)` turns into operations joined
    by `\n`: `+@i:<lines…>` insert old lines after new line i, `-@i[,j]` delete new lines i..j,
    `R@i[,j]:<lines…>` replace them with old lines (each content line prefixed by `<`, so the
    text after `:` reads as HTML);
  - restoring revision r (`html_field_history_get_content_at_revision`): start from the current
    text and apply every revision with `revision_id >= r`, newest first (`apply_patch`).
- Version History dialog: `web` `HistoryDialog` with `html_field_history_metadata` (the list
  without patches) and RPCs for content and comparison per revision.
- Title from the description (`project_todo/models/project_task.py:create`): when a to-do is
  created **without a name**: if `description` is truthy, `html2plaintext(description)`,
  `strip()`, remove every `*`, take the text before the first newline, and cut to 97 characters
  + "..." when longer than 100; else "Untitled to-do". `odoo/tools/mail.py:html2plaintext`:
  `<b>`/`<strong>`/`<h3>` → `*`, `<h1>`/`<h2>` → `**` (removed by the rule), `<em>` → `/` (kept),
  links get ` [1]`, images `<file name> [n]`, `</p>` and `<br>` → newline, other tags → space,
  double spaces collapsed, entities `&gt; &lt; &amp; &nbsp;` decoded, each line stripped.
  **No UI path in To-do reaches it**: the form's title is required (seen: "Missing required
  fields"), quick add requires a title. It applies to the "Add a To-Do" wizard (chunk 04, the
  summary is optional) and the phone's share target (around the request).

## What the database shows

- After create: `description` = `<div data-oe-version="2.0" data-last-history-commits=",2564…">Analyst2: **from** description first line</div><div>second line &lt;b&gt;x&lt;/b&gt;</div>`,
  `html_field_history` NULL.
- After adding "third line added" (Odoo saved it when I left through the breadcrumb, 10:26:16.738):
  `{"description": [{"patch": "-@5,6", "create_uid": 2, "create_date": "2026-11-28T10:26:16.738113", "revision_id": 1, "create_user_name": "Mitchell Admin"}]}`
  (the new text has 7 `<`-lines; deleting 5 and 6 gives the old one), no message.
- After restoring revision 1 and saving (10:28:38): description back to the two lines **without**
  the `data-last-history-commits` attribute; history
  `[{"patch": "+@4:<div>third line added</div>", "revision_id": 2, "create_date": "2026-11-28T10:28:38.906006", …}, {…revision 1…}]`;
  no message.
- A write at 10:26:36 while the form was only open changed `write_date` and nothing visible
  (the collaborative editor re-saving its commit ids, most likely); no revision. Not copied.

## Anti-patterns

- **A history nobody can find** (⋮ → Version History) and **no record of the change in the
  chatter**. Kept as Odoo (familiar; chatter is chunk 03), but our ⋮ entry reads "Version
  history" and is disabled with a tooltip when there is none, instead of a toast.
- **Collaboration ids written into the content** (`data-last-history-commits`): ours never writes
  it; it keeps what is stored when the user doesn't touch the text.

## Our design

- `todo` (and `todo_detail`) columns `description` (exists) and `html_field_history` (json).
- `todo.hook.normalise`: `if record.description != () { record.description = html::sanitize(record.description); }`
  (before the audit stamps). Odoo's own HTML (divs, `data-oe-*`, `style`) survives the default
  allow-list; check with the three "Welcome" to-dos' 6.9 KB descriptions (`run_data_script`:
  `html::sanitize(d) == d`). If the default list strips something Odoo keeps, pass a policy with
  the missing attributes; note the difference in FEEDBACK.md.
- `lib/html_history.rhai` (new, pure):
  - `strip_commits(html)`: drops ` data-last-history-commits="…"` and `\n`;
  - `make_patch(new_html, old_html)`: lines = split on `<`; trim the common head (p lines) and
    tail (s lines); one operation for the differing middle, formatted exactly as
    `diff_utils.py:_format_line_index`: middle of new empty → `+@{p-1}:` + `<`-joined old
    middle; middle of old empty → `-@p` or `-@p,{p+n-1}`; both → `R@p[,…]:` + old middle.
    Odoo applies any valid patch, so one operation is enough; for a single insertion or
    deletion it equals Odoo's own (both cases above reproduce exactly).
  - `apply_patch(html, patch)`: Odoo's `apply_patch` (reverse order, same index rules).
  - `revision(history, patch, me_uid, me_name, at)`: the new list (prepended, `revision_id`
    +1, `create_date` as Python isoformat in UTC: `%Y-%m-%dT%H:%M:%S%.6f`, the `.ffffff` left
    out when the microseconds are 0), cut to 300.
  - `content_at(current, history, revision_id)`: applies revisions `>= revision_id` newest first.
- `save_todo` with `description`: sanitise (the hook does it; compute the patch on the
  sanitised value: call `html::sanitize` in the body too), skip when equal to the stored value,
  else patch `description` and `html_field_history` (`#{ description: revision(...) }` merged
  into the stored map; keep other keys). No message.
- Version history over the API: action `description_version` (`table: todo`, row action, no
  write, not atomic): params `revision_id` (int), `compare` (bool) → `#{ html }` (the content at
  that revision; with `compare`, the content with `<ins>`/`<del>` marks of a word-level diff, our
  own simpler comparison). Restore is a plain `save_todo { description: <that html> }`.
- `lib/board.rhai:title_from_description(html)`: `""`/`()` → "Untitled to-do"; else
  `html::text` with Odoo's replacements first (`<em>` → `/`, links → ` [n]`, images
  `<name> [n]`), remove `*`, strip, first line, cut 97 + "..." over 100. Used by `create_todo`
  only when chunk 04 calls it without a name (the form keeps the title required: Q-F4,
  answered 2026-11-28).
- Web `DescriptionEditor`: a rich-text editor that writes plain HTML (Tiptap with StarterKit,
  Link, TaskList, Image by URL; no collaboration, no whiteboard); placeholder "Type Here...";
  saved with the form's Save (no autosave, Q-F1). `VersionHistory` dialog as Odoo's (timeline, show comparison,
  restore with the same confirmation text).

## How the rest is checked

- That sanitising keeps Odoo's markup: `run_data_script` on the stored descriptions (above).
- That Odoo reads our history: save a description change in nodo-4, open Version History in the
  Odoo tab, restore the previous version there: the text must come back exactly.
- Editor behaviour and the dialog: on the web screen.

## Scenario

`tests/scenarios/form.yaml`: `description` ("Mitchell adds a line", "Mitchell replaces a word"),
`restore-version`, `title-from-description` (the helper through `create_todo` without a name,
only for chunk 04; Q-F4) and `create-without-title` (the form's title stays required); what-ifs `script-in-description` (stripped), `same-description`
(no revision), `history-cap` (the 301st revision drops the oldest).
