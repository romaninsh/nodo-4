#!/bin/sh
# Build data/sessions.db (web sign-in sessions) from tests/schema.sql.
# Re-runnable: CREATE TABLE IF NOT EXISTS keeps existing sessions.
# Odoo's own database is never touched here.
set -eu
cd "$(dirname "$0")"
mkdir -p data
sqlite3 data/sessions.db < tests/schema.sql
# Columns added after the first build: give an older file them too. Chunk 06 (Q-T7) added
# lang; batch D the sign-in facts the rules read. A session made before batch D has no
# partner_id, so application.yaml's `valid:` signs it out and its person signs in again.
for col in "lang TEXT" "partner_id INTEGER" "company_ids TEXT" "is_project_manager INTEGER" "is_project_user INTEGER"; do
  name=${col%% *}
  if ! sqlite3 data/sessions.db "SELECT $name FROM session LIMIT 0" >/dev/null 2>&1; then
    sqlite3 data/sessions.db "ALTER TABLE session ADD COLUMN $col"
  fi
done
# P03: the audit log names the event of each delivery attempt.
if ! sqlite3 data/sessions.db "SELECT event_id FROM action_log LIMIT 0" >/dev/null 2>&1; then
  sqlite3 data/sessions.db "ALTER TABLE action_log ADD COLUMN event_id INTEGER"
fi
# P03: outbox gained the states retry and held and the column sent_count. SQLite can't alter a
# CHECK, so an older file's table is rebuilt in one transaction, keeping every row.
if ! sqlite3 data/sessions.db "SELECT sql FROM sqlite_master WHERE name = 'outbox'" | grep -q "'held'"; then
  sqlite3 data/sessions.db <<'SQL'
BEGIN;
ALTER TABLE outbox RENAME TO outbox_old;
DROP INDEX IF EXISTS outbox_state;
.read tests/schema.sql
INSERT INTO outbox (id, kind, model, res_id, template_id, message_id, partner_ids, payload, action,
  dedupe_key, state, attempts, error, created_at, created_uid, processed_at)
SELECT id, kind, model, res_id, template_id, message_id, partner_ids, payload, action,
  dedupe_key, state, attempts, error, created_at, created_uid, processed_at FROM outbox_old;
DROP TABLE outbox_old;
COMMIT;
SQL
fi
# P03 architecture review #4: an event the admin put back is marked.
if ! sqlite3 data/sessions.db "SELECT requeued FROM outbox LIMIT 0" >/dev/null 2>&1; then
  sqlite3 data/sessions.db "ALTER TABLE outbox ADD COLUMN requeued INTEGER NOT NULL DEFAULT 0"
fi
# P07 architecture review #3: activity_undo (P05) and stage_undo (P07) became one `undo` table
# (created above from tests/schema.sql). An older file's pending activity Undos move over; the
# rows live two minutes, so nothing else is worth keeping.
if sqlite3 data/sessions.db "SELECT 1 FROM activity_undo LIMIT 0" >/dev/null 2>&1; then
  sqlite3 data/sessions.db <<'SQL'
BEGIN;
INSERT OR IGNORE INTO undo (token, kind, scope_model, scope_id, ref_id, payload, issued_by, issued_at, restored_at)
SELECT token, 'activity', model, res_id, activity_id, payload, cancelled_by, cancelled_at, restored_at FROM activity_undo;
DROP TABLE activity_undo;
COMMIT;
SQL
fi
sqlite3 data/sessions.db "DROP TABLE IF EXISTS stage_undo"
echo "data/sessions.db ready"
