-- Initial schema. Money is stored as integer cents, dates as 'YYYY-MM-DD',
-- timestamps as ISO 8601 strings in UTC.

CREATE TABLE budget (
  id            INTEGER PRIMARY KEY,
  name          TEXT    NOT NULL,
  period        TEXT    NOT NULL CHECK (period IN ('monthly', 'yearly')),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0), -- amount of the current period
  color         TEXT,
  icon          TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT    NOT NULL
);

-- Names must be unique among active budgets (also checked in code with a friendly message).
CREATE UNIQUE INDEX budget_active_name ON budget (lower(name)) WHERE archived_at IS NULL;

-- Keeps past periods correct when an amount changes.
CREATE TABLE budget_amount_history (
  budget_id     INTEGER NOT NULL REFERENCES budget (id),
  valid_from    TEXT    NOT NULL, -- first day of the period from which the amount applies
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  PRIMARY KEY (budget_id, valid_from)
);

CREATE TABLE expense (
  id            INTEGER PRIMARY KEY,
  budget_id     INTEGER NOT NULL REFERENCES budget (id),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  date          TEXT    NOT NULL,
  necessity     INTEGER NOT NULL CHECK (necessity IN (1, 2, 3)),
  note          TEXT,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE INDEX expense_budget_date ON expense (budget_id, date);
CREATE INDEX expense_date ON expense (date);

CREATE TABLE dev_note (
  id            INTEGER PRIMARY KEY,
  text          TEXT    NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  created_at    TEXT    NOT NULL,
  done_at       TEXT
);

CREATE TABLE settings (
  key           TEXT PRIMARY KEY,
  value         TEXT NOT NULL
);
