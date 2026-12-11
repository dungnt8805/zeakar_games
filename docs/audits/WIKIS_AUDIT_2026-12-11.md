# Wiki audit — rechecked 2026-12-11

This report replaces the initial findings from earlier in this chat. The working tree now includes changes to home rendering, category navigation, article contents, failure recovery, seed versioning and the wiki switch. Those changes were already present when rechecked; this audit did not implement them.

## Scope and verification

- Reread the current renderer, sidebar, search client, list client, wiki routes, switch, PostgreSQL reader/schema and seed.
- Reran `npm run validate`: zero errors; 5,514 GTA 6 warnings and 1,896 Petit Planet warnings, unchanged.
- Ran `tsc --noEmit --incremental false`: passed.
- Derived both wikis from JSON and checked every configured language's search index against every entity: no missing entities or missing entity text entries.
- Checked localhost:3001: root sitemap returned 200 with sitemap-site.xml only; both wiki homes, a search index, a full-list endpoint and a language sitemap returned 404 with X-Robots-Tag: noindex. This is the observed local off state, not a production check.
- Created an isolated PostgreSQL 17 cluster under /tmp on port 55439, seeded both wikis with the current seed script and ran ANALYZE plus representative EXPLAIN (ANALYZE, BUFFERS) queries. Stopped and removed its database afterward. No existing database was modified.
- Saved fixture plans and index definitions in `WIKIS_DB_RECHECK_2026-12-11.json` alongside this report.

Production database state, Search Console indexing, mobile appearance, deployed cache behavior, HTTP timings with wikis enabled and concurrent server load remain unverified. Present text entries do not establish translation accuracy.

## Content load

| Current source-derived measure, English | GTA 6 | Petit Planet |
| --- | ---: | ---: |
| Entities | 1,741 | 2,615 |
| Languages | 15 | 7 |
| Search index entries before removing home | 1,755 | 2,630 |
| Search endpoint entries expected after seed | 1,754 | 2,629 |
| Normal list page limit | 48 | 48 |
| Largest hub | Vehicles: 558 / 12 pages | Furniture: 1,042 / 22 pages |
| Cards in home body | 0 | 167 |
| Additional featured home cards after deduplication by type | 48 | 19 |
| Total home card occurrences | 48 | 186 |
| Unique home card refs | 48 | 176 |

### Petit Planet home: improved, still dense

The earlier 274-card figure described the previous renderer. The current renderer suppresses featured card groups whose type already appears in the home body and replaces them with compact section links. Its current total is 167 body cards + 19 teaser cards = 186 occurrences, representing 176 unique refs. Eleven sections become compact links; vignettes, events and starsea-map retain card teasers.

This removes 88 card occurrences, approximately 32%. Home still contains 50 body blocks and 13 headings. It remains a candidate for further reduction, especially on mobile, but this is a structural usability concern rather than a measured performance failure. The 186 count is for English; other languages were checked for entity/search coverage, not separately counted for home presentation.

Evidence: `src/app/[lang]/[wiki]/[[...path]]/page.tsx`, EntityPage's inBody, linked and featuredHubs logic; `data/petit-planet/texts/en/page.json`.

### Category navigation: previous card overload addressed in source

GTA 6 vehicles still has 4 kinds, 27 classes and 54 manufacturers, but they now render as compact category links rather than 85 large cards. Groups exceeding 20 members are collapsed in details elements, so classes and manufacturers are initially folded. The first list page continues to show 48 vehicle cards. Furniture's 32 category links are similarly folded. The old claim of 133 full cards on the vehicles hub no longer describes the current renderer.

All category links remain in the HTML and getListAll still reads their data; collapsing controls visual density, not database work or HTML size. This is reasonable at current category counts.

### Article contents: implemented

Non-home articles now get a contents list when they have at least four h2 headings. Its links use the same headingId helper as the rendered headings. The old finding that automatic contents navigation was absent is resolved in source. A visual/mobile check and checking for repeated heading IDs remain outside this audit.

The sidebar still has 19 entries for GTA 6 and 20 for Petit Planet including home. Grouping may improve scanning, but entry count alone does not prove an unusable sidebar.

## Search and sitemap index

### Search coverage: complete across configured languages

Each of 15 GTA 6 and 7 Petit Planet language indexes contains every entity. Home is intentionally removed by the HTTP index endpoint because it has its own permanent navigation entry. Categories and section hubs are included. This establishes source/derived-data coverage; it does not prove that a deployed database has been reseeded.

Search still matches localized names and English names, not article bodies or arbitrary synonyms. Sidebar/palette results remain capped at 8/12 without a full results page. Therefore “all entities indexed” does not imply “all topic queries can find the right article.” Expanding search discovery remains an optional improvement.

### Public switch: earlier inconsistency resolved in source

`src/lib/wikis-switch.ts` now supplies the WIKIS=on condition to proxy, SiteHeader and the root sitemap. The root sitemap includes per-language wiki sitemaps when enabled. Dockerfile and README now carry the build-time and run-time flag requirement because site headers can be prerendered.

The earlier hard-coded WIKIS_ON=false/root-sitemap omission finding is no longer open. The local server was observed with wikis off. No wiki was enabled or deployed by this audit; Google indexing cannot be established from code or sitemap existence.

The per-language sitemap generator retains canonical URLs, language alternates, x-default and pagination. Source-derived URL counts remain 1,795 per GTA 6 language and 2,692 per Petit Planet language.

### Search failures and browser cache: addressed in source

- HubGrid now shows a failure notice and retry button when the full-list request fails. It can temporarily search the current page's items, but no longer hides the failure.
- Sidebar/palette index loading no longer retains a failed request as a permanent empty index; it exposes retry handling.
- Seed now changes wikis.version. Sidebar index and full-list URLs carry ?v=<version>; browser cache max-age is now a week. New pages can therefore request a new URL after reseeding rather than reuse a previous browser entry.

These are source checks, not browser fault-injection tests. Server-rendered pages and route caches still need the documented revalidation/deploy after a seed; a version in the browser URL does not itself prove immediate cache propagation everywhere.

## PostgreSQL index check

The isolated database successfully seeded 1,741 GTA 6 and 2,615 Petit Planet entities, with 9,121 references and 44,420 localized entity texts in total. Thirteen indexes were present across the wiki schema.

| Representative fixture query | Observed plan | Execution time |
| --- | --- | ---: |
| Furniture entity lookup | entities_wiki_type_slug_key index scan for entity lookup | 0.275 ms |
| Furniture list page | list_pages_pkey index scan | 0.009 ms |
| Whole furniture list's 22 page rows | list_pages_pkey index scan | 0.012 ms |
| Preferred-language search index row | Sequential scan of the small search_index table and sort | 0.010 ms |
| Backlink ranking for the most referenced target, 281 refs | entity_refs_target_src bitmap index scan, join and ranking | 1.480 ms |

The entity test selected an existing slug through a subquery, which itself used a sequential scan; its total includes that selection. The backlink test covered reference collection and ranking, not the final card/text projection from getBacklinks. Full-list time measures list-page/slugs lookup, not assembling all cards or HTTP JSON.

These are single local fixture samples after ANALYZE, not p95 latency, cold-cache or concurrency benchmarks. Small tables may correctly use sequential scans. There is no evidence here that adding another index would improve current reads.

Schema coverage:

- entities: UNIQUE (wiki, type, slug), plus id primary key.
- entity_texts: PRIMARY KEY (entity_id, lang).
- type_texts: PRIMARY KEY (wiki, type, lang).
- list_pages: PRIMARY KEY (wiki, list, lang, page), supporting exact pages and prefix whole-list reads.
- search_index: PRIMARY KEY (wiki, lang).
- url_index: PRIMARY KEY (wiki).
- entity_refs: (target_id, field, entity_id) for backlinks, plus source primary key.

## Remaining priorities

1. Review Petit Planet home on mobile and decide which of its 167 embedded body cards should become compact directory links. This is the strongest remaining source-based density concern.
2. Measure actual enabled-wiki HTTP payloads, hydration/search interaction and cold/warm timings. Full-list search still downloads the complete list, up to 1,042 furniture items; this is a growth point, not a demonstrated bottleneck.
3. Verify index definitions and plans on the actual production database and run representative concurrent traffic before claiming a server capacity limit.
4. Review the 7,410 metadata/data warnings by landing-page importance and language. They are rule occurrences, not unique broken pages or proof of SEO penalties.
5. Verify deployment with matching WIKIS build/run settings and current seed/revalidation when reopening is intended; inspect Google Search Console separately for actual Google indexing.

Audit conclusion: several earlier findings have been resolved in the current source. Entity search coverage and the tested database access paths are sound at current data size. Petit Planet home remains dense. There is no measured evidence of server overload, and production capacity remains unproven.
