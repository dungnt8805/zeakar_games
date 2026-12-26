# Step 4: Asia, four captains, music

Read `GDD.md`, `STEP3.md`, `STATE.md`, `ECONOMY.md`, `BATTLE.md` and `mockups/STYLE.md` first. All earlier rules hold: originality (only the genre is shared with existing sea-trading games; never look up or imitate their content), honest numbers and advice, a reload undoes nothing, no dead end, every panel scrolls or fits, no costly press under the finger that just pressed. Only what follows is new.

**Goal:** the whole game. Four captains, each with a beginning, a middle and an end of their own, three worlds, music. Then free trade for whoever wants to go on.
**Not in step 4:** translations, registration on the site, leaderboard, real phones (step 5).

## World

| Region | Ports | Own goods |
|---|---|---|
| On the way | **Table Bay** | none: fresh water, repair, a few neighbours to trade with |
| Asia | **Goa, Malacca, Macau, Nagasaki** | **pepper; nutmeg; tea, silk; porcelain, copperware** (first proposal; one good may have two homes) |

- Asia is the last reward: the longest voyages, the dearest cargo, the boldest pirates. Asian goods are dear in Europe and in the Americas; silver-poor Europe has less to offer than the player expects, so the third corner of the triangle matters. The chart must make a voyage through Table Bay feel like an expedition, but not like waiting.
- Opening Asia needs a deed and not only a price. Different captains may get there in different ways.
- Around 1650 Goa and Macau were Portuguese, Malacca Dutch since 1641, and Japan admitted no Portuguese ship and hardly any other: Nagasaki traded through the Dutch and the Chinese merchants there. Use that: it is a better story than an open harbour. In 1650 no town stood at Table Bay; the Khoekhoe who lived there were herders and traders with a will and a price of their own.
- Merchants and officials of Asia are equal partners with names, humour and interests. No clichés, no broken English, no mystic East. No slave trade, no conquest. One honest line where honesty is due.

## Captains

| Captain | From | Advantage | Story |
|---|---|---|---|
| Inês Duarte | Lisbon | ships 10% faster | chapter 3, "Your Move": her father, Goa and beyond, and an ending that is earned |
| Thomas Hale | London | guns 10% stronger | clearing his name after the navy dismissed him |
| Annika de Wit | Amsterdam | buys 4% cheaper | paying the debt to keep the family's shipping house |
| Marco Bellini | Venice | sees the price at the next port, and the enemy's kind before a meeting | drawing the whole chart of the world |

- Every captain starts at home with an own small ship, an own first chapter (three tasks, about 12 minutes, teaching the same things in another order and tone) and five to seven beats across the three worlds. All four can be chosen from the start; Inês is recommended for the first game.
- Each story needs a voice of its own (they must be told apart from one line without a name), an own question that pulls the player on, choices with visible consequences, and a last card worth the way there. The captains know of each other: the others appear in the taverns or harbours as people, never as a duty.
- Shared: ports, officers, wanted pirates, places. Governors speak differently to different captains, at least in their first line.
- Each captain has an own save. The title shows all four with their progress.
- The length of one campaign is 2 to 3 hours. The second captain must feel different from the first in the way one plays, not only in the text.

## After the story

Free trade goes on in the same save, with a worth in coins as score, and a small list of deeds (for example every port visited, all wanted pirates, the dearest single cargo). No daily duties, no nagging.

## Music and sound

Own compositions, made in code with Web Audio (no files, no quotations of existing tunes): title, Europe, Americas, Asia, battle, and a short phrase for victory, loss and the end of a chapter. Regions differ in mood, tempo and instruments, without imitating "ethnic" clichés. At least two minutes before a piece repeats noticeably. Quiet under text, soft changes between places, separate settings for music and effects, silent in a hidden page, no sound before the first press, light on the processor.

## Files and owners

| Owner | Files |
|---|---|
| **Dev A** | world, ships, economy, chart, title with four captains, saves, free trade, putting the build together |
| **Dev B** | `fx/music.js`, sound, battle (Asian enemies, advantages of the captains) |
| **Dev C** | stories, people, Asian places, `docs/games/crowns-cargo/STORIES.md`; one shared story engine, so that a story is data and text |
| **Artist** | `art/`, `scripts/crowns-cargo/art/` |

**Until step 3 has been frozen, nobody of step 4 changes a file that the game loads.** New files only.

**Size:** art up to 14 MB in all, each port and captain loaded only when needed; first load still at most 1.5 MB. (The 6 MB of the first plan were for a smaller world.)

## Gate

PASS when: unit tests pass; simulation: every captain finishes the story from 200 seeds (sensible, and following the advice), nobody gets stuck, no captain, route or ship makes the rest pointless; saves of steps 2 and 3 load; a bot plays each captain to the end in a real browser, all three sizes covered; independent QA has no open blocker or major; first-time players finish the first chapter of each captain, and one plays a whole campaign, without a major fault.
