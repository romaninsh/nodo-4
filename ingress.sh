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
echo "data/sessions.db ready"
