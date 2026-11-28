#!/bin/sh
# Build data/sessions.db (web sign-in sessions) from tests/schema.sql.
# Re-runnable: CREATE TABLE IF NOT EXISTS keeps existing sessions.
# Odoo's own database is never touched here.
set -eu
cd "$(dirname "$0")"
mkdir -p data
sqlite3 data/sessions.db < tests/schema.sql
echo "data/sessions.db ready"
