-- Companion v2 upgrade: optional birth time/city/voice on users, structured role on people, and persistent discovery journal.
-- Note: sub_status already exists on users; worker now also honors sub_status = 'lifetime' for free founder/VIP lifetime access.

ALTER TABLE users ADD COLUMN birth_time TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN birth_city TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN voice_pref TEXT NOT NULL DEFAULT 'grounded';

ALTER TABLE people ADD COLUMN role TEXT NOT NULL DEFAULT 'partner';

CREATE TABLE IF NOT EXISTS journal_entries (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_date   TEXT NOT NULL,
  card_code    TEXT NOT NULL DEFAULT '',
  period_label TEXT NOT NULL DEFAULT '',
  prompt       TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS journal_user_date ON journal_entries(user_id, entry_date DESC, created_at DESC);
