-- Wiki content, loaded from wiki/data by scripts/seed.ts. See docs/DATA.md.

create table if not exists wikis (
  id    text primary key,
  name  text not null,
  langs text[] not null,
  home  jsonb not null default '{}'
);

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

-- Every ref/refs value (also inside list rows), for reverse lookups such as "animals hunted with this weapon".
create table if not exists entity_refs (
  entity_id bigint not null references entities on delete cascade,
  field     text not null,
  pos       integer not null,
  target_id bigint not null references entities on delete cascade,
  primary key (entity_id, field, pos)
);
create index if not exists entity_refs_target on entity_refs (target_id, field);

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

create table if not exists terms (
  wiki text not null references wikis on delete cascade,
  lang text not null,
  key  text not null,
  text text not null,
  primary key (wiki, lang, key)
);
