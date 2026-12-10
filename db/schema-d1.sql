-- Wiki content on Cloudflare D1 (SQLite), loaded by scripts/seed-d1.ts. Same model as db/schema.sql (Postgres), see
-- docs/DATA.md, shaped for D1's billing: rows are keyed by natural keys in WITHOUT ROWID tables, so a write is one
-- row (no secondary indexes), and every lookup the app makes is a primary-key prefix. JSON columns are TEXT.
-- `hash` lets the seed skip rows that did not change.

CREATE TABLE IF NOT EXISTS wikis (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  langs TEXT NOT NULL,
  home  TEXT NOT NULL,
  hash  TEXT NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS entity_types (
  wiki   TEXT NOT NULL,
  type   TEXT NOT NULL,
  path   TEXT NOT NULL,
  schema TEXT NOT NULL,
  hash   TEXT NOT NULL,
  PRIMARY KEY (wiki, type)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS entities (
  wiki  TEXT NOT NULL,
  type  TEXT NOT NULL,
  slug  TEXT NOT NULL,
  image TEXT,
  sort  INTEGER NOT NULL,
  attrs TEXT NOT NULL,
  hash  TEXT NOT NULL,
  PRIMARY KEY (wiki, type, slug)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS entity_texts (
  wiki        TEXT NOT NULL,
  type        TEXT NOT NULL,
  slug        TEXT NOT NULL,
  lang        TEXT NOT NULL,
  name        TEXT NOT NULL,
  title       TEXT NOT NULL,
  description TEXT,
  summary     TEXT,
  fields      TEXT NOT NULL,
  body        TEXT NOT NULL,
  hash        TEXT NOT NULL,
  PRIMARY KEY (wiki, type, slug, lang)
) WITHOUT ROWID;

-- Keyed by the target first: the app only looks refs up backwards ("what points at this entity").
CREATE TABLE IF NOT EXISTS entity_refs (
  wiki        TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_slug TEXT NOT NULL,
  field       TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_slug TEXT NOT NULL,
  pos         INTEGER NOT NULL,
  PRIMARY KEY (wiki, target_type, target_slug, field, source_type, source_slug, pos)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS type_texts (
  wiki        TEXT NOT NULL,
  type        TEXT NOT NULL,
  lang        TEXT NOT NULL,
  name        TEXT NOT NULL,
  title       TEXT NOT NULL,
  description TEXT,
  h1          TEXT,
  intro       TEXT NOT NULL,
  hash        TEXT NOT NULL,
  PRIMARY KEY (wiki, type, lang)
) WITHOUT ROWID;

-- All labels of a wiki and language in one JSON object (the app always loads them together).
CREATE TABLE IF NOT EXISTS term_sets (
  wiki  TEXT NOT NULL,
  lang  TEXT NOT NULL,
  terms TEXT NOT NULL,
  hash  TEXT NOT NULL,
  PRIMARY KEY (wiki, lang)
) WITHOUT ROWID;
