# Milaan Games website

Astro + React with English as the default (`/`). Additional languages: Vietnamese (`/vi/`), Simplified Chinese (`/zh/`), French (`/fr/`), Thai (`/th/`), Japanese (`/ja/`) and Korean (`/ko/`). `/en/` remains an English alias. Public game imagery is a snapshot of the corresponding live Google Play listings; local game development assets are not used.

## Develop and verify

```sh
npm install
npm run dev -- --background
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
npm run verify
```

`npm run verify` builds `dist/` and checks the legacy policy file hashes, all seven app policy paths, downloaded media, all seven site languages, 49 complete privacy documents, four extensionless legacy aliases, and GitHub Pages configuration.

## Refresh published game imagery

```sh
npm run sync:media
npm run verify
```

This reads Google Play in Vietnamese/Vietnam and English/US, downloads the currently published icon and screenshots, and generates `src/data/game-media.json`. Media provenance and hashes are recorded in `docs/ui-review/google-play-media-manifest.json`. Python 3, curl and network access are required. Existing app policy URLs and policy content are not modified by this command.

## Deploy automatically with GitHub Actions

The workflow is `.github/workflows/deploy-pages.yml`. It builds this source and publishes `dist/` directly to GitHub Pages using the built-in `GITHUB_TOKEN`; no personal access token or `gh-pages` branch is needed.

The target repository `dungnt8805/zeakar_games` currently uses **master** as its default branch. The workflow:

- Builds and checks pull requests targeting `master`, without deploying them.
- Builds and deploys on pushes to `master`.
- Allows manual runs from **Actions → Build and deploy GitHub Pages → Run workflow**. Select `master` to deploy; runs on other branches only build.
- Runs `npm ci` with Node.js 24, then `npm run verify`. A missing policy or an unreviewed change to its recorded hash blocks deployment.

### One-time repository setup

1. Put this project's **source files at the root of the existing repository** on `master`, including `.github/`, `src/`, `scripts/`, `public/`, `legacy/`, `docs/ui-review/*manifest.json`, `package.json`, `package-lock.json` and Astro/TypeScript configuration. Do not upload only the old deployment ZIP for this workflow: it contains compiled output, not the source required to build. Do not commit `node_modules/` or `dist/`.
2. In the repository's **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
3. Set **lamian.dev** under Custom domain and point the Cloudflare apex CNAME to `dungnt8805.github.io`. Keep `game.lamian.dev` proxied and redirect it to the apex with the same path and query string. Keep Enforce HTTPS enabled once available. The Astro configuration uses this domain at the root; do not set a `/zeakar_games` base path.
4. Push the source/workflow to `master`, or run the workflow manually. If an environment protection rule requests approval, approve the `github-pages` deployment in Actions.
5. Check `/`, `/en/`, `/policies/`, the seven original app policy URLs below, and `/app-ads.txt` after the deployment succeeds.

The workflow publishes the entire verified build, including all legacy policy files, `CNAME`, `.nojekyll`, `_astro/`, and `media/`. It does not commit build output back into the source branch. Existing policy URLs in apps and Google Play require no changes.

## Refresh the Aster Strike browser demo

The Aster Strike game page embeds a self-contained HTML5 build from the Galaxy Shooter project's playable ad sources. The website's GitHub Pages build uses the bundled copy and does not need access to the game repository.

```sh
python3 -I scripts/sync-aster-playable.py /path/to/galaxy-shooter
npm run verify
```

Use a checkout with the playable assets available through Git LFS. Commit the refreshed files under `public/playable/aster-strike/` with the site changes.

## Game wikis (Petit Planet, GTA 6)

`/petit-planet/` (site's seven languages) and `/gta6/` (15 languages: gameta's 13, plus Vietnamese and Thai translated by `scripts/wiki-translate.py`) mirror the wikis from gameta.gg, used with permission. Pages keep gameta's markup and stylesheet (scoped to `.ppw` / `.g6w`) under the site header and footer. Everything stays on the Cloudflare Free plan:

| Part | Where it lives | How it is updated |
|---|---|---|
| Wiki pages | D1 `lamian-wiki` (`pages` table, gzip HTML), source `src/data/<wiki>/pages.<lang>.json.gz` | sync, then `npm run upload:wiki -- <wiki>` (no deploy needed) |
| Page shells, wiki CSS, search indexes, Petit Planet's Codes/Greenmarket/Glenn's Goods pages | static assets (`src/pages/[...locale]/<wiki>/`) | build and deploy |
| Images and fonts | public R2 bucket `lamian-media` at `https://media.lamian.dev`; local copy in `public/media/<wiki>/`, `public/fonts/<wiki>/` (git-ignored) | sync, then `npm run upload:wiki-media -- <wiki>` |
| Petit Planet codes, Greenmarket, Glenn's Goods | D1 `lamian-players` (`pp_*`) | admin page, players, code bot (cron) |

The worker (`worker/wiki.ts`) serves every wiki URL that isn't a static file by filling that locale's shell (`/<lang>/<wiki>/__shell__/`, never served directly) with the page from D1, edge-cached for ten minutes; a page missing in a locale shows the English text with `noindex`. Only page and API requests run the worker (`run_worker_first` in `wrangler.jsonc`); bundles, site images and wiki media skip it, so a page view costs about one of the Free plan's 100,000 daily requests. Image and font URLs are rewritten to the media domain by `scripts/media-origin.mjs` after the build and by the worker at render time (`src/lib/media-origin.mjs`; `MEDIA_ORIGIN=` keeps site paths, e.g. for `astro preview` or `wrangler dev` with `MEDIA_ORIGIN=""` in `.dev.vars`).

Refresh a wiki after a game update:

```sh
npm run sync:petit-planet                       # or: npm run sync:gta6 (crawl, keeps cached pages + build)
python3 -I scripts/sync-wiki.py gta6 crawl --refresh   # re-download every page, not only new ones
python3 -I scripts/wiki-translate.py gta6 vi extract   # GTA 6 only: strings the vi/th memory lacks -> .cache/gta6/i18n/vi/todo-*.json
#   translate each todo-NN.json into done-NN.json (same keys), then:
python3 -I scripts/wiki-translate.py gta6 vi merge && python3 -I scripts/wiki-translate.py gta6 vi apply   # same for th
npm run upload:wiki -- gta6                     # changed pages to D1 (Free plan: 100,000 rows written a day)
npm run upload:wiki-media -- gta6               # new/changed images and fonts to R2
npm run verify                                  # then deploy if shells, CSS or live pages changed
```

One-time R2 setup: enable R2 in the Cloudflare dashboard (needs a payment method; usage here stays in the free tier), then `npx wrangler r2 bucket create lamian-media`; in the bucket's Settings → Custom Domains connect `media.lamian.dev`; and allow the site to load the fonts with `npx wrangler r2 bucket cors set lamian-media --file scripts/r2-cors.json`. Upload media before deploying, or images and fonts 404.

The crawl reads gameta's sitemap and follows links (clothes, furniture and other item pages are not in the sitemaps). The build rewrites links to this site's locale paths and media to `/media/<wiki>/`, and leaves `<!--pp:codes-->` / `<!--pp:market-->` markers where Petit Planet renders live data. Menus, search, filters, sorting, tabs and "show more" are wired up by `src/lib/petit-planet-client.ts` and `src/lib/gta6-client.ts`; a filter menu is hidden when matching card text cannot reproduce the counts it shows. The interactive GTA 6 maps are drawn by gameta's own app and are not mirrored. Petit Planet still syncs through `scripts/sync-petit-planet.py`; GTA 6 through `scripts/sync-wiki.py`.

## Google Search Console

The site builds a static `/sitemap.xml` with the seven homepages and all localized game pages. Each game has an English URL at `/games/{game-id}/` and a localized URL at `/{locale}/games/{game-id}/`. The sitemap lists the canonical marketing pages. Legacy aliases and legal documents stay accessible at their existing URLs.

1. In [Google Search Console](https://search.google.com/search-console), add the URL-prefix property `https://lamian.dev/` and select **HTML tag**.
2. Copy the value inside the tag's `content` attribute into the GitHub repository variable `GOOGLE_SITE_VERIFICATION` under **Settings → Secrets and variables → Actions → Variables**.
3. Deploy the site, click **Verify** in Search Console, then submit `sitemap.xml` under **Sitemaps**. Keep the variable set for future builds.

For local builds, pass the same variable as an environment variable or put it in an untracked `.env` file.

## Localized privacy policies

`/policies/` is the default English directory. Other languages use `/{locale}/policies/`; each game has a readable policy at `/{locale}/policies/{game-id}/` (omit `/en` for canonical English). The language picker preserves the current game/page. Every translated policy links to its original English URL.

The original policy URLs in the table below continue to serve the English documents. Aster Strike was revised at the owner’s request on 2026-10-30 for accounts, asynchronous co-op, purchases and account deletion, with all seven language versions updated. It was revised again on 2026-12-08 for the iOS/App Store release (Apple purchases, Game Center, App Tracking Transparency/IDFA), adding text without changing earlier statements. Previous revisions are archived in `docs/policies/archive/`; approved revisions and hashes are recorded in the manifest. All other app policies remain unchanged. Terms of service remain available through their original English links from the directory.

Translations are maintained in `src/i18n/privacy-dictionary.json`, with original text segments in `src/i18n/privacy-source.json`. Generate localized documents without calling any external service:

```sh
npm run sync:policies
npm run verify
```

The generation command refuses unmapped source text or missing translations. The build verifier checks all locale routes, original URLs, effective dates and child-age thresholds. Site text and game descriptions are in `src/i18n/messages.json` and `src/i18n/game-texts.json`. Non-Vietnamese pages use the published English game artwork; this task does not create translated screenshots.

### Optional manual upload

Run `npm run verify` and publish the **contents of `dist/`** to the existing static hosting root, including hidden files. The optional deployment ZIP contains those built files at its root; it is useful for manual uploads, not as the input for the Actions workflow.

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

`public/` contains the original HTML policies and terms, legacy Markdown files, rendered `/privacy.html` and `/tos.html` aliases, their supporting CSS and email script, `app-ads.txt`, and `CNAME`. `legacy/` contains exact live snapshots served through `/privacy`, `/math_privacy`, `/sudoku_policy`, and `/tos` routes. `docs/ui-review/legacy-policy-manifest.json` records their source and hashes. The old spelling `blockito-puzzle-tos.html` is intentional and preserved. `/policies/` is the new directory of per-game policies; `/privacy` and `/privacy.html` remain the original Matching Pairs policy. The table above matches the actual privacy links currently registered on Google Play, including extensionless paths.

The current snapshot was retrieved on 2026-10-29. Any later upstream policy or app-ads changes should be incorporated before publishing; update the provenance manifest only after reviewing the replacement content. Existing rating/download figures and gameplay descriptions were not refreshed as part of the image update.

Workflow references: [Astro on GitHub Pages](https://docs.astro.build/en/guides/deploy/github/) and [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Policy presentation

`npm run build` builds Astro and applies the shared legal-document layout to the 20 original HTML policy/terms routes. Styling is added as marked, removable HTML wrappers; the source documents in `public/` and `legacy/` remain untouched. The build verifier removes only those presentation wrappers and checks the original payload against its preserved SHA-256 value. Translated policy pages use the same stylesheet, semantic section headings, desktop contents navigation and a collapsible mobile contents menu. Presentation changes preserve policy text, dates, contacts and app URLs. Owner-authorized content revisions are tracked separately in the manifest and policy revision notes.

## Website analytics and domain migration (2026-11-12)

GA4 web stream: **Lamian Website**, Measurement ID `G-VGWV9V79S8`, URL `https://lamian.dev`. The website property is separate from the Aster Strike app property (under the existing Aster Strike Analytics account). `src/components/Analytics.astro` and `src/lib/analytics.ts` load Google Analytics only after the visitor opts in. The Analytics button lets visitors decline later. Advertising consent is separate. Local previews do not send analytics.

Pageviews and enhanced measurement use GA4. Custom events: `store_click` (`store`, `app_id`), `demo_open` (`game_id`), `game_fullscreen` (`game_id`), and `game_frame_load` (`game_id`); each includes `site_language`. Frame load is a browser load event, not proof of successful game initialization or active gameplay. Store clicks are not app installs. Legacy app privacy payloads and standalone game iframe assets do not have GA4 injected.

Cloudflare redirect specification: match `(http.host eq "game.lamian.dev")`, redirect dynamically to `concat("https://lamian.dev", http.request.uri.path)`, status **301**, **Preserve query string** enabled. This preserves old app policy URLs through redirects. Do not redirect unrelated subdomains.

Previous apex CNAME: `ec2-47-129-174-142.ap-southeast-1.compute.amazonaws.com` (proxied). Previous GitHub Pages custom domain: `game.lamian.dev`. Keep these values for rollback. Historical manifests still record the original game domain and published app policy URLs.
