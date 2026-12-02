# Vantage 1.16.14

## A rule's `with_condition(sql::expr(…))` can't run in scenario tests

- **Wanted**: one row rule "to-dos I am an assignee on" (`id IN (SELECT task_id FROM project_task_user_rel WHERE user_id = {})`) that also holds while the scenario tests run the board's actions.
- **Tried**: `table.with_condition(sql::expr(…, [session.uid]))` in `table/todo.yaml` and the `user_id` datasource rule.
- **Happened**: on Postgres it works; in `test_run` every body that touches the table fails with `native condition isn't this table's condition type (expected: "vantage_memory::eval::condition::MemoryCondition", …)`.
- **Workaround**: the board actions (toggle_done, set_priority, move_card, quick_add) are rule exceptions and check "I am an assignee / it's my column" in their bodies; direct table writes by sessions are refused by the rule scripts. Proven by `tests/access/*.yaml` and `tests/api/cross_user.mjs`.

## A write to a row outside the rule's set is "failed", not "refused"

- **Wanted**: an access test "Marc can't rename Mitchell's to-do" that passes with `expect: refused`.
- **Tried**: `patch` on a row the identity's rule hides (`todo` 67 as demo; `personal_stage` 5 as demo).
- **Happened**: the write is blocked before any hook with `row isn't in this set (table: "project_task")`, and the access test reports `the write failed, not refused` (red). A `delete` of such a row reported `allowed` (the row was untouched, the run not dirty), until the table got `deny: { actions: [delete] }`.
- **Workaround**: those cases are left out with a comment; the same writes over the API answer `no record `67``.
- **Again (chunk 07)**: `delete` of `personal_stage` 5 as demo: `expect: refused` is red with "the write was allowed", and `expect: { allowed: true, then: { visible: false } }` is red with "the record is still there". The skill (access-tests.md) says it reports `refused: deleted nothing, the row is outside demo's set`. `deny: delete` doesn't fit: the `delete_column` action deletes columns. Case left out with a comment.

## In scenario tests, `where("id", …)` matches nothing and ids read back as text

- **Wanted**: `todos.where("id", result.id).first()` in an assert.
- **Happened**: no row (with the int and with the text id); `table("todo").get(result.id)` finds it. An inserted row's `.id` reads `"1"` while its foreign keys hold `1`.
- **Workaround**: `get(result.id)` and `parse_int(x.id)` in the asserts.

## One change re-pulls the same window twice (watch events aren't coalesced)

- **Wanted**: one live change → one re-pull per open window.
- **Tried**: statement-level NOTIFY triggers with an empty payload (Postgres sends one notification per channel per transaction), an `atomic: true` action (one transaction), and `postgres: { listen }` trimmed to the tables a key really reads.
- **Happened**: one `quick_add` over the API (inserts into project_task and project_task_user_rel in one transaction) logged 2 `watch_event`s for `todo` and 2 for `todo_user`, and the web client's identical windows ran twice within ~20 ms (todo 18 rows, 10.3 ms and 10.8 ms; todo_user 23 rows twice). Before trimming `listen` it was 9 watch events and 10 window re-pulls; after, 4 and 7. The desktop assignees binder re-pulled once.
- **Guess**: the API's own write and the NOTIFY echo of it both trigger a re-pull, with no debounce between them.
- **Workaround**: none in project files beyond the trimmed `listen` lists.

## An `array` action param is typed `string` in the generated client

- **Wanted**: `db.run.multi_edit.start({ ids: [68, 77], … })` type-checked.
- **Happened**: `/v1/schema` lists `ids` as `"type": "array"`, but `vantage.gen.ts` types it `string`; passing an array is a type error, though the server takes it.
- **Workaround**: a cast (`as unknown as string`) in `web/nodo/src/pages/TodoList.tsx`.
- **Fixed** (2026-12-01, client 0.7.4 in web-dev 1.16): the regenerated binding types array params `unknown[]` and json columns `unknown`; the casts are gone.

## A record opened by id doesn't follow live changes

- **Wanted**: the to-do form keeps its record current, as `vantage-api/references/share-links-and-mcp.md` says a record opened by id (`ref(id)` / `open_records`) does.
- **Tried**: `db.todo_detail.ref(id)` (entity `todo_detail`, `api: { list: false }`, a table over `project_task` with `postgres: { listen: [project_task] }`, datasource `notify: true`), and `db.todos.ref(id)` for a to-do the board's open collection no longer holds (done, under the "Open" filter).
- **Happened**: after a `save_todo` (from the page itself or from another session), `todos.ref(178)` kept its old `state` and `todo_detail.ref(178)` its old `description` and `revisions`; a page reload showed the new values. The same `todos` record updates live while the board's collection holds it.
- **Workaround**: the form keeps showing what it saved until the server's copy changes (no timeout), and Version history reads its list through the `description_version` action (no `revision_id`), fresh each time. A description changed elsewhere, or a to-do outside the board's filter, shows the change only after the form is reopened.

## Two table keys over one SQL table don't share rows in scenario tests

- **Wanted**: keep the board's rows light: `todo` (the board) and `todo_text` (description and versions, for the form's actions) both over `project_task`, written in one action.
- **Happened**: in the database they are the same row; in `test_run` each key has its own in-memory store. A to-do inserted through `todo` has no `todo_text` row, so `table("todo_text").patch(new_id, …)` changes nothing and `get(new_id)` is `()`; a fixture record under `todo` doesn't show under `todo_text` either.
- **Workaround**: fixtures carry the text under `todo_text`, and asserts read it there; the description of a newly created to-do is checked over the API instead of in `form.yaml#create-from-form`.

## A row action called with a plain map from another body has no `row`

- **Wanted**: the scenario's `actions.archive(bins_copy)` (a step var, the row as stored) to bind `row`.
- **Happened**: `unknown name row`; `table("todo").record(id)` binds it but reads the guarded table, which fails in tests (the raw-SQL rule above).
- **Workaround**: archive / unarchive / delete_todo also take `args.id` (`is_def_var("row")`).

## A comment ending in `session.` breaks a rule script

- **Happened**: `// … refused for every session.` followed by a new line failed the load with ``reads `session` other than as `session.<field>` `` (the parser joined it with the next line), closing every guarded table until fixed.
- **Workaround**: reworded the comment.

## Postgres `bytea` columns can't be read or written
- **Wanted**: show, download and add files kept in an existing database's binary column (a
  `files` table with `content bytea`), so the app needs no access to another app's disk.
- **Tried**:
  ```yaml
  columns:
    - { name: content, type: string }   # or type: bytes
  ```
  and, for reading, `expr: 'sql::expr("encode(content, ''base64'')")'` on a separate by-id table.
- **Happened**: no such key or verb exists for binary data: `string` binds as text (Postgres
  refuses text into `bytea`), `bytes` is a byte count, and no skill says whether a Rhai `blob`
  binds as `bytea`. The `encode(…)` read path is untested.
- **Workaround**: none; the app lists files (name, size, who, when) and removes them, and
  adding, opening and downloading wait.

## No SHA-1 / SHA-256 of bytes in Rhai
- **Wanted**: store a file's checksum the way the other app sharing the database does (SHA-1
  hex of the content), when an action writes a file.
- **Tried**: looked for `sha1(…)`, `sha256(…)`, `base64_decode(…)` in the Rhai catalogue.
- **Happened**: no such key or verb exists (only `hash_secret`, a keyed hash for secrets).
- **Workaround**: none.

## A web client can't send a file to an action
- **Wanted**: a "Attach files" button (and drag-and-drop, paste) in a web frontend that hands
  the file to an action, which saves it with a message.
- **Tried**: looked for a file param kind in actions, `@vantage-ui/client` runs and the API
  docs.
- **Happened**: no such key or verb exists: action params are JSON values; a size limit,
  progress and a file type for params are not described (base64 in a string param might work,
  untested).
- **Workaround**: none; upload is postponed.

## One `open_table` runs its window query twice on the server
- **Wanted**: each list the page opens costs one query (the performance budget: "the same
  query repeated within one open: never").
- **Tried**: a raw WebSocket script (no `@vantage-ui/client`, no React) that signs in and sends
  one `open_table {table, limit: 100}` per entity, nothing else:
  ```yaml
  # api/<name>.yaml
  entities:
    - name: tags          # plain table with default_sort: label
      observe: tag
      params: { columns: [label, color], default_sort: label }
    - name: activity_cells  # postgres `rhai:` query table, listen: [mail_activity]
      observe: activity_cell
  ```
- **Happened**: the `queries` feed shows two window queries per `open_table`, 10-13 ms
  apart. On a plain table the first has no `ORDER BY` and the second adds the entity's
  `default_sort`. On a query table both are the same query, word for word (a script that
  opened three entities logged six windows; one that opened one entity logged two). In a browser, opening the page logged two
  windows for each of three entities, 3-8 ms each. No warning appears in `list_logs`.
- **Workaround**: none needed for correctness: the queries are small (under 8 ms). Noted in
  NOTES.md as a budget miss caused by Vantage.

## `nested_path` in scenario tests: the memory store keeps the column as its own field
- **Wanted**: one insert that creates a tag as Odoo does, `{"en_US": "Office"}` in the `name`
  jsonb, and is found by `where("label", "Office")` (`label: nested_path: name.en_US`) both on
  Postgres and in `test_run`.
- **Tried** (1.16.15 desktop and the `romaninsh/vantage-server:1.16.6` image, the same result):
  `insert(#{ name: #{ en_US: w } })`, `insert(#{ label: w })`, and both keys together.
- **Happened**: on Postgres each of the first two writes and reads correctly (a `label` patch
  keeps the other languages). In the scenario tests' memory store `label` is a separate
  field: an insert of `name` leaves `label` empty, an insert of `label` leaves `name` empty,
  and a `label` patch doesn't touch `name`. Both keys in one insert work in memory but Postgres
  refuses them: `a write gives a contained record both whole and by dotted keys`.
- **Workaround**: `lib/tags.rhai:create` inserts `name`, then patches `label` with the same
  English name (a no-op on Postgres). Tag lookups compare the `name` maps in Rhai rather than
  query `label` / `name_local` (the per-reader `expr:` column `name_local` isn't computed in
  memory, as no `expr:` column is).

## An insert into an insert-only REST table waits 180 s while the provider is down
- **Wanted**: `table("email_out").insert(…)` (an `api: { read: false, insert: { idempotent: false } }`
  table, `vantage-persistence-rest/references/analytics-recipes.md`) to throw at once when the email
  API can't be reached, so `send_email` marks the notification failed with the reason (Q-V6).
- **Tried**: the local Mailpit stopped (`docker stop`, so the port refuses at once: `curl` gives
  up in 7 ms), then Send again in the web chatter (`send_again` → `send_email` → `deliver_email`).
- **Happened**: the insert keeps retrying for 180 s, then throws `Runtime error: the write gave up
  after 180s (table: "mailer_email_out-<hash>.b_todo_…")` (run `ms: 180135`); the button says
  "Sending…" all that time. When Mailpit came back within the 180 s, the request was delivered
  and the run finished `sent` (85 970 ms). The skill says transport errors are retried only with
  `idempotent: true` (so this one should fail at once), no `breaker_open` came, and the
  datasource has no timeout setting. The table also opened a poll "master" (`master cannot push; re-pulling it on a timer
  table=email_out`), whose re-pull fails every minute with `REST table is insert-only`.
- **Workaround**: `lib/email.rhai:reason` turns that error into "The email service couldn't be
  reached (gave up after 180s)", which the notification keeps (Odoo's red envelope). A provider
  that answers with an error status fails at once. Wanted: the documented no-retry, or a
  timeout setting, for transport errors on a non-idempotent insert.

## `log_event()` is missing in an action another action calls
- **Wanted**: `send_email` logging each delivery attempt with `log_event(#{ … })` (application.yaml
  `log_events:` is set), also when `send_again` calls it.
- **Happened**: called directly it works; called with `actions.send_email(…)` from another
  script the body fails with `Function not found: log_event (map)` (in `test_run`, and over the
  API the nested run logs no attempt either).
- **Workaround**: `send_email` wraps `log_event` in `try`, returns its entries as `attempts` with
  `logged: false`, and the calling action (`send_again`) writes them with its own `log_event`.

## Scenario tests keep one store per table key, even for two keys over one database table
- **Wanted**: `convert_to_task` reads the to-do as `todo` and writes the converted row as `task`
  (both `project_task`; a key per access rule), then `save_task` reads its assignees as
  `task_user` where the conversion wrote them as `todo_user` (both `project_task_user_rel`).
  On Postgres they are the same rows; a scenario should see that too.
- **Happened** (`test_run`, server 1.16.6): each key is its own in-memory table, so the fixture
  needs the to-do twice (`todo` 137 and `task` 137), a write through one key is invisible through
  the other, and `expr:` columns that follow a write (the task's `project_privacy` after its
  project changes) stay as the fixture left them.
- **Workaround**: `tests/fixtures/convert.json` carries the row under both keys; the scenario asserts
  on the key that was written and sets the other in a `before:` (`set("task_user", 106, …)`,
  `set(plumber, #{ project_privacy: … })`), with a comment saying why.

## One rule fragment repeated in every chatter table (solved with relation rules, batch D)
- **Wanted**: Odoo's "which project tasks may this user read" written once and used by `task`,
  `todo_detail` and the chatter's tables (message, follower, notification, reaction, …).
- **Happened**: rule scripts can't `import` from `lib/` (`Module not found`), so the SQL was
  copied into twelve tables. That is still true, but a rule doesn't need to import: it can
  narrow through a relation, and the related table's own rule applies inside the subquery
  (`vantage-faq` relation-rules.md); we had missed it. Since batch D (2026-12-02) only
  `todo_detail` holds the SQL; `message`, `chatter_message`, `follower` and `attachment` narrow
  by `t.ref("record").exists()`, their children by `t.ref("parent_message")` /
  `t.ref("parent_follower")`. Same rows for every user (checked per table against the old SQL);
  the query is `EXISTS (SELECT 1 FROM project_task WHERE <todo_detail's rule> AND id = res_id)`.
- **Still true**: `todo_detail`'s rule is an OR of "a to-do I'm on" and "a task Odoo lets me
  read", which relation closures can't say (two closures can't be OR-ed), so it stays raw SQL
  and can't run in scenario tests; `task` keeps the task half (a rule can't reach its own table
  through a relation).
- **Found on the way**: a rule's `t.ref(...)` takes only a has_many. A column's has_one
  (`references: { table: todo_detail, kind: has_one, name: record }` on `res_id`) fails with
  ``record of mail_message isn't a has_many relation``, and a top-level has_many with
  `foreign_key: id, narrow_via: res_id` with ``mail_message has no relation `record` ``.
  `keys: { id: res_id }` on a top-level has_many works. Wanted: a has_one (child → parent) in
  a rule's closure, which is what "rows of a record I may read" is, and the docs saying which
  kinds a closure takes.

## A `bool` session field reads back as `1` from a SQLite session table
- **Wanted**: `is_project_manager` / `is_project_user` set at sign-in
  (`session.create(id, #{ is_project_manager: true, … })`) and read in rules as
  `session.is_project_manager == true`.
- **Happened**: the session table (`table/session.yaml`, SQLite) declares the columns
  `type: bool`, but a signed-in session reads them back as the integer `1`, so `== true` is
  false: Marc's task screen said "only Project users change tasks" and Mitchell lost the
  project manager's reach. An MCP view or access test with `{ "is_project_manager": true }`
  doesn't show it; only a real sign-in does.
- **Workaround**: the rules test `== true || == 1` (table/todo_detail.yaml, task.yaml,
  project.yaml). Wanted: session fields typed by the session table's column `type:`.

## Client 0.5.2's generator writes a schema its own type refuses
- **Happened**: after a table got a `keys:` relation (`record: { kind: has_many, keys: { id:
  res_id } }`), the web dev container regenerated `vantage.gen.ts` with
  `hasMany.record.foreignKey: null`, and `tsc` failed in `main.tsx`: `SchemaMeta`'s
  `foreignKey` is `string` in 0.5.2 (it is `string | null` in 0.7.4).
- **Workaround**: `schema: schema as never` in `web/nodo/src/main.tsx`, with a comment. The web
  never traverses these relations (they exist for the access rules). Upgrading the client to
  0.7.x removes the cast; not done in this batch.

## `null()` doesn't load in a datasource rule script (P01)
- **Wanted**: the project stages only, `table.where("user_id", "is", null())`, in the `odoo`
  datasource's `user_id` rule (multi-tenant.md lists `"is", null()` for rules).
- **Happened**: the datasource reloaded `valid=false` with ``'null' is a reserved keyword``;
  `where("user_id", "is", ())` loads but fails at run time ("use null() to match NULL"). The
  same `null()` works in `run_data_script`.
- **Workaround**: `with_condition(sql::expr("user_id IS NULL"))` for `task_stage`, which can't
  run in scenario tests, so the Project actions that read stages are rule exceptions.

## One API entity per table forces a second table key (P01)
- **Wanted**: `board_tasks` (a project's cards, listed) beside `tasks` (one task by id, its
  row actions), both over `table/task.yaml`.
- **Happened**: `entities tasks and board_tasks both observe table task; one entity per
  table`. And a row action must run on the entity's own table, so `board_tasks` can't offer
  `move_task`.
- **Workaround**: `table/board_task.yaml`, a second read-only key over project_task whose rule
  reaches `task`'s through a `row` relation (no copied SQL). The card actions are now
  `table: board_task` (their bodies write `task`), so no extra read per click. What stays: 8
  computed columns are copied from `task.yaml` (same SQL, "keep in step" comments). A
  `postgres: base: task, inherit: columns` query table read the same rows under the rule
  (spike, P01 review #4) but can't add the board's own columns next to inherited ones as plainly,
  and row actions on a query table are unproven. Wanted: one entity's list and by-id reads with
  different column sets, or a table that extends another's columns.
- **Also**: scenario steps must name a `board_task` record for these actions (`$c232`), with the
  fixture carrying the same tasks under both keys (see "Two table keys over one SQL table").

## A row action's awaited result is the record, not the body's answer (P01)
- **Wanted**: `await task.move_task({...})` to give `move_task`'s `#{ events }` for the toast.
- **Happened**: `ActionResult.value` is the model; the body's return is only on
  `$run.<action>.start(args).done`.
- **Workaround**: the board runs the card's `$run.<action>.start(...)` (as To-do's duplicate does).

## Writes of one action get different `write_date`s (P01)
- **Wanted**: Odoo's resequence stamps every rewritten card with the transaction's time (task
  232's column: all `01:13:11`).
- **Happened**: the `task` hook's `now()` runs per write, so nine cards of one `move_task` get
  nine timestamps a few ms apart (they can straddle a second).
- **Workaround**: none; harmless for Odoo. Wanted: a run-level `now()` (the action's clock) in
  hooks.

## A closure can't carry `table()` into a lib helper (P02)
- **Wanted**: pass a closure that renders a deadline label through a query table
  (`|d| table("deadline_label", #{ ts, tz }).first().label`) to `wr::fields(...)` in
  `lib/task/write.rhai`, so the field appliers own the whole Deadline line.
- **Happened**: calling the closure inside the lib fails with "table() isn't available in lib/
  helpers; pass table("task") in as an argument" (checked with `run_data_script`). A handle
  can't carry a query table's args either.
- **Workaround**: `wr::deadline_input` returns the old and new values; the action renders the two
  labels and passes them in. Wanted: closures that keep their defining script's `table()`, or a
  handle form of `table(name, args)`.

## `deny: { actions: [delete] }` also refuses the action that should delete (P02)
- **Wanted**: no direct deletes of a task from any client, but `delete_task` (and only it)
  deleting tasks, dependencies and repeat settings.
- **Happened**: an inline `deny` refuses the delete inside the action too, so the tables could
  not keep `deny: delete`.
- **Workaround**: `delete` taken out of `deny`; each rule's `before_delete` throws, with an
  exception for `delete_task` (task, task_dependency, and task_recurrence now with a rule of its
  own). Access tests prove direct deletes are still refused. Wanted: `deny` that names the
  actions it doesn't apply to, or exceptions on `deny` as on rules.

## Every new action still needs its rule exceptions in each table it touches (P02)
- **Happened**: P02's six actions added 47 exception lines across 16 files (P01 review #11; the
  relation-based rule spike is still pending).
- **Workaround (P02 review #1 Step B)**: the raw-SQL roots share one list through
  `exceptions: !include ../lib/access/body_checked_actions.yaml` (307 → 226 lines; a new
  body-checked action is one line there). Tables whose rule only throws keep their own lists
  (the user kept those rules). Wanted still: exceptions that follow a relation, or rules that
  run in scenario tests without raw SQL (an OR of relation closures).
- **Step C spike (arch-07, 2026-12-02): the OR as one relation to a query table doesn't hold.**
  Reads matched exactly; writes did not. The three entries below say why. The shared list stays
  as it is (55 lines).

## A relation's `where` in a rule takes equality only; `in` is refused on `expr:` columns (arch-07)
- **Wanted**: Odoo's task rule without raw SQL: `t.ref("readers").where("user_id", "in",
  [session.uid, 0]).exists()` (0 = "the project is open to everyone"), and "no company or one of
  mine" with `company_ids` read at sign-in.
- **Happened**: `operator "in" isn't supported in a relation's where (expected eq/is/is_not)`.
  An `expr:` column `coalesce(company_id, 0)` with `where("company_key", "in", companies + [0])`
  gives `where(column, "in", values) isn't supported on an expression column`. `in` on the
  stored `company_id` can't match NULL, and AND is the only way to join two conditions, so "NULL
  or one of my companies" can't be said from the session.
- **Workaround tried**: spell "everyone" out as one row per internal user, and check companies
  live in the query table through `res_company_users_rel`. Reads then matched today's rule (same
  ids and md5 for Mitchell, Marc and Monica), but the companies came from Odoo's tables at every
  read. That is against the decision that rules read the session only. Kept: the raw-SQL rule.
- **Wanted**: `in` in a relation's `where` and on `expr:` columns. Or a NULL-matching list form,
  such as `where(col, "in_or_null", list)`.

## A write check over a relation can't see the row being inserted (arch-07)
- **Wanted**: `task` narrowed by `t.ref("readers")…exists()`, where `task_reader` is a
  `postgres:` query table over `project_task` and its link tables, and a new task in a project
  the person may use passes the check.
- **Happened**: every insert is refused, live and in scenario tests: `record does not belong to
  this set (table: "task", outside_set: "task")`. This happened for Marc in a portal project and
  for Mitchell in a team-only project he is a member of. The check reads the relation for a row
  that isn't in `project_task` yet. In scenario tests the query table is an empty table filled by
  fixtures, so a new id never has reader rows. For patches, the check over the written values
  failed live: `operator does not exist: text = boolean` from `is_template IS DISTINCT FROM true`
  over untyped parameters. The old raw-SQL rule casts each column for this reason. The access
  test reported "the write failed, not refused". A patch of a row outside the set was refused
  correctly.
- **Workaround**: none for creates. Each creating action (create_task, quick_add_task,
  duplicate_task, convert_to_task, the repeating next occurrence) would keep an exception. That
  is what Step C was meant to remove.
- **Wanted**: an insert checked after the atomic block, against the rows the block wrote. Or the
  relation part of a rule evaluated on the stored row after the write. Also: typed parameters (or
  casts) in the write check of a `where(col, "is_not", true)` on Postgres.

## A body under a relation rule can't refuse over rows the person can't see (arch-07)
- **Happened**: archive_task, unarchive_task, delete_task and duplicate_task refuse the whole
  operation when a sub-task carried along is one the person can't change (P02 security review,
  scenario `subtask-not-mine`). With the rule applied to the body, `table("task")` hides that
  sub-task. Marc's archive then succeeded on the parent alone, and the hidden sub-task stayed
  active.
- **Workaround**: none needed while those actions are excepted. Without the exception, the body
  would need an unnarrowed count, such as an `expr:` column with the number of sub-tasks shown
  under the task, to tell "none" from "hidden".

## An api-client `insert.body` with a `let` fails at first use, with the caller's line (P03)
- **Wanted**: `table/email_out.yaml`'s `api.insert.body` building the Mailtrap request with a
  couple of statements (`let headers = …; if … { headers[…] = … }; #{ … }`).
- **Happened**: the file loads `valid=true`; the first `table("email_out")` anywhere fails with
  `load_vista failed … api.insert.body does not compile (reason: "Unexpected 'let' (line 1,
  column 20)` and the snippet shown is the CALLER's script (`table("email_out").capabilities()`),
  not the body. Scenario tests stub `deliver_email`, so nothing caught it before the live run.
- **Workaround**: one expression (`#{ …, headers: if … { #{…} } else { #{…} } }`). Wanted: the
  body compiled and reported at load time, with its own text in the message, and statements
  allowed (other script surfaces take them).

## `app.*` variables are empty in scenario tests and absent from `run_data_script` (P03)
- **Wanted**: the email sender's account as one `application.yaml` variable
  (`mail_sender_uid`), read by the action body (`app.mail_sender_uid`, documented for script
  bodies).
- **Happened**: in `test_run` the value was empty (`parse_int("")` failed); `run_data_script`
  answers `unknown name app in scope`.
- **Workaround**: the setting is a `lib/mail/sender.rhai` constant. Wanted: `app.*` with the
  declared defaults in scenario tests and data scripts.

## The desktop's session has no uid unless someone is picked, and MCP can't pick (P03)
- **Happened**: with `session.desktop: '#{ uid: user_id, … }'` and nobody chosen in the title
  bar, the desktop's own session has `uid: ()`; `ui_interact` can't drive the `user:` picker
  (the title bar reports no items), so an agent can't press a button that checks `session.uid`.
- **Workaround**: Send pending emails lets `session.is_desktop()` with no uid act as the sender
  (the desktop has full access anyway). Wanted: `ui_interact` on the user picker, or a way to
  name the desktop's person in an agent session.

## A throttled send holds 16 s per email with no word about it (P03)
- **Happened**: the Mailtrap sandbox (free plan) answers 429 after the first email; the
  api-client retries on its own, so each later send took exactly 16 s and the button ran 81 s
  for 6 emails, with nothing in the log about the waits.
- **Wanted**: a log line per retried 429 (and its wait), so an admin sees why a run is slow.

## A row action runs only on its action's own table: a mixed list pays one get per card (P04)
- **Happened**: My Tasks and All Tasks list both kinds of card from one table key
  (`work_card`, its own rule: my to-dos OR the project tasks I may read), but the card's clicks
  are actions whose `table:` is `todo` (toggle_done, set_priority, …) or `board_task`
  (set_task_state, …). An entity lists only actions of its own table, so the web reads the
  card's row from the kind's own entity by id at the first click (`db.todos.ref(id).load()`):
  one `get` per card clicked. The other way, a thin copy of each action with `table:
  work_card`, copies bodies (against the reuse rule).
- **Wanted**: an entity row action that names another table's action and passes the row's key
  (`row_actions: [todo.toggle_done]`), or an action that accepts several tables.

## An `instant` entity read with a sort opens a second pipeline for the same rows (P04)
- **Happened**: `stages`, `activity_types` (`api: { load: instant }`) are sent whole at connect,
  and every screen also opens them `.sort("sequence", "asc")`: the server ran two queries and
  kept two pipelines per connection for the same 7 / 14 rows (seen in the WebSocket trace: 12
  `open_table` on My Tasks where 8 tables are used; the tags entry in api/nodo.yaml noted the
  same in chunk 06). `subtypes` (instant, 88 rows, 15 KB) went to every board though only the
  chatter reads it.
- **Workaround**: `load: instant` removed from the three; first card on My Tasks 197–230 ms →
  191–219 ms, 4 fewer queries per connection.
- **Wanted**: a sorted collection over an `instant` entity served from the instant rows (sorted
  on the client, or the instant load taking the entity's `default_sort`), or a warning in
  `api:<name>` when both pipelines are open.

## The OR of two relation closures: only task vs todo_detail is left (P04)
- **Happened**: `work_card` (My Tasks / All Tasks) first copied the raw SQL a third time. It now
  reaches `todo_detail`'s rule through a relation (`t.ref("detail").exists()`, plus
  `has_template_ancestor is_not true` and an `on_board` expr column for "a task, or a to-do I
  am assigned to"): same ids, count and md5, for Mitchell (176), Marc (146) and Monica (113);
  0.17 → 0.30 ms for Marc's whole list. What is left of the entry above is `task`'s own copy
  of the project-task half (a rule can't reach its own table through a relation).
- **Wanted**: `table.where(|t| t.ref("a").exists() || t.ref("b").exists())` in a rule.
- **P05 (2026-12-02)**: a project's chatter made it worse. The chatter tables (message,
  follower, attachment, activity) are now readable for "a to-do or task todo_detail lets me
  read, OR a project Odoo's project rule lets me read", which no relation rule can say. They
  went back to raw SQL: one script included by three tables (`script: !include
  ../lib/access/chatter_rule.rhai`) and a copy in `message` (its column is `model`, not
  `res_model`). So the task half of the rule is now written three times again, and these
  rules don't run in scenario tests. **Also wanted**: a parameter for an included rule script
  (the column name), or rule scripts that can `import` from `lib/`.

## A record read by id lags after its row leaves a filtered list of the same entity (P06)
- **Happened**: the project page opens a project with `db.project_records.ref(id)`; the
  overview's Archived chip lists `db.project_records.where({ active: false })`. After Unarchive
  (the row leaves that list) the page's record kept `active: false` for at least 6 s, although
  the database had the new value and NOTIFY fired. Archive (the row joins the list) showed at
  once.
- **Workaround**: `await ref.load()` after the action (web/nodo/src/pages/ProjectPage.tsx).
- **Wanted**: a ref read by id follows its row whatever happens to other windows of the entity.

## Reserved words in lib/ Rhai are reported at the wrong place (P06)
- **Happened**: `fn is_shared(v)` and a parameter named `new` in `lib/project/*.rhai` failed every
  action importing them with "'is_shared' is a reserved keyword", pointing at an unrelated line
  of the action's body (line 10 of create_project).
- **Wanted**: the lib file and line in the message.

## `sleep()` in a scenario step's `before:` hangs the desktop's test run (P07)
- **Happened**: `before: sleep(180000);` in tests/scenarios/project_columns.yaml (meant as "three
  minutes later") made the desktop's `test_run` stop producing events and hold the app at
  100-200% CPU for 30+ minutes (2026-12-02 ~16:57 onwards; still busy after the step was fixed).
  The scenario-tests reference says `sleep(…)` only advances the scenario clock.
- **Workaround**: a step-level `clock: +3m` instead; the same file then runs green in seconds
  with `vantage-server test --file …` (39 steps). Run new scenario files on their own through the
  CLI with a time limit first.
- **Wanted**: `sleep` advances the clock in O(1), or it is refused above a sane limit; a
  `test_run` that can be cancelled (and a per-step time limit) so one bad step can't hold the
  desktop.
- **Since (P07 implementer, 2026-12-02 ~18:05)**: the whole suite through the CLI (23 files, 618
  steps) green in a few minutes; the desktop's `test_run` was not used.

## A count column over another table goes stale unless the whole table is listened to (P07)
- **Happened**: `project_column` (project_task_type_rel) had `expr:` counts over `project_task`
  (the Delete… dialog's "Archive column and 2 tasks"). After Odoo unarchived a stage and then its
  tasks, the board kept "0 tasks" until a reload: the table listened only to project_task_type and
  the link table. Listening to `project_task` fixed it, but then every task write anywhere
  re-read every open board's and task page's column list.
- **Workaround**: the counts moved to their own small table (`project_column_counts`, listening
  to `project_task`), which only an open Delete… dialog reads; `project_column` listens to the
  stage and link tables only (P07 architecture review #2).
- **Wanted**: a narrower invalidation for `listen:` (e.g. only when the changed row's
  `stage_id` / `project_id` match a loaded row), or `expr:` columns declaring the tables they
  read so only those columns are refreshed.

## Script results aren't typed in the generated bindings (P07)
- **Happened**: `vantage-client generate` types a `kind: script` row action's method as
  `Promise<ActionResult<Row>>` (`project_columns.archive_stage()`), and in practice that method
  answers with the row, not the body's map, so archive_stage's `undo` token was lost (found end
  to end: Undo said "can't be brought back"). The run (`$run.<action>.start({}).done`) carries the
  body's answer, typed `unknown`. The web app casts it in about 30 places
  (`out.value as { id: … }`).
- **Workaround**: P07 reads answers through `web/nodo/src/lib/runResult.ts` (runtime-checked
  `resultText(value, "undo")`, no cast) and uses the run, not the row method, when it needs the
  answer. The older casts elsewhere are unchanged.
- **Wanted**: a `returns:` (or inferred) result type for script actions in the schema, so the
  bindings type `done`'s `value`; and a row method that answers with the body's value or says it
  answers with the row.
