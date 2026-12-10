# Milaan Games website (lamian.dev)

A Next.js (App Router) site that runs on Cloudflare Workers with [vinext](https://github.com/cloudflare/vinext) and
reads Cloudflare D1. English is the default (`/`); the site also has Vietnamese (`/vi/`), Simplified Chinese (`/zh/`),
French (`/fr/`), Thai (`/th/`), Japanese (`/ja/`) and Korean (`/ko/`). The GTA 6 wiki adds de, es, es-mx, pt-br, it, pl,
ru and zh-hant. `/en/…` redirects to the unprefixed URL.

The code is standard Next.js: `npm run next:build` / `next:start` run it on any Node host, with Postgres instead of D1
(`DB_DRIVER=pg`, see [Run on Node + Postgres](#run-on-node--postgres)).

```
src/app/[lang]/(site)/        site pages: home, games, play (arcade), policies, profile, admin
src/app/[lang]/[wiki]/        the game wikis (gta6, petit-planet), rendered from D1; petit-planet/{codes,greenmarket,glenns-goods} are live pages
src/app/api/[...path]/        player accounts, saves, scores, Petit Planet API (src/server/)
src/app/{robots.txt,llms.txt,sitemap.xml,…}/   root files; /sitemap/<wiki>.<lang>.xml for the wikis
src/components/, src/site/    components, data, i18n, browser scripts (site/client), styles
src/lib/store/                the wiki's reads: D1 (default) or Postgres
src/proxy.ts                  language prefixes and trailing slashes
worker-entry.ts               the Worker: vinext + www redirect + cron (Petit Planet code bot)
data/<wiki>/                  wiki content as structured JSON, the source of truth (docs/DATA.md)
db/                           D1 and Postgres schemas for the wiki
migrations/                   D1 migrations of lamian-players (accounts, scores, Petit Planet live data)
public/, legacy/              static files, including the hash-locked original policies
```

## Develop

```sh
npm install
npm run db:seed:d1 -- --local        # load data/ into wrangler's local D1 (.wrangler/state)
npx wrangler d1 migrations apply lamian-players --local
npm run dev                           # http://localhost:3000 (vite dev, runs in workerd)
```

Check a production build locally:

```sh
npm run build
npm run preview                       # the build in workerd (vite preview), http://localhost:8787
npm run verify -- http://localhost:8787 --dist dist/client
npm run typecheck && npm run lint
```

`npm run verify` (scripts/verify.ts) checks the legacy policy hashes and archives, every app policy URL, store media,
the playable games, sitemaps, robots/llms, translation keys, and SEO and content of every site page and policy
document. It works against any running copy of the site (`--dev` for `npm run dev`).

## Deploy

Pushes to `master` deploy through GitHub Actions (`.github/workflows/deploy-cloudflare.yml`): type-check, build,
D1 migrations of `lamian-players`, seed of the wiki data (only changed rows), then `vinext-cloudflare deploy` of the
Worker `lamian-site` (custom domains lamian.dev and www.lamian.dev, cron every 30 minutes). Manually: `npm run deploy`.
A new deployment starts with an empty page cache.

Secrets on the Worker (`wrangler secret put …`): `MAILJET_API_KEY`, `MAILJET_SECRET_KEY` (sign-up and reset emails),
`ANTHROPIC_API_KEY` (optional, Petit Planet code bot), `REVALIDATE_TOKEN` (purges cached wiki pages after a seed).
`ADMIN_EMAILS` in `wrangler.jsonc` lists the verified player accounts allowed into `/admin/petit-planet/`.
GitHub Actions needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets and the `GOOGLE_SITE_VERIFICATION`
variable.

## Game wikis (GTA 6, Petit Planet)

Content is structured data in `data/<wiki>/` (entities with typed fields, per-language texts and labels); see
[docs/DATA.md](docs/DATA.md). Pages are rendered from D1 (`lamian-wiki-data`) and cached for up to 7 days (ISR).

1. Edit the JSON and run `npm run validate -- <wiki>`.
2. `npm run db:seed:d1 -- --remote` writes only the rows that changed (D1 Free allows 100,000 written rows a day;
   `--max-writes` caps a run and the next run continues), then calls `/api/revalidate` with `REVALIDATE_TOKEN` (from
   the environment or `.env.local`) so pages re-render. CI runs the same seed on every deploy.

Wiki images and fonts are in the public R2 bucket `lamian-media`, served at `https://media.lamian.dev`; upload new ones
with `npm run upload:wiki-media -- <wiki>` (files under `public/media/<wiki>`, `public/fonts/<wiki>`, not committed).

The Petit Planet live pages read `lamian-players`: codes (with votes and a bot that checks sources every 30 minutes),
Greenmarket star codes and Glenn's goods. The admin page is `/admin/petit-planet/`.

### Run on Node + Postgres

```sh
npm run db:dev                       # local Postgres 17 on 127.0.0.1:5433 (embedded-postgres, data in .pgdata/)
npm run db:seed                      # load data/ into it (db/schema.sql)
npm run next:dev                     # next dev with DB_DRIVER=pg
```

`DATABASE_URL` points at the server (on Cloudflare, a Hyperdrive connection string); `DATABASE_PREPARE=false` behind a
transaction-mode pooler. The player API and Petit Planet live data still need D1 (`lamian-players`).

## Refresh published game imagery

```sh
npm run sync:media
```

This reads Google Play in Vietnamese/Vietnam and English/US, downloads the published icon and screenshots, and writes
`src/site/data/game-media.json`. Media provenance and hashes are in `docs/ui-review/google-play-media-manifest.json`.
Python 3, curl and network access are required. App policy URLs and content are not modified.

## Refresh the Aster Strike browser demo

```sh
python3 -I scripts/sync-aster-playable.py /path/to/galaxy-shooter
```

Use a checkout of the Galaxy Shooter project with its playable assets (Git LFS). Commit the refreshed files under
`public/playable/aster-strike/`.

## Google Search Console

`/sitemap.xml` is an index of `/sitemap-site.xml` (homes, games, arcade, policies) and one sitemap per wiki and
language (`/sitemap/<wiki>.<lang>.xml`). Put the Search Console HTML-tag value in the GitHub variable
`GOOGLE_SITE_VERIFICATION` (or `.env` locally); the English home page renders it.

## Localized privacy policies

`/policies/` is the English directory; other languages use `/{locale}/policies/` and each game has
`/{locale}/policies/{game-id}/`. Every translated policy links to its original English URL. Aster Strike was revised
at the owner's request on 2026-10-30 (accounts, asynchronous co-op, purchases, account deletion) and on 2026-12-08
(iOS/App Store: Apple purchases, Game Center, App Tracking Transparency/IDFA); earlier revisions are archived in
`docs/policies/archive/`, approved revisions and hashes are in the manifest. Other app policies are unchanged.

Translations live in `src/site/i18n/privacy-dictionary.json`, with the original text in
`src/site/i18n/privacy-source.json`. Regenerate the localized documents (no external service) with
`npm run sync:policies`, then `npm run verify`. The generator refuses unmapped source text or missing translations.

## Original policy URLs remain unchanged

| Game | Existing privacy URL |
| --- | --- |
| Aster Strike | https://game.lamian.dev/aster-privacy-policy.html |
| Blokito Puzzle | https://game.lamian.dev/blokito-puzzle-privacy.html |
| Foodie: Grill Pop | https://game.lamian.dev/grillpop-privacy.html |
| Mochi Tiles | https://game.lamian.dev/mochi-tiles-policy.html |
| Memory Pairs | https://game.lamian.dev/privacy |
| Math Challenge | https://game.lamian.dev/math_privacy |
| Sudoku Challenge | https://game.lamian.dev/sudoku_policy |

`public/` holds the original HTML policies and terms, legacy Markdown, the `/privacy.html` and `/tos.html` aliases with
their CSS and email script, `app-ads.txt` and `CNAME`. `legacy/` holds exact live snapshots served at `/privacy`,
`/math_privacy`, `/sudoku_policy` and `/tos`. `docs/ui-review/legacy-policy-manifest.json` records their sources and
hashes. The old spelling `blockito-puzzle-tos.html` is intentional.

**Presentation:** the build (`scripts/legacy-policies.ts`) adds the shared legal-document layout to the original
HTML policies as marked, removable wrappers; `public/` and `legacy/` stay untouched, and `npm run verify` strips the
wrappers and checks the original bytes against the recorded SHA-256.

## Website analytics and domain

GA4 web stream **Lamian Website**, Measurement ID `G-VGWV9V79S8`, loaded only after the visitor opts in
(`src/components/site/Analytics.tsx`, `src/site/lib/analytics.ts`); advertising consent is separate. Custom events:
`store_click` (`store`, `app_id`), `demo_open` (`game_id`), `game_fullscreen` (`game_id`), `game_frame_load`
(`game_id`), each with `site_language`. Legacy policy payloads and standalone game frames have no GA4.

Cloudflare redirect rule: `(http.host eq "game.lamian.dev")` → `concat("https://lamian.dev", http.request.uri.path)`,
301, preserve query string, so old app policy URLs keep working.
