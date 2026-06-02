PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS agents (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  team        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tickets (
  id                TEXT PRIMARY KEY,
  customer_name     TEXT NOT NULL,
  customer_email    TEXT NOT NULL,
  subject           TEXT NOT NULL,
  body              TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'open'
                      CHECK(status IN ('open','in-progress','resolved','escalated')),
  priority          TEXT CHECK(priority IN ('low','medium','high','critical')),
  category          TEXT,
  sentiment         TEXT CHECK(sentiment IN ('positive','neutral','negative','angry')),
  triage_summary    TEXT,
  assigned_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
  escalated_to      TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS replies (
  id           TEXT PRIMARY KEY,
  ticket_id    TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_type  TEXT NOT NULL CHECK(author_type IN ('agent','ai_draft')),
  body         TEXT NOT NULL,
  is_ai_draft  INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_logs (
  id                TEXT PRIMARY KEY,
  ticket_id         TEXT REFERENCES tickets(id) ON DELETE SET NULL,
  action            TEXT NOT NULL,
  model             TEXT NOT NULL,
  prompt_tokens     INTEGER,
  completion_tokens INTEGER,
  latency_ms        INTEGER,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
