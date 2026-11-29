#!/bin/sh
# Build data/sessions.db (web sign-in sessions) from tests/schema.sql.
# Re-runnable: CREATE TABLE IF NOT EXISTS keeps existing sessions.
# Odoo's own database is never touched here.
set -eu
cd "$(dirname "$0")"
mkdir -p data
sqlite3 data/sessions.db < tests/schema.sql
# Chunk 06 (Q-T7) added session.lang: give a file built before then the column too.
if ! sqlite3 data/sessions.db "SELECT lang FROM session LIMIT 0" >/dev/null 2>&1; then
  sqlite3 data/sessions.db "ALTER TABLE session ADD COLUMN lang TEXT"
fi
echo "data/sessions.db ready"
