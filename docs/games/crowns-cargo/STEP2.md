# Step 2: the first playable

Read `GDD.md` and `mockups/STYLE.md` first. The approved look is `mockups/`. The game is original: only the genre is shared with existing sea-trading games; never look up or imitate their content.

**Goal:** about 15 minutes that show whether trading, sailing and fighting are fun. Three ports, one captain, one ship, one short story, battles against one or two pirates.
**Not in step 2:** second ship, warehouse, moneylender, tavern, other ports, other captains, other languages, music, leaderboard, registration on the site. Their signs are visible in port but dull, with "Opens later".

## Player's path

1. Title (New voyage, Continue) → Lisbon. Inês says one or two lines. First purchase within 1 minute, first profitable sale within 3.
2. Quest 1, "A cargo of her own": sell wine in London at a profit. Reward: coins, and the first clue about her father's ship, the *Estrela*.
3. Quest 2, "Letters for Seville": carry a sealed letter from London to Seville. On the way the first pirate meeting is certain, and winnable by a beginner with the starting ship.
4. Quest 3, "The Magpie": the pirate captain Rook Tansley of the *Magpie* carried off the Estrela's logbook. Fight the *Magpie* and one escort. The player should want one or two upgrades first; the game says so.
5. End card: the logbook points across the Atlantic. "To be continued", with days, coins and battles won. After that the player may go on trading.

Quests are given and paid by the Governor. Losing never ends the game: the ship is towed to the nearest port, half of the cargo is gone, coins are safe, hull is patched to 40%. A quest battle can be tried again.

## Rules, first numbers (change them by simulation, and write down what and why)

- Start: 14 May 1650, 400 coins, a Caravel named *Boa Viagem*: hull 100, sails 100, 6 guns, hold 40, speed 1. All hold units are equal.
- Days: Lisbon–Seville 3, Lisbon–London 9, Seville–London 11. Running costs 3 coins a day, never below 0 coins.
- Goods and makers: wine, salt (Lisbon); olive oil, saffron (Seville); wool cloth, clocks (London); glassware is stocked in Seville at a middling price. A port sells its own goods cheap; every port buys everything.
- Prices drift a little each day around a base, by a seeded random stream (never `Math.random`), move against the player as they trade, and recover over days. Buying and at once selling in the same port always loses a little. From time to time an event moves one price a lot and is told in port.
- A normal full trip earns 25 to 60% on the money invested at the start. No trade loop may beat the rest so clearly that one is always right.
- Meeting pirates: chance per trip shown on the map as Risk. Choice: Fight, Flee (chance shown, better with intact sails), or Pay (price shown).
- Shipyard: Repair; three upgrades with two levels each: Guns, Hull, Hold.

## Battle (real time, can be paused)

- The player's ship against one or two pirates. Shorter than 90 seconds, usually 30 to 60.
- Guns reload by themselves and fire at the chosen target with the chosen shot. The player's decisions: which target, which shot, when to Repair, Board or Retreat. A player who only watches loses more hull than one who chooses, but wins the first battle.
- Round shot hurts the hull. Chain shot tears sails: a ship with torn sails reloads slower, cannot flee, and is easier to leave behind. Grape shot thins the crew's will to fight ("Resolve"); at low Resolve the ship can be boarded, which ends its fight and brings the most cargo.
- Repair stops our guns for a few seconds and gives back some hull; limited uses. Retreat takes a few seconds and depends on sails.
- Enemies show what they are about to do (a broadside, a ramming run, fleeing) in time to answer it, and every warning asks only for something the player can do at that moment.
- Pause works at any time; target and shot can be changed while paused.

## Files and owners

Everything under `public/playable/crowns-cargo/`. Plain ES modules, no libraries, no build, no network requests. Tabs or two spaces, but one style per file; JSDoc types where they help. Text is English only, all of it through `t(key, vars)`, so that translation needs no code change.

| Owner | Files |
|---|---|
| **Dev A** | `index.html`, `main.js`, `css/base.css`, `core/`, `data/` except `battle.js`, `sys/` except `battle.js`, `screens/` except `battle.js`, `i18n/en.js`, `tests/trade.test.mjs`, `tests/sim.mjs` |
| **Dev B** | `sys/battle.js`, `data/battle.js`, `screens/battle.js`, `css/battle.css`, `i18n/battle.en.js`, `fx/audio.js`, `tests/battle.test.mjs`, `dev-battle.html` (stand-alone test page) |
| **Artist** | `art/`, and the drawing tool, which moves to `scripts/crowns-cargo/art/` |

Tests live in `scripts/crowns-cargo/tests/` (not served). Nobody edits another owner's file; ask the owner or the coordinator.

## Contracts between the owners

```js
// i18n: main.js merges the two tables. Vars are written {name}.
export default { 'battle.pause': 'Pause' };

// fx/audio.js (Dev B). Silent until the first press; never throws.
export const audio = { play(name), setMuted(bool), unlock() };
// names: press, coin, buy, sell, cannon, hit, splash, sail, bell, win, lose, warn, page

// screens/battle.js (Dev B). Owns everything inside root until onEnd, then removes it all.
export function openBattle(root, { setup, t, audio, reducedMotion, onEnd }) // → { destroy() }
setup = {
  seed,                                   // uint32
  player: { nameKey, sprite: 'caravel', hull, hullMax, sails, sailsMax, guns, repairs },
  enemies: [{ id, nameKey, sprite: 'sloop' | 'brig', level }],  // 1 or 2
  hintFirst: bool,                        // first battle: explain each choice once
}
onEnd({ outcome: 'won' | 'lost' | 'retreated', hull, sails, repairsUsed, sunk: [id], boarded: [id], seconds })
// Dev A turns the outcome into coins and cargo, and shows the result card.

// sys/battle.js (Dev B), pure and deterministic, 20 ticks a second:
createBattle(setup), command(battle, { kind, id }), step(battle), summary(battle)
```

Until Dev B is ready, Dev A uses a stub that returns a result. Dev B starts on `dev-battle.html`.

**Art** (`art/`, WebP). From the mockups, same names. New: `port-lisbon`, `port-seville`, `port-london`, each `-wide` and `-tall`; `ines` revised; `caravel` (battle, our side), `salt` icon and other missing icons in `icons`; `sheets.js` with the sign positions of each port; `fleet.js` as before; `cover.jpg` 1200x630. Until they exist, use the mockup pictures.

## Quality

- Works at 1280x720 with a mouse, 360x640 with touch, and 740x360 (phone held sideways). Targets at least 44 px, text at least 14 px, contrast at least 4.5:1, no sideways scrolling, keyboard focus visible, `prefers-reduced-motion` respected.
- Saves after every change in port, key `milaan.crownsCargo.save`, with a version number. A reload during a voyage returns to the last port. A broken save never locks the player out.
- Always one clear next step on screen: what to do and where.
- First load at most 1.5 MB, 6 MB in all; battle art loads during the voyage.
- Debug only with `?debug=1`: state, seed, jump to a battle. It never touches the normal save.

## Gate

PASS when: unit tests pass; the simulation reaches the end card with 200 seeds and never gets stuck; a bot plays the whole path in a real browser at the three sizes without an error; a first-time player finds no major fault. Then the client plays it.
