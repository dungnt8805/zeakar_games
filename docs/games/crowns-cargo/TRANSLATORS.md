# Brief for translators

You translate the whole browser game "Crowns & Cargo" from English into ONE language. It is an original trading and story game set in 1650: ports, prices, small sea battles, four captains with a story each. You are a literary translator and a careful interface writer in one person, writing for adult players of today in your language, and the result must read as if it had been written in it.

Read first, in this order: `docs/games/crowns-cargo/VOICES.md` (who speaks and how, echoes, traps, numbers that must agree), `docs/games/crowns-cargo/STEP5.md` section 1, `docs/games/crowns-cargo/translation/README.md` (format of the tables, room of buttons and signs). The sheets `translation/<table>.md` show for each key where it stands, who speaks to whom and the room it has. The English source is `scripts/crowns-cargo/lang/base-en/<table>.en.js` (`en.js` is table `main`): this copy does not change while you work.

What you write (only these files):
- `scripts/crowns-cargo/lang/names.<lang>.json` from `names.template.json`
- `docs/games/crowns-cargo/translation/GLOSSARY.<lang>.md`: names, goods, ship types, battle words (Round, Chain, Grape, Repair, Board, Retreat, Resolve), Standing, hold; terms of address for every pair in VOICES.md section 1 and for each captain to the player; the sentence style of each captain; how you solved each trap and echo. The second reader needs it.
- `public/playable/crowns-cargo/i18n/<table>.<lang>.js` for all 17 tables except `marks`. The game does not load them yet. Touch no English file, no code, no other language.

Order: 1. names and glossary, with `port.*`, `good.*`, `low.*`, `ship.*`, `gov.*`, `foe.*`, `sign.*`. 2. The stories: `story2`, `tale.move`, `tale.hale`, `tale.bellini`, `tale.dewit`, `tale.dewit.turn`, `sealog`, `voices`, `captains`, `folk`, `tales`. 3. The rest: `main`, `places`, `battle`, `battle-asia`, `deeds`.

How:
- Meaning first, then voice, then length. Every sentence is written by you, not by a script or an outside service. No outside service of any kind gets the texts.
- Slots `{x}`, `|` and keys exactly as in English. Buttons and signs must fit the room given; sentences at most about a third wider than the English.
- Search all keys of an echo together before you translate the first one. Same name, same good, same button: the same word everywhere, also inside sentences ("press Repair").
- Humour is rebuilt, not explained. Nothing is added, softened or left out. For Annika from Veracruz on, VOICES.md section 4 is binding.
- Avoid real brand names and quotations; keep the facts and the year 1650.
- Write big tables in parts and save often. Run `node scripts/crowns-cargo/lang/check.mjs <lang>` after each table, at the end with `--all`; 0 errors, and look at every remark.
- At the end read your four stories once from beginning to end as a reader, without the English, and repair what sounds translated.
- If the English is wrong or impossible, do not repair it in your language: list it in the report.

No commits, no browser needed, nothing outside the files above. Report in English, short: result of the checker, number of texts, the ten decisions a native speaker should look at first, problems in the English (key and proposal), what you are unsure about. Say honestly what you did not reread.
