-- Our own SQLite file for web sign-in sessions (never in Odoo's database).
-- id is the SHA-256 of the session token; user_id is the Odoo res_users.id.
CREATE TABLE IF NOT EXISTS session (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  uid        INTEGER,
  name       TEXT,
  lang       TEXT,
  -- Read once at sign-in (a group or company change applies at the next sign-in): the
  -- person's partner, companies (JSON list) and Project groups, for the access rules.
  partner_id         INTEGER,
  company_ids        TEXT,
  is_project_manager INTEGER,
  is_project_user    INTEGER,
  expires_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+14 days'))
);

-- The audit log of nodo-4's email actions (application.yaml log_events: send_email, send_again):
-- one row per run and one per delivery attempt (event email_sent / email_failed). Only
-- Vantage's logger writes it. "table" and "group" are SQL keywords, hence the quotes.
CREATE TABLE IF NOT EXISTS action_log (
  id              TEXT PRIMARY KEY,
  action          TEXT,
  event           TEXT,
  "table"         TEXT,
  record          TEXT,
  who             TEXT,
  at              TEXT,
  "group"         TEXT,
  args            TEXT,
  mail_message_id INTEGER,
  partner_id      INTEGER,
  summary         TEXT
);
