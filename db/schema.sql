-- Wiki content, loaded from data/ by scripts/seed.ts, which runs this file first on every seed (so every statement is
-- idempotent). See docs/DATA.md. Every read in src/lib/store/pg.ts is a key lookup or a key-prefix range: a primary
-- key, the unique (wiki, type, slug) of entities, or entity_refs_target_src. Lists, related cards, languages, counts,
-- the search index and the sitemap URLs are precomputed by the seed (scripts/wiki-derive.ts), so a page of a list
-- reads one row; whole lists (getListAll) and backlinks still grow with the data (src/lib/store/pg.ts).

create table if not exists wikis (
  id    text primary key,
  name  text not null,
  langs text[] not null,
  home  jsonb not null default '{}'
);
-- Changes on every seed; the search index and list JSON URLs carry it (?v=), so browsers never keep an older seed's.
alter table wikis add column if not exists version text not null default '';

-- One row per entity type; the built-in type 'page' (path '') holds standalone pages.
create table if not exists entity_types (
  wiki   text not null references wikis on delete cascade,
  type   text not null,
  path   text not null,
  schema jsonb not null,
  primary key (wiki, type)
);
-- Category types share their listed type's path (docs/DATA.md "Category types").
alter table entity_types drop constraint if exists entity_types_wiki_path_key;

create table if not exists entities (
  id    bigserial primary key,
  wiki  text not null,
  type  text not null,
  slug  text not null,
  image text,
  sort  integer not null default 0,
  attrs jsonb not null default '{}',
  unique (wiki, type, slug),
  foreign key (wiki, type) references entity_types on delete cascade
);
create index if not exists entities_attrs on entities using gin (attrs jsonb_path_ops);
-- Derived by the seed (scripts/wiki-derive.ts): the languages with text and up to 12 related slugs of the same type.
alter table entities add column if not exists langs jsonb not null default '[]';
alter table entities add column if not exists related jsonb not null default '[]';
-- A category's member count now lives in url_index only.
alter table entities drop column if exists members;

-- Every ref/refs value (also inside list rows), for reverse lookups such as "animals hunted with this weapon".
create table if not exists entity_refs (
  entity_id bigint not null references entities on delete cascade,
  field     text not null,
  pos       integer not null,
  target_id bigint not null references entities on delete cascade,
  primary key (entity_id, field, pos)
);
-- Backlinks read one target's refs: (target, field, source) covers that query without touching the table.
drop index if exists entity_refs_target;
create index if not exists entity_refs_target_src on entity_refs (target_id, field, entity_id);

create table if not exists entity_texts (
  entity_id   bigint not null references entities on delete cascade,
  lang        text not null,
  name        text not null,
  title       text not null,
  description text,
  summary     text,
  fields      jsonb not null default '{}',
  body        jsonb not null default '[]',
  primary key (entity_id, lang)
);

create table if not exists type_texts (
  wiki        text not null,
  type        text not null,
  lang        text not null,
  name        text not null,
  title       text not null,
  description text,
  h1          text,
  intro       jsonb not null default '[]',
  primary key (wiki, type, lang),
  foreign key (wiki, type) references entity_types on delete cascade
);

-- All labels of a wiki and language in one jsonb object { key: text } (the app always loads them together, so a page
-- reads two rows, the language's and English, instead of every key). It replaced a row-per-key `terms` table.
drop table if exists terms;
create table if not exists term_sets (
  wiki  text not null references wikis on delete cascade,
  lang  text not null,
  terms jsonb not null,
  primary key (wiki, lang)
);

-- Every hub ('<type>/') and category ('<catType>/<slug>') list in display order per language, in pages of 48
-- (src/lib/store/types.ts has the order rules). `type` is the listed entities' type, `slugs` their slugs on this page,
-- `cont` the group carried over from the previous page, `facets` the filter values of the whole list.
create table if not exists list_pages (
  wiki   text not null references wikis on delete cascade,
  list   text not null,
  lang   text not null,
  page   integer not null,
  pages  integer not null,
  total  integer not null,
  cont   text,
  facets jsonb not null default '{}',
  type   text not null,
  slugs  jsonb not null default '[]',
  primary key (wiki, list, lang, page)
);

-- The sidebar search index of a wiki and language: [type, slug ('' = hub), name, English name or null][].
create table if not exists search_index (
  wiki  text not null references wikis on delete cascade,
  lang  text not null,
  items jsonb not null,
  primary key (wiki, lang)
);

-- Every URL of a wiki for its sitemaps in one row: { entities: [{ type, slug, langs, members? }], hubs: [{ type, langs }] }
-- (src/lib/store/types.ts Urls), only those with text in some language. `members` is a category's member count.
create table if not exists url_index (
  wiki text primary key references wikis on delete cascade,
  urls jsonb not null
);
