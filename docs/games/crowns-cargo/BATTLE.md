# The sea battle

Rules: `sys/battle.js` (pure, 20 ticks a second). Every number: `data/battle.js`. Picture and orders: `screens/battle.js`. Test page: `dev-battle.html`.

## How a fight works

- **Volleys.** Half of a ship's guns fire at a time, every 4.2 s with whole sails and up to 60% slower without. A fixed share hits (80%), so bad luck never wastes a volley.
- **Round** breaks the hull and silences her guns one by one (35% are left at the end). **Chain** tears the sails: she loads slower, cannot ram or flee at 25 or less, and is easier to hit (up to +25%). **Grape** lowers Resolve: at 35 or less (the black mark) she can be boarded, at 0 she gives up. Resolve is never higher than 100 minus 0.8 for each percent of hull lost.
- **Sink or board.** Boarding is quicker and brings the prize, but costs hull: 3, and up to 4 for each point of crew, less when they have less heart. The price stands on the button. Sinking costs nothing and frightens the others (Resolve −18).
- **The last one alone** loses 12 Resolve at once and never has more than 72 again, so a won battle does not drag on.
- **Plans.** Every 9 to 12 s one enemy tries something, never two at once: a **broadside** or **boarders** (Grape), a **ramming run** or a **flight** (Chain), **mending** (Round). Two hits of the right shot break it; a fleet needs 40% of its sure hits.
- **Fair warning.** The bar lasts as long as the player needs: 1.9 s to read and press, the next volleys, their flight, and 0.5 s (fleet 1 s). In a fleet, a shot aimed within the reading time is always in time. A glowing shot also aims at the ship that gave the warning; the old target and the old shot come back afterwards, unless the player chooses for himself. In 300 simulated battles per plan this wins against the pair 11 to 21 points more often than leaving the answer loaded, and saves 4 to 11 s. Only who fires nothing but Round at the Magpie is better off with Grape left in (79% against 68%). An ignored blow says what it cost and which shot would have stopped it.
- **Orders.** Repair: 3.6 s, +22% hull, +15% sails; it mends the ship that is worst off, from her own timber, and only her guns are silent. Retreat: 5 s, more with torn sails, less when theirs are torn.
- **Always an end.** From 55 s every hit does 7% more each second, and at 88 s both break off. Fleets, three enemies and named pirates: 82 s and 118 s.

## The fleet: who stands in front?

This is the one new decision. It needs no new button: tap a ship or her card (key F). The ship in front takes 86% of the volleys and **every** announced blow, hits with 80% and does the boarding. Ships behind hit with 58% and are harder to hit. Changing places takes 1.4 to 3.6 s, and she does not load on the way. When a blow can no longer be stopped, the banner names a sound ship that can still take her place in time.

A ship without hull sails clear. The battle is lost only when no ship is left. Losing it with the flagship was rejected: the best play would be to hide her.

| Ship | Hull, guns (proposal) | Role in battle |
|---|---|---|
| Caravel | 100, 6 | no strengths, no weaknesses |
| Pinnace | 75, 4 | loads 28% faster, dodges nearly half of the volleys in front, but not a heavy blow; quick to change places |
| Fluyt | 130, 4 | takes 20% more damage; keep her behind |
| Brigantine | 150, 10 | hits as well from behind |
| Frigate | 185, 16 | takes 32% less in front |
| Galleon | 270, 16 | takes 15% less anywhere; slow to change places |

**Named pirates** (`manner`): *rammer* (Chain), *boarder* (Grape; her boarders silence a ship for 4 s), *mender* (Round). Their plans come 38% sooner. **`might`** makes an enemy stronger (hull × might, damage × might^0.85); `mightFor(fleet, enemies, hard)` gives a fair value.

## Measured (won, mean seconds, hull lost)

One caravel, 6 guns, hull 100, 120 battles each. All these answer warnings, except *passive* and *only Grape*.

| Fight | Passive | Sensible | Round, then Grape | Chain, then Round | Only Grape |
|---|---|---|---|---|---|
| First (sloop 1) | 100%, 34, 30% | 100%, 30, 20% | 100%, 31, 20% | 100%, 40, 19% | 100%, 27, 38% |
| Sloop 2 | 100%, 32, 37% | 100%, 31, 23% | 100%, 31, 23% | 100%, 38, 21% | 100%, 32, 42% |
| Brig 2 | 100%, 37, 51% | 100%, 39, 29% | 100%, 42, 30% | 100%, 46, 22% | 100%, 43, 41% |
| Brig and sloop | 26%, 39, 97% | 100%, 53, 50% | 99%, 55, 52% | 100%, 64, 55% | 44%, 43, 86% |
| Magpie (3), sloop | 1%, 25, 100% | 46%, 46, 84% | 32%, 47, 87% | 17%, 51, 96% | 0%, 26, 100% |

The quickest plan against a brig: *Rotten timbers* Round, *Raw crew* Grape, *Stubborn crew* Round, *Quick gunners* Chain, then Grape. Sinking a brig costs 19% of our hull, boarding 30%; against a pair the difference is small (49 and 52%).

The Magpie must give a reason to upgrade. Won by the captain in `sys/odds.js` (400 battles), and by one who only watches:

| Guns, hull | 6, 100 | 8, 100 | 6, 130 | 10, 100 | 8, 130 | 10, 130 |
|---|---|---|---|---|---|---|
| Answers warnings | 37% | 86% | 91% | 96% | 100% | 100% |
| Only watches | 0% | 18% | 14% | 33% | 69% | 96% |

So a pair hits with 1.1 (`PACK.damage`). Enemies whose strength was set with `might` keep 0.95 (`PACK.mighty`). The Magpie and her escort must therefore be given without `might`.

Fleets of about equal worth against the same enemies, 30 battles each. *Person*: slow, misses every third warning, never changes the front. *Front wrong*: the weakest in front.

| Fleet | Passive | Person | Sensible | Front wrong | Only Grape |
|---|---|---|---|---|---|
| Two caravels | 13% | 97%, 63, 67% | 100%, 58, 54% | 100%, 62, 58% | 33% |
| Fluyt, pinnace | 10% | 97%, 68, 74% | 100%, 67, 54% | 100%, 69, 43% | 63% |
| Frigate, brigantine | 93% | 100%, 43, 38% | 100%, 45, 32% | 100%, 54, 51% | 97% |
| Frigate, fluyt | 20% | 93%, 67, 55% | 100%, 66, 48% | 100%, 71, 66% | 60% |
| Galleon, pinnace | 43% | 100%, 57, 46% | 100%, 60, 42% | 100%, 67, 42% | 70% |
| Two galleons | 17% | 87%, 89, 73% | 100%, 88, 54% | 97%, 91, 64% | 30% |
| Frigate, 2 fluyts, brigantine | 37% | 93%, 73, 52% | 100%, 73, 46% | 100%, 81, 66% | 47% |
| Four brigantines | 93% | 100%, 54, 43% | 100%, 53, 38% | 100%, 56, 41% | 57% |

Longest fight of all: 118 s. Named pirates against frigate and brigantine: passive 0 to 7%, sensible 100% in 43 to 66 s with 22 to 30% lost, ignoring warnings 30%, 100% (76% lost) and 30%.

Retreat, against enemies 1.6 times too strong (frigate and fluyt): who stays loses 50% of the battles, who leaves at 30% hull loses 20%, but wins 7% instead of 45%.

Strength of the bounties (`hard` for `mightFor`), chosen so that a slow player wins 87 to 100% and one who ignores warnings mostly loses: Flett 1.4, Martis 1.2, Kalfas 1.2. Martis and Kalfas should not go above 1.3: the fights would then end at 118 s without a winner.

## The Asian seas

Data: `data/battle-asia.js`. The simple battles of the first two chapters do not use any of it.

| Manner | Plan | Answer | Without the answer |
|---|---|---|---|
| `burner` | fire pots | the Repair button, which reads "Douse" now: 1.8 s, no timber, also while a ship changes places | hull and sails burn, at most 32% of the hull |
| `grappler` | hooks | another ship to the front | hull, sails, crew, 5 s without guns, at most 38% of the hull |

- One single ship in European waters meets pirates that are at most 1.25 times a fair fight (`PIRATES.odds.alone` in `data/ship.js`), so that a slow player wins there too.
- `mends` on one enemy: she mends so many times as much as others when Round does not stop her. The Good Account has 1.8, so nobody beats her who never answers a warning.
- A grappler that meets one ship alone rams instead (answer: Chain). `answer(b)` returns `{shot}` or `{order: 'repair' | 'front', ship}`.
- Setup fields: `hintAsia` (the two lessons), `fleet[].art` (another picture, for example `caravel-hale`; the rules only know `sprite`).
- Ordinary pirates: `asianPirates(fleet, dice, effects, floor)` in `sys/battle-fit.js`. It draws a group from `SEA_ASIA`, draws the odds the fight should have, and looks for the strength that gives them. The odds against a junk or a grab are played by four captains, two of them slow, so that the number is true for a person as well.
- Marco: `intelOf(setup)` and `intelText(one, t)` in `sys/battle-intel.js`. Give it the setup with the seed of the coming battle: the seed decides what is special about a ship.

## Sound

- One audio context, owned by `fx/audio.js`; `fx/music.js` uses it. The first press starts both.
- `fx/listen.js` decides which piece belongs to which screen and where the music steps back.
- Easy to change: `VOLUME` in `fx/audio.js` (single effects), `LOUD` in `fx/music.js` (single pieces), `HUSH` (under text), `ROOM` (length of the echo). Listen on `dev-music.html`.
- Layers that are silent, and music that is off, are not computed.

## Checks

`node --test scripts/crowns-cargo/tests/battle.test.mjs scripts/crowns-cargo/tests/battle.fleet.test.mjs` (rules, fairness, balance). `battle.bots.mjs` and `battle.fleets.mjs` print the long tables. `battle.browser.mjs [folder] [filter]` plays with mouse and touch in Chrome (about 25 minutes; filters: `fleet-`, `answer`, `cost`, `fleet`, `plates`, `1280-`, `360-`, `740-`).
