-- Our own SQLite file for web sign-in sessions (never in Odoo's database).
-- id is the SHA-256 of the session token; user_id is the Odoo res_users.id.
CREATE TABLE IF NOT EXISTS session (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  uid        INTEGER,
  name       TEXT,
  lang       TEXT,
  expires_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+14 days'))
);
