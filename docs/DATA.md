# Wiki data: structured JSON → Postgres → Next.js

The wikis (`gta6`, `petit-planet`) are stored as **structured data**, not page HTML.
`data/<wiki>/` is the source of truth and is committed. `npm run db:seed:d1` loads it into Cloudflare D1
(`db/schema-d1.sql`; `npm run db:seed` for Postgres, `db/schema.sql`), and the site renders every wiki page from the
database only.

The data was extracted once from the earlier HTML mirror of each wiki; it is now edited directly.

## Concepts

- **Entity**: one thing with its own page: an animal, weapon, vehicle, mission, character, fish, furniture item,
  recipe, guide… Every entity has a `type` and a `slug`. URL: `/<lang>/<wiki>/<type.path>/<slug>/` (no
  `/<lang>` for English). URLs must stay identical to the current site (SEO).
- **Type**: a kind of entity, with its list (hub) page at `/<wiki>/<type.path>/`, its field schema, and how its cards
  and filters look. `type.path` may contain `/` (`vehicles/compare`, `furniture/sets`).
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
Write all JSON with 2-space indent, UTF-8 (`ensure_ascii=False`), and keys in a stable order (entities sorted by
`sort` then `slug`).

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
      "sort": "name",                                  // default hub order: "name" | "sort" | "<numeric field>"
      "group": "class",                                // optional: hub grouped by this term field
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
| `t.<type>` | type name (plural) |
| `f.<type>.<field>` | field label; `f.<field>` is used when the label is shared |
| `v.<field>.<value>` | term value label (`v.<listfield>.<subfield>.<value>` for list sub-fields) |

The app's lookup order is `f.<type>.<field>` → `f.<field>` → the key itself.

### Blocks (`body`, `intro`)

```ts
type Inline = string
  | { "ref": "<type>/<slug>", "c": Inline[] }      // link to an entity (an internal wiki link)
  | { "href": "https://…", "c": Inline[] }         // external link
  | { "b": Inline[] } | { "i": Inline[] }          // bold / italic
type Block =
  | { "t": "h2" | "h3" | "h4", "c": Inline[], "id"?: string }
  | { "t": "p", "c": Inline[] }
  | { "t": "ul" | "ol", "items": Inline[][] }
  | { "t": "table", "head": Inline[][], "rows": Inline[][][] }
  | { "t": "img", "src": string, "alt": string, "caption"?: Inline[] }
  | { "t": "quote", "c": Inline[] }
  | { "t": "note", "c": Inline[], "tone"?: "tip" | "warn" }
  | { "t": "cards", "refs": string[], "title"?: Inline[] }   // a hand-picked entity grid inside an article
  | { "t": "steps", "items": Inline[][] }                     // numbered walkthrough steps
  | { "t": "video", "youtube": string, "title"?: string }
```

Internal links to `/<wiki>/<type.path>/<slug>/` (in any locale) become `ref`. A link to a hub becomes
`{"ref": "<type>/", …}`, and a link to a page becomes `{"ref": "page/<slug>", …}`. Text keeps its punctuation and
spacing. Whitespace is collapsed, and no HTML ever appears in strings.

## Postgres (`db/schema.sql`)

The D1 schema (`db/schema-d1.sql`) has the same tables with natural keys instead of ids (WITHOUT ROWID, one write
per row), terms grouped into one JSON row per wiki and language (`term_sets`), and a `hash` column per row so the
seed writes only what changed.

| table | content |
|---|---|
| `wikis(id, name, langs, home)` | from wiki.json |
| `entity_types(wiki, type, path, schema jsonb)` | the type's schema object |
| `entities(id, wiki, type, slug, image, sort, attrs jsonb)` | unique `(wiki, type, slug)` |
| `entity_refs(entity_id, field, pos, target_id)` | every `ref`/`refs` (also in list sub-fields) resolved to ids, for reverse lookups ("animals hunted with this weapon") |
| `entity_texts(entity_id, lang, name, title, description, summary, fields jsonb, body jsonb)` | PK `(entity_id, lang)` |
| `type_texts(wiki, type, lang, name, title, description, h1, intro jsonb)` | |
| `terms(wiki, lang, key, text)` | |

The seed is idempotent: it upserts everything from the JSON and deletes rows whose entity/type is gone.
