# Milaan Games website (lamian.dev)

A Next.js (App Router) site, run as a Node server, with its data in Postgres: player accounts, saves, scores and Petit
Planet's live data (`db/players.sql`), and the game wikis (`db/schema.sql`). English is the default (`/`); the site
also has Vietnamese (`/vi/`), Simplified Chinese (`/zh/`), French (`/fr/`), Thai (`/th/`), Japanese (`/ja/`) and Korean
(`/ko/`). The GTA 6 wiki adds de, es, es-mx, pt-br, it, pl, ru and zh-hant. `/en/…` redirects to the unprefixed URL.

The wikis are switched off (`src/lib/wikis-switch.ts`): their pages, sitemaps and the Petit Planet API answer 404, the
header has no Wikis menu and `/sitemap.xml` lists the site pages only. `WIKIS=on` in the environment serves them; set it
for `npm run build` too, since the prerendered site pages carry the header. `src/proxy.ts` lists what else to do
before switching them on in production.

```
src/app/[lang]/(site)/        site pages: home, games, play (arcade), policies, profile, admin
src/app/[lang]/[wiki]/        the game wikis (gta6, petit-planet), rendered from Postgres; petit-planet/{codes,greenmarket,glenns-goods} are live pages
src/app/api/[...path]/        player accounts, saves, scores, Petit Planet API (src/server/)
src/app/{robots.txt,llms.txt,sitemap.xml,…}/   root files; /sitemap/<wiki>.<lang>.xml for the wikis
src/components/, src/site/    components, data, i18n, browser scripts (site/client), styles
src/lib/store/                the wiki's reads (Postgres)
src/server/                   the API, its Postgres access (db.ts) and environment (env.ts)
src/proxy.ts                  language prefixes, trailing slashes, www redirect, playable folders, legacy policy files, WIKIS_OFF
data/<wiki>/                  wiki content as structured JSON, the source of truth (docs/DATA.md)
db/                           Postgres schemas: schema.sql (wikis), players.sql (players, Petit Planet)
public/, legacy/              static files, including the hash-locked original policies
```

## Develop

```sh
npm install
npm run db:dev                        # local Postgres 17 on 127.0.0.1:5433 (embedded-postgres, data in .pgdata/)
npm run db:players                    # player and Petit Planet tables (db/players.sql)
npm run db:export                     # the whole database as one SQL file: release/lamian-db.sql
npm run db:seed                       # wiki data from data/ (db/schema.sql)
npm run dev                           # http://localhost:3000
```

Check a production build locally:

```sh
npm run build                         # needs no database
npm run start                         # http://localhost:3000 (WIKIS=on npm run start to serve the wikis)
npm run verify -- http://localhost:3000             # add --wikis when started with WIKIS=on
npm run typecheck && npm run lint
```

`npm run verify` (scripts/verify.ts) checks the legacy policy hashes and archives, every app policy URL, store media,
the playable games, sitemaps, robots/llms, translation keys, and SEO and content of every site page and policy
document. It works against any running copy of the site (`--dev` for `npm run dev`).

Sign-up and reset codes are printed in the server log when Mailjet is not configured.

## Deploy

The build is a self-contained Node server (`output: "standalone"`); the `Dockerfile` packages it. Run it behind a
reverse proxy that terminates HTTPS and sets `X-Forwarded-For` (the API's rate limits and vote/report hashes use it)
and `X-Forwarded-Host`. It runs as a single process: the sign-in rate limit is kept in memory.

```sh
docker build -t lamian-site .
docker run -p 3000:3000 --env-file .env.production lamian-site
```

Environment:

| Variable | |
| --- | --- |
| `DATABASE_URL` | Postgres for everything (`DATABASE_PREPARE=false` behind a transaction-mode pooler) |
| `MAILJET_API_KEY`, `MAILJET_SECRET_KEY` | sign-up and reset emails |
| `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | sender (default `no-reply@lamian.dev`, `Lamian`) |
| `ADMIN_EMAILS` | comma-separated verified player emails allowed into `/admin/petit-planet/` |
| `ANTHROPIC_API_KEY` | optional, Petit Planet code bot |
| `REVALIDATE_TOKEN` | lets `npm run db:seed -- --revalidate` purge cached wiki pages |
| `MEDIA_ORIGIN` | wiki images and fonts (default `https://media.lamian.dev`) |
| `GOOGLE_SITE_VERIFICATION` | Search Console tag, read at build time |
| `WIKIS` | `on` serves the switched-off wikis (build and run time) |

Before the first start on a new database: `npm run db:players` (with `-- --import <dir>` to bring over the accounts
and Petit Planet data exported from the old Cloudflare D1 `lamian-players`; scripts/db-players.ts has the export
command) and `npm run db:seed`. Or load everything at once from a file made by `npm run db:export`:
`psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f release/lamian-db.sql` (it replaces the wikis and keeps existing player rows). The Petit Planet code bot (`runScheduled` in src/server/api.ts) is off with the wikis.

GitHub Actions (`.github/workflows/ci.yml`) type-checks, lints, validates the wiki data, builds and verifies every push
and pull request; it does not deploy. `.github/workflows/deploy.yml` deploys every push to `master`: it builds the image
on an arm64 runner, copies it over SSH (secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`)
to `/apps/lamian_site` on the server and restarts it with `deploy/compose.yaml`. The server keeps its own `.env`; nginx
on the host (`deploy/nginx.conf`) proxies to the container and Postgres runs on the host.

## Game wikis (GTA 6, Petit Planet)

Content is structured data in `data/<wiki>/` (entities with typed fields, per-language texts and labels); see
[docs/DATA.md](docs/DATA.md). Pages are rendered from Postgres (`db/schema.sql`) and cached for up to 7 days (ISR).

1. Edit the JSON and run `npm run validate -- <wiki>`.
2. `npm run db:seed` loads it into the Postgres at `DATABASE_URL`; with `--revalidate` it then calls `/api/revalidate`
   with `REVALIDATE_TOKEN` at `WIKI_ORIGIN` (from the environment or `.env.local`) so cached pages re-render.

Wiki images and fonts are in the public R2 bucket `lamian-media`, served at `https://media.lamian.dev`; upload new ones
with `npm run upload:wiki-media -- <wiki>` (files under `public/media/<wiki>`, `public/fonts/<wiki>`, not committed).

The Petit Planet live pages read the player database (`db/players.sql`): codes (with votes and a bot that checks sources every 30 minutes),
Greenmarket star codes and Glenn's goods. The admin page is `/admin/petit-planet/`.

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
HTML policies as marked, removable wrappers, served by routes (`src/proxy.ts` sends the root `.html` files there);
`public/` and `legacy/` stay untouched, and `npm run verify` strips the wrappers and checks the original bytes against
the recorded SHA-256.

## Website analytics and domain

GA4 web stream **Lamian Website**, Measurement ID `G-VGWV9V79S8`, loaded only after the visitor opts in
(`src/components/site/Analytics.tsx`, `src/site/lib/analytics.ts`); advertising consent is separate. Custom events:
`store_click` (`store`, `app_id`), `demo_open` (`game_id`), `game_fullscreen` (`game_id`), `game_frame_load`
(`game_id`), each with `site_language`. Legacy policy payloads and standalone game frames have no GA4.

`game.lamian.dev` must keep redirecting to `https://lamian.dev` with the same path and query (301), so old app policy
URLs keep working. Today that is a Cloudflare redirect rule (`(http.host eq "game.lamian.dev")` →
`concat("https://lamian.dev", http.request.uri.path)`); move it with the DNS.
