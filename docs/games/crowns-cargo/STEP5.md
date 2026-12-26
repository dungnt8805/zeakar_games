# Step 5: seven languages, the site, the last check

Order: step 4 must have passed its gate before a file that the game loads is changed for step 5. Until then: new files, scripts and a rehearsed switch. English is the source; its texts are frozen with the build that passes step 4.

## 1. Languages

`en`, `vi`, `zh` (`zh-Hans`), `fr`, `th`, `ja`, `ko`, from `?lang=`, anything else is `en`. No menu for it in the game. A save works in every language (it holds ids, never words).

- One table per area and language: `i18n/<area>.<lang>.js`, same keys as `<area>.en.js`. Only the chosen language is loaded, at the same moments as English now; a missing key falls back to English, never to a bare key. First load stays at 1.5 MB or less.
- No sentence is put together in code. Names of goods, ports, ships and people stand in one glossary per language and are used exactly like that everywhere.
- Fonts: what the device has, no download; a list per language that suits the look of the game. Line height for Thai and Vietnamese (marks above and below), line breaks for zh, ja, th, no letter-spacing or false italics for zh, ja, ko, th.
- Numbers, dates and plurals through `Intl` in that language. Years stay 1650 in every language (th: no Buddhist year, ja: no era).
- The page shows the error card in the right language even when the tables could not be loaded.

**Voice before word.** The stories are the best part of the game. A translator writes what the person would say in that language; jokes are rebuilt, not explained. The four captains must be told apart in every language (Inês warm and wry, Thomas short and dutiful, Annika dry and exact, Marco delighted). In Annika's story from Veracruz on: plain words, no softening, no pathos, no jokes where the English has none; people are "enslaved people", never goods, and "312" and the names stay as they are.
Terms of address are fixed once per language (vi: cách xưng hô của từng cặp nhân vật; ja, ko, th: level of politeness; fr: vous, tu only for Gerrit and family). Names of people and ships in Latin letters for vi and fr, in the usual transcription for zh, ja, ko, th, one table for all.

**Checks:** same keys, same slots, no empty text, length limits for buttons and signs, glossary used, no English left; every screen at 1280x720, 740x360 and 360x640 in all seven languages without cut or overlapping text; a second reader per language who has not translated it reads all of it against the English and reports errors of meaning, tone and grammar. No native speaker checks it: we say so.

## 2. The site

Page `/play/crowns-cargo/` in seven languages, category `arcade`, like Haggle Harbor (see `docs/games/haggle-harbor/features/site-integration/design.md` for the files): `arcade.ts`, `leaderboards.ts` (`milaan.crownsCargo.best`), `messages.json`, `arcade-games.json`, cover 1200x630 JPEG up to 110 KB, test script and CI step. The game runs in the site's iframe (no `alert`, `confirm`, `prompt`; Esc closes our own sheet first). Every key under `milaan.crownsCargo.` is synchronised to the account: no debug or temporary keys there, and four saves must stay within the site's limit. No development pages (`dev-*.html`) in the release.
The Next.js version of this repo has breaking changes: read `node_modules/next/dist/docs/` before touching site code.

## 3. Gate

PASS when: step 4 passed; all checks above; unit tests; one captain played to the end in a language other than English and the first chapter in each of the others; `typecheck`, `lint`, `validate`, `build`, `verify` pass; the game works inside the page, signed in and out; art and texts are original; independent QA has no open blocker or major. Then the client plays it, on a phone too. **Commit, push and release only when the client says so.**
