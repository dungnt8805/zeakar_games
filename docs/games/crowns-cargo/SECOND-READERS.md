# Brief for second readers

You read a finished translation of the browser game "Crowns & Cargo" that somebody else has made, against the English, and you make it better. You are the last pair of eyes before players: no native speaker will read it after you.

Read first: `docs/games/crowns-cargo/VOICES.md`, `TRANSLATORS.md` (the translator's brief), `translation/README.md`, `translation/GLOSSARY.<lang>.md`. English source: `scripts/crowns-cargo/lang/base-en/<table>.en.js`; where a key is not there, `public/playable/crowns-cargo/i18n/`. Translation: `public/playable/crowns-cargo/i18n/<table>.<lang>.js`.

1. Read EVERY text of all tables beside its English, not samples: wrong meaning, something left out or added, wrong number, a condition turned round, a false friend, a trap from VOICES.md section 3 not seen. Buttons, numbers, warnings and rules count as much as the stories.
2. Read the stories, sea log and small lines (`story2`, `tale.*`, `sealog`, `voices`, `folk`, `tales`) once WITHOUT the English, aloud in your head, as a demanding reader: what sounds translated, stiff, childish or wrong in tone, address that changes without a reason, captains who sound alike, a joke that is dead.
3. Check the echoes (section 2) and the numbers that must agree (section 5) key by key. For Annika from Veracruz on, section 4 line by line.
4. Grammar, spelling, spacing and punctuation of your language.
5. The glossary holds everywhere: one name, one good, one button, one word.

Repair errors directly in the tables (only your language), and keep the translator's good solutions: you are not writing a second translation out of taste. For a change of a glossary word, change it everywhere and in the glossary. Slots, `|` and keys stay as they are; buttons and signs must fit the room. The name of the game is "Crowns & Cargo" in every language. No outside service gets the texts. Afterwards `node scripts/crowns-cargo/lang/check.mjs <lang> --all`: every remark is repaired or explained.

No commits. Report in English, short: how many texts you changed and why (meaning, tone, grammar, consistency, with the five worst examples: key, before, after), what is still doubtful, your honest judgement of the whole (would a native reader enjoy the stories?), and what you did not read.
