# Translated tag names (`project_tags.name` jsonb)

Studied 2026-11-29: `project/models/project_tags.py` (`name = fields.Char(translate=True)`,
`_name_uniq unique (name)`), the database, `table/tag.yaml`, and a scenario run of the create
paths. Read with `.claude/skills/vantage-faq/references/translated-text.md`.

## What the database shows

- Every tag's `name` is `{"en_US": "<name>"}`; `res_lang` has only `en_US` active; Mitchell,
  Marc and light all have `lang en_US`.
- Tags nodo-4 created (20 "ImplTag") look the same as Odoo's (18 "AnalystNewTag"):
  `{"en_US": "ImplTag"}`, so the live writes are right today.
- The unique constraint is on the whole jsonb: `{"en_US": "Office"}` and `{"en_US": "office"}`
  can both exist; both apps avoid it by reusing a tag by case-insensitive name first.

## What the original's code does

- Create (`name_create`, the Create New form, quick add): the value is stored under `en_US`
  and, when the user's language isn't `en_US`, under that language too.
- Read: the user's language, falling back to `en_US`.
- Write (rename, not offered in To-do: `rename-delete.md`): sets the user's language key, keeps
  the others.

## What we have

- `table/tag.yaml`: `name` (json, hidden) and `label` = `nested_path: name.en_US`. Inserts in
  `quick_add`, `create_todo`, `save_todo` write `#{ label: w, color }`. Live: Postgres gets
  `{"en_US": w}` ✓. In scenario tests the in-memory store keeps `label` as a plain column and
  `name` stays empty (seen 2026-11-29: `tests/scenarios/tags.yaml#create-names` is red on
  exactly that assert), so no test can prove the jsonb today.
- Recolour (`recolour.md`) patches `color` only: other languages are untouched.
- Readers always see `en_US`, never their own language.

## Anti-patterns

- None in Odoo. On our side: a name written as a plain string or as one key would drop the
  others; never do that (vantage-faq "translated text").

## What Vantage already does

- A JSON column and a per-reader `expr:` label reading `session.lang` (the faq recipe).

## Our design

- Now (en_US only installed): every create path builds the row with one helper,
  `lib/tags.rhai:new_tag(name, color)` → `#{ name: #{ en_US: name }, label: name, color }`
  (or without `label` if Vantage refuses both: the implementer checks that the live row is
  still `{"en_US": name}` and that `where("label", …)` lookups still find it in memory, and
  writes FEEDBACK.md if the nested path and the parent can't be set together). Used by
  `quick_add`, `create_todo`, `save_todo`, `multi_edit` (`new_tags`) and any pending tag with a
  colour (`search-more.md`).
- Later, only if another language gets installed (Q-T7): `session.fields.lang` set at sign-in
  from `res_partner.lang`; `label` becomes the faq's `coalesce(name->>session.lang,
  name->>'en_US')` expr; `new_tag` adds the reader's key beside `en_US`. Not built now.

## How it is checked

`tests/scenarios/tags.yaml`, scenario `create-names` (quick add and form create write
`name == #{ en_US: … }`, trimmed; what-if `quick-add-existing-other-case`) and `recolour-own`
(Marc's tag keeps its `fr_FR` key). Live: read the new row with psql and open it in Odoo.
