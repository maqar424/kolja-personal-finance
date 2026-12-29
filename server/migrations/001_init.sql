-- Initial schema. Money is stored as integer cents, dates as 'YYYY-MM-DD',
-- timestamps as ISO 8601 strings in UTC.

-- A category (e.g. "Haushalt") with a fixed period. The budget is optional
-- and lives in category_budget, so it can change over time.
CREATE TABLE category (
  id            INTEGER PRIMARY KEY,
  name          TEXT    NOT NULL,
  period        TEXT    NOT NULL CHECK (period IN ('monthly', 'yearly')),
  color         TEXT,
  icon          TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT    NOT NULL
);

-- Names must be unique among active categories (also checked in code with a friendly message).
CREATE UNIQUE INDEX category_active_name ON category (lower(name)) WHERE archived_at IS NULL;

-- Budget of a category per period. An entry applies from valid_from until the
-- next entry; amount_cents NULL means "no budget" from that period on. Every
-- category gets an entry when it is created, so the first entry also marks the
-- first period the category exists in. Keeps past periods correct when the
-- budget changes.
CREATE TABLE category_budget (
  category_id   INTEGER NOT NULL REFERENCES category (id),
  valid_from    TEXT    NOT NULL, -- first day of the period from which the entry applies
  amount_cents  INTEGER CHECK (amount_cents IS NULL OR amount_cents > 0),
  PRIMARY KEY (category_id, valid_from)
);

-- Optional finer grouping inside a category (e.g. "Drogerie" in "Haushalt").
CREATE TABLE subcategory (
  id            INTEGER PRIMARY KEY,
  category_id   INTEGER NOT NULL REFERENCES category (id),
  name          TEXT    NOT NULL,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT    NOT NULL,
  UNIQUE (id, category_id) -- target of the composite foreign key in expense
);

CREATE UNIQUE INDEX subcategory_active_name
  ON subcategory (category_id, lower(name)) WHERE archived_at IS NULL;

CREATE TABLE expense (
  id              INTEGER PRIMARY KEY,
  category_id     INTEGER NOT NULL REFERENCES category (id),
  subcategory_id  INTEGER,
  amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
  date            TEXT    NOT NULL,
  necessity       INTEGER NOT NULL CHECK (necessity IN (1, 2, 3)),
  note            TEXT,
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  -- A subcategory must belong to the expense's category.
  FOREIGN KEY (subcategory_id, category_id) REFERENCES subcategory (id, category_id)
);

CREATE INDEX expense_category_date ON expense (category_id, date);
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
