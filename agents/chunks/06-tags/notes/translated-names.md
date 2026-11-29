# Translated tag names (`project_tags.name` jsonb), each person's language (Q-T7)

Q-T7 (the user, 2026-11-29): show tag names in each person's language **now**, falling back to
English, and keep every language Odoo stores when creating or renaming.

Studied 2026-11-29: `project/models/project_tags.py` (`name = fields.Char(translate=True)`,
`_name_uniq unique (name)`, `name_create` with `=ilike`), the database, `table/tag.yaml`, and a
scenario run of the create paths. Read with
`.claude/skills/vantage-faq/references/translated-text.md`.

## What the database shows

- Every tag's `name` is `{"en_US": "<name>"}`; `res_lang` has only `en_US` active; Mitchell,
  Marc and light have `res_partner.lang = en_US`. So today everyone sees the same names; the
  work below makes a second language work the day it is installed.
- Tags nodo-4 created (20 "ImplTag") look the same as Odoo's (18 "AnalystNewTag").
- `UNIQUE (name)` is on the whole jsonb: `{"en_US": "Office"}` and `{"en_US": "office"}` can
  both exist; every create path reuses by case-insensitive name first.

## What the original's code does

- **Read**: the user's language (`res_partner.lang`, via the context), falling back to `en_US`.
- **Search** (`ilike` in the picker, `=ilike` in `name_create` and quick add `#tag`): on the
  value in the user's language with the same fallback (`COALESCE(name->>lang, name->>'en_US')`).
- **Create** (`Create "x"`, quick add, Create New): `{"en_US": x}`, plus `{lang: x}` when the
  user's language isn't `en_US`.
- **Write** (rename): sets the user's language key; sets `en_US` too when it is missing; other
  languages stay.

## What we have

- `table/tag.yaml`: `name` (json, hidden) and `label` = `nested_path: name.en_US` (always
  English). Inserts in `quick_add`, `create_todo`, `save_todo` write `#{ label: w, color }`.
  Live: Postgres gets `{"en_US": w}`. In scenario tests the in-memory store keeps `label` as a
  plain column and `name` stays empty (seen 2026-11-29: `tags.yaml#create-names` is red on that
  assert).
- Lookups by name use `where("label", "like", w)` (English only).
- The session has no language (`application.yaml` `session.fields`: `uid`, `name`).

## Anti-patterns

- None in Odoo. On our side: never write a name as a plain string or a single key (vantage-faq
  "translated text").

## What Vantage already does

- A JSON column and a per-reader `expr:` label reading `session.lang` (the faq recipe); each
  person gets their own copy of the column.

## Our design

- `application.yaml` `session.fields.lang: {}`. `action/sign_in.yaml` sets it from the person's
  `res_partner.lang`, `"en_US"` when empty or not an active `res_lang`. The desktop session gets
  `"en_US"`. `table/odoo_user.yaml` / `person.yaml`: add `partner.lang`.
- `table/tag.yaml`: `label` becomes the faq expr `coalesce(name->>session.lang,
  name->>'en_US')` (read-only, `title`, `searchable`); `name` stays the stored column. Sorting
  and the picker's "contains" filter run on that expr, so each person sees and searches their
  language.
- `lib/tags.rhai` (new), used by every path that creates, finds or renames a tag
  (`quick_add`, `create_todo`, `save_todo`, `multi_edit` `new_tags`, `rename_tag`, pending
  coloured new tags):
  - `shown(name, lang)` → `name[lang] ?? name.en_US`;
  - `find(word, lang)` → the first tag (by shown name) whose shown name equals `word` ignoring
    case, read from `table("tag").list()` and compared in Rhai (tags are few: 21), so the same
    code works live and in scenario tests, where `label` isn't computed;
  - `new_tag(word, color, lang)` → `#{ name: #{ en_US: word } + (#{ lang: word } when lang !=
    "en_US"), color }`, the word trimmed; no `label` (an expr now);
  - `renamed(name, label, lang)` → a copy of `name` with `[lang] = label`, and `en_US = label`
    when missing.
- Web: chips and pickers show `label` as served; nothing else changes.

## As built (implementer, 2026-11-29)

One difference from the design above, for the existing scenarios: `label` stays the English
`nested_path: name.en_US` column (board.yaml and form.yaml look created tags up by
`where("label", …)`, which the memory store can only answer when `label` is written), and the
reader's name is a new column **`name_local`** (the faq expr over `session.lang`, falling back to
`en_US`; title, searchable, sortable). The API's `tags` entity serves both; the web shows
`name_local`. `todo_tag.tag_name` (and so `todo.tag_names`, the "Search Tags for" filter) reads
`name_local` too.

- `session.fields.lang`: a `lang` column in our own sessions file (`tests/schema.sql`;
  `ingress.sh` adds it to an existing file); `sign_in` sets it from `res_partner.lang`, `en_US`
  when empty. The desktop's own session has no `lang`: the expr reads English then. Not checked
  against `res_lang.active` (only `en_US` is installed; the fallback covers a missing key).
- `lib/tags.rhai`: `lang_of`, `shown(row, lang)`, `clean_names` (strings or `#{ name, color }`),
  `find(rows, word, lang, except)` over `table("tag").list()` compared in Rhai, `new_tag`,
  `create(tags, name, lang, color)` (insert `name`, then patch `label`: FEEDBACK.md "nested_path
  in scenario tests"), `renamed`, `refusal` (Odoo's rule).
- Vantage version: checked on `romaninsh/vantage-server:1.16.6` (CI and the live site) in a
  throwaway Postgres: `nested_path` reads and patches keep other keys, the faq expr with
  `session.lang`, sorting and `where` on it, and a related column (`table.ref("tag")
  .field("name_local")`) in the reader's language all work there. `build:` /
  `table.nested_column` also loads on 1.16.6 (not used). Nothing here needs a newer image.

## How it is checked

- `tests/scenarios/tags.yaml`: `create-names` (`name == #{ en_US: … }`, trimmed),
  `recolour-own` (a recolour keeps the `fr_FR` key), `my-tags` (an English rename keeps
  `fr_FR`).
- `tests/scenarios/tags_lang.yaml` (needs `session.fields.lang`, so it loads only once that is
  declared; kept apart so tags.yaml runs meanwhile): a French reader renames (only `fr_FR`
  changes), creates from quick add (`{en_US, fr_FR}`), and `#courses` finds the tag whose
  French name is "Courses".
- Live: read the new row with psql and open it in Odoo.
