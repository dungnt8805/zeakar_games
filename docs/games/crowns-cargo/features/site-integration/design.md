# site-integration: the game on the site

> Read `AGENTS.md` at the root of the repo before touching site code. Model: `docs/games/haggle-harbor/features/site-integration/design.md`.

## 1. Purpose

The page `/play/crowns-cargo/` in seven languages, a place in the arcade list, saves that follow the player's account, and the best worth on a leaderboard, without changing any other page.

## 2. Rules

1. The page embeds `/playable/crowns-cargo/index.html?lang=<code>` in a sandboxed iframe without `allow-modals`: no `alert`, `confirm`, `prompt`. The game takes its language from `?lang=`; an unknown code means `en`.
2. No advertising, no outside requests, no links out of the game.
3. Every key under `milaan.crownsCargo.` is uploaded to the account: no debug or temporary keys there. Keys: `save.<captain>`, `captain`, `settings`, `best`, `told`, `broken.<captain>`.
4. The site keeps at most 64 KB for one player and game, for all four voyages together. `sys/compact.js` writes them short (four late ones: about 26 KB); `tests/save.test.mjs` holds the limit of 48 KB. A larger upload is refused, and the player is not told.
5. `best` is a plain whole number, at most 10,000,000. The site refuses a larger one, it does not cut it.
6. Escape: the page listens on the document of the iframe and leaves its full frame. The game catches the key on `window` in the capture phase (`main.js`, `app.esc`; in battle `screens/battle.js`) and closes its own things first. A meeting at sea wants an answer: there the page gets the key.
7. Changing the language on the site loads the page anew. The voyage goes on from the last save; a passage without a meeting begins again in the port it left.
8. Development pages are called `dev-*.html`. `.dockerignore` keeps `public/playable/*/dev-*.html` out of the release image, and only that image is deployed. Tests, tools and documents stay in `scripts/` and `docs/`, never under `public/`.

## 3. Files

| File | Entry |
|---|---|
| `src/site/data/arcade.ts` | `game('crowns-cargo', 'Crowns & Cargo', 'arcade')` |
| `src/site/data/leaderboards.ts` | `'crowns-cargo': best('milaan.crownsCargo.best', 10_000_000)` |
| `src/site/i18n/messages.json` | `<lang>.arcade.games['crowns-cargo']` = `{desc, tag}` x 7 |
| `src/site/i18n/arcade-games.json` | `<lang>['crowns-cargo']` = `{intro, howTo[3], features[3]}` x 7 |
| `public/media/arcade/crowns-cargo.jpg` | cover, 1200x630, JPEG up to 110 KB; the lettering clear of the sides, since cards crop it |
| `package.json` | `test:crowns`: unit tests, language tests, then `lang/check.mjs all` |
| `.github/workflows/ci.yml` | the step that runs `test:crowns`, before the build |
| `.dockerignore` | the rule for `dev-*.html` |

Page texts use the words on the buttons of the game in that language (`i18n/`, `translation/GLOSSARY.<lang>.md`). A renamed button, port or number of goods has to be changed there too. No text names or compares another game.

## 4. Edge cases

| Case | What happens |
|---|---|
| Not signed in | saved in the browser; uploaded after signing in |
| Two devices, two languages | the newer upload wins; a save holds ids, never words |
| Save from before the short form | loads as before, is written short at the next change |
| Phone turned while a sheet is open | the sheet stays open; no hint to turn the phone |
| `/playable/crowns-cargo/` opened directly | works |

## 5. Acceptance

1. `typecheck`, `lint`, `validate`, `test:crowns`, `build` end with code 0, and `verify` prints `All passed.` On Windows run them on a copy with LF line ends: `validate` refuses CRLF.
2. In each of the seven languages page and game speak the same language, and the cover shows in the list and under "More games".
3. Language changed during a voyage: same save. Account: a voyage goes up in one language and comes down in another.
4. The best worth appears on the leaderboard; 10,000,001 is refused.
5. Escape in the full frame closes the sheet, then the map, then the frame (`tests/esc.browser.mjs` checks the game's side).
6. 360x740 upright and 740x360: nothing scrolls sideways.
7. `/playable/crowns-cargo/dev-battle.html` and `dev-music.html` answer 404 in a release.
8. `git diff --stat` outside the folders of the game shows only the files of section 3.
