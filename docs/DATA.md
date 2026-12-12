# Wiki data: structured JSON → Postgres → Next.js

The wikis (`gta6`, `petit-planet`, `ananta`, `nexus-anima`) are stored as **structured data**, not page HTML.
`data/<wiki>/` is the source of truth and is committed. `npm run db:seed` loads it into Postgres (`db/schema.sql`,
see [Postgres](#postgres-dbschemasql)), and the site renders every wiki page from the
database only.

The data was extracted once from the earlier HTML mirror of each wiki; it is now edited directly.

## Concepts

- **Entity**: one thing with its own page: an animal, weapon, vehicle, mission, character, fish, furniture item,
  recipe, guide… Every entity has a `type` and a `slug`. URL: `/<lang>/<wiki>/<type.path>/<slug>/` (no
  `/<lang>` for English). URLs must stay identical to the current site (SEO).
- **Type**: a kind of entity, with its list (hub) page at `/<wiki>/<type.path>/`, its field schema, and how its cards
  and filters look. `type.path` may contain `/` (`vehicles/compare`, `furniture/sets`).
- **Pagination**: hubs and category pages (see *Category types*) show 48 cards per page (`HUB_PAGE_SIZE` in
  `src/lib/paths.ts`). Page 1 keeps the plain URL, page n ≥ 2 is `<base>page/<n>/` (`/vi/gta6/animals/page/2/`,
  `/gta6/vehicles/standout/page/3/`); `…/page/1/` redirects to the base, and a page past the last one is a 404. The
  order is computed per language (see `sort` and `group` below), so page 2 in `vi` may hold different entities than
  page 2 in `en`. Every URL must belong to exactly one hub, entity or page, so **`page` and purely numeric slugs
  (`2026`) are reserved** in every type except `page`, and no `type.path` may have a `page` segment.
- **Page**: a standalone page that is not an entity of a listed type (`home` → `/<wiki>/`, `radio`, `shops`,
  `trophies`, `activities`, `luca-arbor`, `materials`, `codes`, `greenmarket`, …). Pages are entities of the
  built-in type `page`, whose path is `""`, so slug `radio` → `/<wiki>/radio/` and slug `home` → `/<wiki>/`.
- **Term**: a translatable label key. Enum values (`class: "reptile"`), field labels and type names are keys;
  their text per language lives in `terms/<lang>.json`. This way one translated label serves every page.
- **Generated, not stored**: anything derivable from other data is NOT stored as text. That includes "More X"
  / related grids, "All 61 ›" counts, breadcrumbs, the hub list itself, map-spot lists that duplicate attrs,
  vehicle comparisons (store only the two refs), and set contents (store refs). Templates query them.

## Files (`data/<wiki>/`)

```
wiki.json                     # wiki meta + type schemas (language-neutral)
entities/<type>.json          # entities of one type (language-neutral facts)
texts/<lang>/<type>.json      # per-language text of those entities
texts/<lang>/_types.json      # per-language hub text of each type
terms/<lang>.json             # per-language labels for term keys
```

Type file names replace `/` with `~` (`entities/vehicles~compare.json`). `<lang>` is one of the wiki's `langs`.
English (`en`) is complete. Other languages may miss entries, and the app falls back to `en` with `noindex`.
Every entity, text and terms file is exactly `JSON.stringify(v, null, 2) + '\n'`: 2-space indent, UTF-8 without
`\u` escapes (`ensure_ascii=False`), a final newline, and keys in a stable order. Entity files are sorted by
`(sort ?? 0, slug)`. The validator rejects any other formatting.

### wiki.json

```jsonc
{
  "id": "gta6",
  "name": "GTA 6 Wiki",
  "langs": ["en", "de", …, "vi", "th"],
  "home": { "featured": ["missions", "animals", "weapons", "vehicles"], "cards": "photo" },   // hub sections shown on home, in order; "cards": "photo" crops card pictures to 16:9 (screenshots) instead of fitting them (cut-out art, the default)
  "types": {
    "animals": {
      "path": "animals",
      "card": ["class", "habitats", "weapon"],          // fields shown on a card, in order
      "filters": ["class", "habitats", "rarity"],      // term/terms fields offered as list filters
      "sort": "name",                                  // hub order: "name" (default) | "sort" | "<number/money field>"
      "group": "class",                                // optional: hub grouped by this field's (first) value
      "fields": [
        { "key": "rarity",   "kind": "term" },
        { "key": "class",    "kind": "term" },
        { "key": "habitats", "kind": "terms" },
        { "key": "weapon",   "kind": "ref",  "to": "weapons" },
        { "key": "price_good",     "kind": "money", "unit": "$" },
        { "key": "price_pristine", "kind": "money", "unit": "$" },
        { "key": "challenges", "kind": "refs", "to": "challenges" },
        { "key": "spots", "kind": "list", "of": [ { "key": "place", "kind": "term" }, { "key": "count", "kind": "number" } ] }
      ]
    }
  }
}
```

**Hub order** (`sort`, `group`), computed per list and language by the seed:

- `"name"` (the default): the name in that language with that language's collation (`Intl.Collator`), falling back to
  the English name, then the slug; ties by slug.
- `"sort"`: by the entity's `sort`, then slug. **Every entity of the type must then have an integer `sort`**; the
  validator fails otherwise and warns about duplicate values (their order falls back to the slug).
- `"<field>"`: a declared `number` or `money` field, descending (a missing value counts as 0), then `sort`, slug.
- With `group`, groups follow the first appearance of their value in that order, the order inside a group is kept, and
  entities without a value come last. A category page uses the listed type's `sort` and `group`.

Field `kind`s:

| kind | value in `attrs` | notes |
|---|---|---|
| `text` | none: localized text in `texts/<lang>` `fields.<key>` | short free text (a quote, a scientific name, an unlock condition) |
| `number` | number | optional `unit` (`"%"`, `"km/h"`, `"s"`), optional `scale` (`10` for bars) |
| `money` | number | `unit` is the currency (`"$"`, `"Dough"`, `"Star Coins"`) |
| `bool` | boolean | |
| `term` | term value string | label key is `v.<key>.<value>` |
| `terms` | array of term values | |
| `ref` | `"<type>/<slug>"` | becomes a link + card; `to` names the target type |
| `refs` | array of `"<type>/<slug>"` | |
| `list` | array of objects | `of` gives the sub-fields; for repeated structured rows (spots, ingredients with amounts, stat rows, times) |
| `image` | path string | extra image besides the main one |

Optional field flags:

- `"format": "date"` on a `number` holding `YYYYMMDD`. The app formats it per language.
- `"format": "year"` on a `number` holding a year: shown without digit grouping ("2018", not "2,018").
- `"notes": "<text field>"` on a `terms` field: that text field's `;`-separated parts annotate the values in order
  (e.g. a character's status per ending). When the counts don't match in a language, the text shows on its own.
- `"hidden": true` for a value kept for sorting, grouping or widgets but not shown in the facts box (e.g.
  `birthday_month`, `hub_group`, `widget_at`).

A text field with key `h1` is the page heading when it differs from `name`, and it is never shown as a fact.

**Category types.** Add `"icons": true` when a category's pictures are white pictograms, so its tiles get a dark
background. A type with `"lists": { "type": "furniture", "field": "category" }` is a category whose pages
list the entities of `type` whose `field` refs them. Its `path` may equal the listed type's path (`furniture`).
URLs then resolve by slug, and the hub URL belongs to the type without `lists`.

Field names are snake_case English. Term values are kebab-case English (`"wetland"`, `"sniper-rifle"`,
`"large-freshwater-zone"`). Reuse the same field key and term values across types whenever the meaning is the same
(`season`, `weather`, `region`, `price`, `rarity`), because a value's label is shared.

### entities/<type>.json

```json
[
  {
    "slug": "albino-american-alligator",
    "image": "/media/gta6/animals/albino-american-alligator.webp",
    "sort": 0,
    "attrs": {
      "rarity": "rare", "class": "reptile", "habitats": ["wetland"], "weapon": "weapons/shrewsbury-sm-69",
      "price_good": 2100, "price_pristine": 3650,
      "spots": [ { "place": "lake-leonida", "count": 6 }, { "place": "north-leonard-county", "count": 5 } ]
    }
  }
]
```

- `image` uses the existing media paths (served from `https://media.lamian.dev`), or `null`.
- `attrs` holds only facts that are the same in every language. Every key must be declared in the type's `fields`.
- A ref whose target is not an entity in the data is dropped, and the drop is logged by the extractor.

### texts/<lang>/<type>.json

```json
{
  "albino-american-alligator": {
    "name": "Albino American Alligator",
    "title": "GTA 6 Albino American Alligator Location and Best Weapon",
    "description": "…meta description…",
    "summary": "An uncommon, albino variant of the American alligator…",
    "fields": { "quote": "…" },
    "body": [ /* Block[] */ ]
  }
}
```

- `name` is the h1 and card name. `title` and `description` are the SEO title and meta description, kept exactly as
  extracted.
- `summary` is the lead paragraph shown under the h1 and in the attrs box, as plain text.
- `fields` holds values of `text`-kind fields.
- `body` is the editorial article, as blocks. Leave out anything that is generated (see above).

### texts/<lang>/_types.json

```json
{ "animals": { "name": "Animals", "title": "…", "description": "…", "h1": "GTA 6 Hunting Animals", "intro": [ /* Block[] */ ] } }
```

### terms/<lang>.json

```json
{ "t.animals": "Animals", "f.animals.class": "Class", "f.price_good": "Good carcass",
  "v.class.reptile": "Reptile", "v.habitats.wetland": "Wetland", "v.spots.place.lake-leonida": "Lake Leonida" }
```

| key | meaning |
|---|---|
| `t.<type>` | type name: a short plural section noun (`Animals`, `Vehicles`), with no game name and no "List" (or its translation); the hub's `title`/`h1` carry the SEO wording |
| `f.<type>.<field>` | field label; `f.<field>` is used when the label is shared |
| `f.<type>.<list>.<sub>` | label of a list sub-field (`f.animals.spots.place`); `f.<list>.<sub>` when shared |
| `v.<field>.<value>` | term value label (`v.<listfield>.<subfield>.<value>` for list sub-fields) |
| `u.<unit>` | unit label, for every `unit` except `$` and `%`: the unit lowercased, runs of other than `[a-z0-9]` → `-` (`kg` → `u.kg`, `Star Coins` → `u.star-coins`) |

The app's lookup order is `f.<type>.<field>` → `f.<field>` → the key itself (`fieldLabel` in `src/lib/labels.ts`,
with `"list.sub"` as the field for sub-fields).

English needs every `t.*`, `f.*` (top-level fields and list sub-fields that are not `hidden`), `u.*` and used `v.*`
label. Every other language needs `t.*` and the used `v.*` labels; a missing `f.*` or `u.*` label there is a warning
(the English one shows).

### Blocks (`body`, `intro`)

```ts
type Inline = string
  | { "ref": "<type>/<slug>", "c": Inline[] }      // link to an entity (an internal wiki link)
  | { "href": "https://…", "c": Inline[] }         // external link
  | { "b": Inline[] } | { "i": Inline[] }          // bold / italic
type Block =
  | { "t": "h2" | "h3" | "h4", "c": Inline[], "id"?: string }   // anchor: id, else the text lowercased with accents kept; repeats get -2, -3…
  | { "t": "p", "c": Inline[] }
  | { "t": "ul" | "ol", "items": Inline[][] }
  | { "t": "table", "head": Inline[][], "rows": Inline[][][] }
  | { "t": "img", "src": string, "alt": string, "caption"?: Inline[] }
  | { "t": "quote", "c": Inline[] }
  | { "t": "note", "c": Inline[], "tone"?: "tip" | "warn" }
  | { "t": "cards", "refs": string[], "title"?: Inline[] }   // a hand-picked entity grid inside an article; past 12 cards the rest fold under "All (n)"
  | { "t": "steps", "items": Inline[][] }                     // numbered walkthrough steps
  | { "t": "video", "youtube": string, "title"?: string }
```

Internal links to `/<wiki>/<type.path>/<slug>/` (in any locale) become `ref`. A link to a hub becomes
`{"ref": "<type>/", …}`, and a link to a page becomes `{"ref": "page/<slug>", …}`. Text keeps its punctuation and
spacing. Whitespace is collapsed, and no HTML ever appears in strings.

## Validation (`scripts/validate-data.ts`)

```
npm run validate                                   # every data/*/wiki.json
node scripts/validate-data.ts gta6 --lang vi      # one wiki, one language (English is still read as the reference)
node scripts/validate-data.ts [wiki ...] [--lang L] [--verbose] [--strict]
```

It exits with 1 when any wiki has an error; `--strict` also fails on warnings. Each check prints at most 50 lines
(`--verbose`: all), warnings print counts per language (`--verbose`: every line), and each wiki ends with a summary.
Run it before seeding.

- **Errors**: invalid or non-canonical JSON, entity order; unknown types and keys; duplicate, malformed or reserved
  slugs, a `page` path segment; two owners of one URL (hub, entity or page); a missing or non-integer `sort` in a
  `sort: "sort"` type, a `sort` that is not `name`/`sort`/a number field; schema references (`card`, `filters`,
  `group`, `home.featured`, `lists`, `to`, `notes`); values of the wrong kind, refs that do not resolve or point at a
  hub (`type/`) from attrs, impossible `format: "date"` days; blocks (unknown blocks or keys, duplicate ids in one
  body, empty `h2`–`h4`, a section number glued to `h2` text such as `1How to…`, a paragraph that repeats the `h3`
  above it with a category glued on, images outside `/media/<wiki>/` or missing from `public/media/<wiki>`, bad
  YouTube ids, HTML, relative hrefs); missing English texts; missing labels (above); the same `title` on two URLs in
  one language.
- **Warnings**: polymorphic refs (no `to`); non-English gaps (missing texts, fewer `fields`, title equal to English,
  `f.*`/`u.*` labels); orphan term keys and keys missing from `en`; declared fields no entity uses; empty categories;
  duplicate `sort` values; SEO text (duplicate descriptions, a description ending in `…`/`...` or outside 70–160
  characters, 25–120 for ja/ko/zh/zh-hant/th; a repeated word; stray whitespace in name, title or description);
  `t.<type>` with the game name or "List"; ragged table rows.

## Postgres (`db/schema.sql`)

Postgres is the only store of the wikis. `npm run db:seed` (scripts/seed.ts) runs `db/schema.sql`, then loads every wiki
(or the ones named) from `data/` in one transaction per wiki, and `npm run db:dev` starts a local server that matches the
default `DATABASE_URL`. The app reads it through `src/lib/store/pg.ts`.

| table | content |
|---|---|
| `wikis(id, name, langs, home, version)` | from wiki.json; `version` changes on every seed and versions the search index and list JSON URLs (`?v=`), so browsers can cache them for a week |
| `entity_types(wiki, type, path, schema jsonb)` | the type's schema object, plus the seeded `count` (entities of the type) and `langs` (languages with hub text) |
| `entities(id, wiki, type, slug, image, sort, attrs jsonb, langs jsonb, related jsonb)` | unique `(wiki, type, slug)`. `langs`: the languages that have text for the entity (hreflang); `related`: up to 12 related slugs of the same type ("More X"; same group or first filter value first) |
| `entity_refs(entity_id, field, pos, target_id)` | every `ref`/`refs` (also in list sub-fields) resolved to ids, for reverse lookups ("animals hunted with this weapon"); index `(target_id, field, entity_id)` |
| `entity_texts(entity_id, lang, name, title, description, summary, fields jsonb, body jsonb)` | PK `(entity_id, lang)` |
| `type_texts(wiki, type, lang, name, title, description, h1, intro jsonb)` | PK `(wiki, type, lang)` |
| `term_sets(wiki, lang, terms jsonb)` | every label of a wiki and language in one object |
| `list_pages(wiki, list, lang, page, pages, total, cont, facets, type, slugs)` | every list cut into pages of 48, per language, PK `(wiki, list, lang, page)`. `list` is `<type>/` for a hub (every type but `page`) or `<catType>/<slug>` for a category page. `slugs` is the page's array of slugs of `type` in display order, `pages`/`total` the list's page and entity counts, `cont` the group carried over from the previous page (or null), `facets` the filter values of the whole list. A hub page reads one row, then the cards of at most 48 slugs |
| `search_index(wiki, lang, items)` | the sidebar search index of a wiki and language in one row: an array of `[type, slug ('' = hub), name, English name or null]` |
| `url_index(wiki, urls)` | the sitemap URLs of a wiki in one row: the entities and hubs with text, their languages and each category's member count (its `/page/<n>/` URLs) |

The seed is idempotent: entity ids stay stable, it upserts everything from the JSON and deletes rows whose entity/type is
gone, and it ends with `ANALYZE`. Everything a page would otherwise aggregate (lists, related cards, languages, counts,
the search index, sitemap URLs) is precomputed by `scripts/wiki-derive.ts`, so every read is a key lookup or a
key-prefix range and a page of a list reads one row. Two reads still grow with the data: a whole list (`getListAll`:
the category links above a hub and the `/wiki-list/` JSON behind search and filters), and backlinks, which rank every
source of one target before keeping the first 12 of each group. Only the tiny per-wiki tables (`wikis`, `entity_types`, `term_sets`, `search_index`,
`url_index`) may be read by a sequential scan, which the planner prefers at that size.
