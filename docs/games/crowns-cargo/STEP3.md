# Step 3: across the Atlantic, with a fleet

Read `GDD.md`, `STEP2.md`, `ECONOMY.md`, `BATTLE.md` and `mockups/STYLE.md` first. All rules of `STEP2.md` still hold: originality, honesty of numbers and advice, sizes, saving, file style. Only what follows is new. The findings of the step 2 gate come first; they are listed at the end.

**Goal:** the full loop of the game for one captain: earn, buy more ships, open the Atlantic, trade between two worlds, hunt named pirates, finish Inês' second chapter. About 60 to 90 minutes for a new player.
**Not in step 3:** Asia and Cape Town, other captains, music, other languages, leaderboard, registration on the site.

## World

| Region | Ports | Own goods |
|---|---|---|
| Europe | Lisbon, Seville, London, **Amsterdam, Venice** | wine, salt; olive oil, saffron; wool cloth; **clocks** (also London); **glassware** (Seville only stocks it) |
| Americas | **Havana, Cartagena, Veracruz, Salvador** | **tobacco; emeralds; cocoa; sugar** |

- Amsterdam and Venice open in the first chapter's aftermath, in play and not by a menu.
- The Atlantic needs three things, shown together as a checklist: the end of chapter 1, an Atlantic licence from a governor, and one ocean-going ship (Fluyt, Brigantine, Frigate or Galleon).
- Crossing takes 28 to 40 days. European goods are dear in the Americas, American goods dear in Europe, so both directions pay. Inside the Americas trips are short and pirates are bolder.
- The market shows prices of ports that matter for the voyage at hand, not nine columns.
- American merchants and governors are partners with names and interests. No slavery, no conquest, no plunder of towns; do not pretend that all was well either: one honest line is better than ten cheerful ones.

## Fleet

- Up to four ships, one of them the flagship. Hold, crew costs and fighting strength add up; the slowest ship sets the speed.
- Six types with a clear role each: Caravel (start; quick, small), Pinnace (cheap, fast, few guns), Fluyt (big hold, weak, cheap to run), Brigantine (all-rounder), Frigate (fighter), Galleon (strong and roomy; slow, costly). First numbers by Dev A, tuned by simulation: every type must be the sensible purchase for some purse and plan.
- Shipyard: buy, sell (60 to 70% back), rename, choose the flagship, repair one or all, upgrades per ship.
- A lost battle: the fleet is towed in, half the cargo is gone, coins and ships are never lost.

## Places

- **Tavern:** rumours (true prices or events elsewhere, with a day; some about pirates), and hands for hire: at most two officers at a time out of six (for example a gunner, a carpenter, a purser), each with one plain effect, a wage and a character.
- **Warehouse:** one per port, bought once, holds goods; a second size later. Prices of stored goods are shown in the ledger. Nothing is ever lost there.
- **Moneylender:** borrow up to a limit that grows with worth; a fixed fee shown in coins and a due day; late payment raises the fee once and closes further loans, nothing worse. It must be a real tool for a good opportunity, not a trap: the screen says what the loan will cost before it is taken.
- **Governor:** licences, the story, and jobs: at most three offers per port, each fixed once shown (deliver goods, carry a passenger or letter, hunt a named pirate). An offer is never swapped under the player's eyes, shows its last day and what could stop it, and warns before accepting one that cannot be kept with those already taken. Standing with each port grows with kept jobs and gives better jobs and a small discount.
- **Ledger:** remembered prices with their day, jobs, loans, warehouses, ships.

## Story, chapter 2: "The Estrela's Wake"

Four or five beats across the Americas, each with a playable task, a small choice, and a line worth remembering: the logbook leads to Havana; a cocoa merchant in Veracruz who knew her father; a chart cut in two between Cartagena and Salvador; Rook Tansley returns, not simply as an enemy; and what her father really carried. It ends with an answer about him and a reason to look east. Dev C writes it; no clichés of peoples, no villainous nation.

Three named pirates with bounties, each with a manner of fighting of their own, and written so that the player wants to meet them.

## Battle

- Own side one to four ships, enemies one to three. The player gives orders as before; own ships fire at the chosen target. The flagship's shot is chosen as before; consorts use the same shot. Repair works on the ship that is worst off, or the one the player selects.
- An own ship at 0 hull drops out of the fight; the battle is lost when the flagship drops out or no ship is left. Decide by testing which is clearer, and tell the player.
- Longer than now, but at most 120 seconds. Readable on a phone with all ships.

## Files and owners

| Owner | Files |
|---|---|
| **Dev A** | as in step 2, plus fleet, shipyard, map, market, ledger, licences, save migration from step 2 |
| **Dev B** | as in step 2 (battle, sound) |
| **Dev C** | `data/places.js`, `data/jobs.js`, `data/story2.js`, `sys/places.js`, `sys/jobs.js`, `sys/story2.js`, `screens/tavern.js`, `screens/warehouse.js`, `screens/moneylender.js`, `screens/governor.js`, `i18n/places.en.js`, `i18n/story2.en.js`, `tests/places.test.mjs` |
| **Artist** | `art/`, `scripts/crowns-cargo/art/` |

Order: Dev A first makes the new state, fleet and port data and hands them over (a short `docs/games/crowns-cargo/STATE.md` with the state's fields, the action functions and the hooks for voyage days, arrivals and battle results). Then Dev B and Dev C work on top while Dev A builds screens and economy.

```js
// Battle setup, changed: a list of own ships, the flagship first.
setup.fleet = [{ id, name, sprite, hull, hullMax, sails, sailsMax, guns, repairs }]  // replaces setup.player
setup.effects = { reload: 1, repair: 1, ... }                                        // from officers; 1 = none
onEnd({ ..., fleet: [{ id, hull, sails, repairsUsed, out }] })                       // replaces hull, sails, repairsUsed
```

**Sprites, our side:** `caravel`, `pinnace`, `fluyt`, `brigantine`, `frigate`, `galleon`. **Enemies:** `sloop`, `brig`, `raider`, plus one of the named pirates' own ship if there is time. **Chart ship:** by type of the flagship.

## Gate

PASS when: unit tests pass; simulation: 200 seeds of a sensible and of a suggestion-following player finish chapter 2, nobody gets stuck, no route or ship type makes the rest pointless; saves of step 2 load; a bot plays to the end of chapter 2 in a real browser at three sizes; independent QA has no open blocker or major; a first-time player finishes chapter 2 without a major fault.

## Carried over from the step 2 gate

- **Time must matter, gently.** In chapter 1 days have no weight. Jobs with a last day, loans and moving prices give them weight; never a countdown for the whole game.
- **Guidance loosens.** After the second trip the "Next" line gives the goal, not every purchase. It must still lead any player from any state forward, and always says "sell" before "buy".
- **One truth for prices** in columns, buttons, chart and texts.
- **No single best plan in battle:** boarding, sinking and driving off must each be right for some enemy.
- **Reload never undoes a result** and never gives a second try.
- **Every panel scrolls or fits**, down to 568x320 and 320x568; signs that do not fit become buttons (tablets). No press counts in the first half second after the screen has changed.
- **Portraits** look stiffer than the harbours: more expressions and small signs of life (a blink, a breath) where it is cheap.
