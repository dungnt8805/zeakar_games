# Crowns & Cargo: the state of step 3

For everybody who builds a screen or a rule on top. The code is the truth; `scripts/crowns-cargo/tests/state.test.mjs` checks what stands here.

Three rules: screens never write into `state` themselves; they call an action and then `app.commit()` (which saves). Actions return `null` or `false` and change nothing when something cannot be done. Pure rules (`sys/story2.js`, `jobs.js`, `places.js`) never see the state; `sys/actions.js` and `sys/voyage.js` join the two.

## Fields (version 2)

| Field | Content |
|---|---|
| `v, seed, day, at, coins` | version, uint32, day of the voyage, port, purse |
| `ships[]` | `{id: 's1', type, name, hull, sails, up: {guns, hull, hold}}`, 1 to 4, **the first is the flagship**. `name` null = the text `ship.name` for `s1`, otherwise `ship.usual.<type>` (screens: `shipName(app, ship)` in `screens/kit.js`) |
| `cargo{good}` | `{n, paid}` for the whole fleet |
| `push, seen, news` | prices we moved, notes on prices by port, events we know |
| `quest` | chapter 1. `quest.id === 'done'` = chapter 2 has begun |
| `licence` | the Atlantic licence |
| `story2` | state of `sys/story2.js`, null before chapter 2. `story2.card` = the card that nobody has read yet (`start`, a beat, `end`), or null; `cardHere(state)` also gives the choices that wait in this port, `readCard(state)` puts a card away |
| `jobs[]`, `boards{port}` | jobs taken, boards of `sys/jobs.js` |
| `beaten[]` | pirates with a name who are beaten, by id |
| `officers[]`, `standing{port}` | officer ids (2 at most); 0 to 12 points, missing = 0 |
| `stores{port}`, `loan` | `{size, goods}`; loan of `sys/places.js` or null |
| `heard{port}` | `{turn, list, paid}`: tavern talk, and whether the round was paid |
| `sea` | the voyage from a meeting on, see below; null in port |
| `foughtFleet` | a battle with two or more ships has been fought (`hintFleet`) |
| `course, met, fought, won, trips, profit, intro, ended, endSeen` | as in step 2 |

## What is open (`sys/ports.js`)

- `chapter2(state)`: five European ports, the ship market, all places. `atlantic(state)`: chapter 2 and the licence: also the four American ports, and **every market sells all eleven goods**. A crossing also needs one ocean-going ship; `reach(state)` = ports to which we can sail today.
- `openPorts`, `goodsOn`, `madeIn(port)`, `voyageDays(state, to)` (with pilot), `usualDays(state)(from, to)` (without), `dayCost(state)` (crews and wages), `atlanticPlan(state)` = `{chapter, licence, ship, port, cost, can}` for the checklist.
- `sys/market.js`: `priceAt`, `eventsAhead(state, days)`; usual price = `PRICE[port][good]`. `sys/ship.js`: `hold`, `flag`, `yard`, `buyShip`, `sellShipPlan`, `sellShip`, `makeFlag`, `renameShip`, `repairPlan`, `upgradePlan`.

## Actions for the places (`sys/actions.js`)

All work in the port where we are. `placesOpen(state)` says whether tavern, warehouse, moneylender and boards are open.

| Place | Read | Do |
|---|---|---|
| Governor, licence | `atlanticPlan(state)` | `buyLicence(state)` |
| Governor, story | `storyHere(state)` → `{stage: 'offer' or 'choose' or 'report', face}` or null, `storyStop(state, key)` | `acceptStory(state)`, `chooseStory(state, key)`, `reportStory(state, key)` → gain |
| Governor, board | `offers(state)`, `promised(state, good)` (units that our jobs need), `jobWarnings(state, job)`, `missing(state, job)` in coins, `readyJobs(state)`, `jobPlan(state)` | `acceptJob(state, id, sure)`, `closeJob(state, id)` → `{job, pay}` |
| Tavern | `hands(state)`, `talk(state)` → `{list, more, cost}` | `hireOfficer(state, id)`, `dismissOfficer(state, id)`, `payRound(state)` |
| Warehouse | `storeHere(state)`, `storePlan(state)`, `free(state)` | `enlargeStore(state)` → cost, `putStore(state, good, n)`, `takeStore(state, good, n)` |
| Moneylender | `loans(state)`, `state.loan`, `worth(state)` | `takeLoan(state, sum, term)`, `payLoan(state, amount)` → paid |
| Everywhere | `points(state, port)`, `cargoNow(state)` | |

`offers` and `talk` write the board or the talk into the state the first time they are asked, so commit after opening the sheet. Rumours that are heard go into `state.news` by themselves; from then on chart and market count with them. Selling goes through `trade(state, good, n)` in `sys/quests.js`, never through `sell` alone, because the story counts sales.

## Days and arrival

`land(state, voyage)` in `sys/voyage.js`, always in this order:

1. days and their cost, the new port; 2. `arrived()` of the story; 3. letters and passengers that end here are paid (`ready`, `keep`); 4. jobs that ran out (`lapse`); 5. the loan (`loanOn`); 6. notes and news.

It returns `{cost, short, days, news, kept: [{job, pay}], broken: [job], late}`; `app.last` gets `news` today and the rest with the port screen of step 3. **Goods for a job are handed over by the captain** with `closeJob`, never by themselves. Days ashore (`work`) run steps 4 and 5 too. `sys/days.js` has `daysPass(state)` for any new way to spend days.

## Meetings and battles

`castOff(state, to)` finds who waits: first Kalfas (`meeting2`), then a wanted pirate (`hunted`), then the letter of chapter 1, then chance. The state changes only when `meet()` puts the voyage into `state.sea`; from there every step is saved, and a reload cannot undo a choice.

- `sea.meeting`: `{kind: 'first' | 'pirate' | 'magpie' | 'kalfas' | 'bounty', who, at, enemies, options, flee, pay, seed}`. `options` are the buttons: `fight`, `flee`, `pay`, `turn`, `show`.
- `decide(state, choice)`, and `decide(state, 'end', result)` with the `summary` of the battle. It calls `fought`, `turned`, `show` and `caught` itself.
- `sea.card` for the result screen: as in step 2, and `kind`, `who`, `done` (the named captain is beaten), `bounty` (coins paid at once).
- `harbour(state)` ends the voyage. After a turn, or a try at Kalfas that failed, that is the port where it began (`sea.back`), and the days are those out and back.
- `battleSetup(state, meeting)` gives `fleet`, `effects` (officers, keepsakes of the story, this meeting) and `enemies`. **Enemies of chapter 1 never have `might`**; from chapter 2 on all have it.
- Prizes of chapter 2 stand in `PIRATES.prize` by the enemy's sprite: a sloop pays more when she is boarded, a raider when she is sunk, a brig the same. All times `might`. Bounties of wanted pirates come on top.
- Hull and guns of the ship types come from `SHIP_TYPES` in `data/battle.js`; price, hold, speed and crew stand in `data/ship.js`.
- A ship that drops out comes home with at least 15% hull after a victory. After a defeat every ship has at least 40%, half the cargo is gone, and coins and ships are safe.

## Saves

**Stored short.** `store(state)` writes version 4: `sys/compact.js` packs `seen`, `push`, `boards`, `news` and `jobs` into short texts, without rounding or leaving anything out, and `load` unpacks them. Only these two functions know it; `state.v` stays 2 or 3, and saves of versions 1 to 3 load as before. Reason: four saves share the 64 KB that the site keeps for one player and game (late voyages were 18 to 20 KB each, now under 7). The letters of ports and goods in `compact.js` belong to the saves of players: add at the end, never reorder. Whoever reads a save from the storage uses `load`, not `JSON.parse`.

`load` takes versions 1 and 2. From 1: `ship` becomes `ships[0]` (caravel `s1`), price notes get the goods they lack, the new fields start empty, and a save after the end card starts chapter 2. Damaged parts are dropped one by one; only an impossible core (day, port, coins, quest) gives up the save, which then stays under `save.broken`.

## Advice

`nextStep(state)` is one step that can always be done. In chapter 2 it also looks after the jobs in hand: `next.jobBuy` buys their goods before the hold is full, it never tells us to sell them, and `next.jobSail` leads to a job first when the story's port would make it late. `guided(state)`: up to the third voyage, and during the first task, the text names each good to buy; later it names only the port (`next.load`). `magpieOdds(state)` = `{chance, word}` is the only source for every text about the Magpie's strength. `next.sellShip` (`vars.ship` = id, `vars.type`): the fleet is full, and an ocean-going ship needs room; `spareShip()` in `sys/ship.js` names the ship whose sale costs least. `aim.sale` = the same ship while coins are still missing.

`scripts/crowns-cargo/tests/next.mjs` knows for every step why its button could be disabled. A new kind of step needs a line there: `next.test.mjs` asks from random states (more of them with `NEXT_SEEDS=2000`), and both simulations ask at every step.

What the market says must be true (`tests/truth.test.mjs`):

- `history()` is the past of the town without our own trade; `ourMove()` is what our trade did, shown apart.
- `expected()` looks at every port we can sail to, not only at the two columns. `whyNone()` gives the reason why Most buys nothing; `wages` = it would pay, but the coins are kept for the crew.
- `spare()` = units that no job waits for. Advice and Most sell only these; promised goods need a second press.
- `isSale(step)` decides which button is red.
- The loan: only when its last day lies within the next voyage and ten days, or 20 days (`loanDue`). It costs the same on every day before.
- What pays more than 3% more at the settled next stop stays aboard. A price heard in a tavern stands in `seen[port].told[good] = day`, and every forecast counts with it.
- `awaited()`: from the task in Havana on, one clock is kept for Veracruz; it needs a second press like promised goods. If only that clock is left, "Next" says why we buy (`next.buyKeep`).
- `running(event, day)`: news of an event that has not begun names its first day.
- `late` in `i18n/en.js`: corrected words that main.js lays over all other tables.
- `hush(ms, true)`: a card that is shown once waits while somebody taps, 3 seconds at most; `data-wait` greys its button. `tests/truth.browser.mjs` checks all of this on the screen at six sizes.
- `{flag}` in any text is the name of the ship that leads the fleet.

## Presses

`hush(ms, firm)` in `screens/kit.js`: for a moment no press counts. With `firm` every press starts the moment again; `app.go` uses it for all cards that are shown only once (result, story, end) and for the port after a lost battle.

## Step 4

A voyage without the field `captain` is Inês as in step 3: no advantage, version 2, nothing of this section applies.

| Field (version 3) | Meaning |
|---|---|
| `captain` | `ines`, `thomas`, `annika`, `marco` (`data/captains.js`) |
| `quest.id = 'own'` | first chapter of Thomas, Annika, Marco: their tale leads. `'done'` = chapter 2 and all places are open, as before |
| `asia` | list of open ports of the third world; the first one also puts its goods on every market |
| `water` | fresh water from Table Bay is aboard, for one voyage of 20 days or more |
| `waited` | days that Marco has let go by in this port |

| File | What it is for |
|---|---|
| `sys/captains.js` | advantages: `paceOf`, `termsFor` (Annika's price, Lin's share), `foresees`, `ownDoor` |
| `sys/saves.js` | `createSaves(storage)`: `read`, `write`, `remove`, `all`, `last`, `broken`; one voyage for each captain. The old `save` becomes that of Inês and is deleted only after it was written in its new place |
| `sys/actions.js` | `openAsia(state, ports)`, `waterPlan`, `buyWater` |
| `sys/voyage.js` | `ahead(state, to)` (who waits, for Marco), `waitDay` |
| `sys/ports.js` | `goals` = ports we can plan for, `reach` = ports of the next voyage. Between them lies `stopFor`: every way to Asia calls at Table Bay. A step of "Next" then has `to` = Table Bay and `goal` = the real port |
| `sys/open.js` | `setOut(state)` begins the story of a new captain; `openUp(state)` opens what the story has opened. |
| `sys/guide.js` | "Next" for every kind of task of `sys/story.js`. |

All of this is joined. Annika's voyage is ready too, but she is not in the choice yet: `WAITING` in `data/captains.js` holds her back; an empty list lets her in, and the title then shows four people.

| Later fields | Meaning |
|---|---|
| `losses` | battles lost in a row. From 3 on (`PIRATES.spare`) pirates come on a third of the usual voyages, until we win; the Magpie tires after two tries, and after three a guard ship helps |
| `gone` | names of the last beaten pirate ships: they do not come back (`PIRATES.gone`) |
| `foughtEast` | the first fight with fire pots or hooks is over (`hintAsia`) |
| `ship.spare` | 1 to 4: the usual name of this type is taken, she has another one (`ship.spare.n`) |
| storage `broken.<captain>` | a voyage that could not be read, kept aside |
| storage `settings` | `sound` (all that can be heard), `music` (0, 0.4, 0.7, 1), `calm` |

- **First load** = the bytes of all files that are asked for before the title can be used, on a fresh visit without any press, at 1280x720; the address without `?debug=1`, which loads all screens at once. Limit 1.2 MB. 25 December: 1,159 KB (pictures 762, code 397), at 360x640 1,083 KB. Not in it: what a press loads (the game itself, the music, the first port: about 760 KB more).
- **Never without a way up** (`RESERVE` in `data/world.js`, `sys/quests.js`, from chapter 2 on): `tripTo` compares ports by what the hold earns less the wages; `burden` names the ship to sell when coins and cargo are worth less than 60 days of wages (an ocean-going ship always stays, and two ships while a story asks for a battle or guns); before the East "Next" wants 30 days of wages and 300 coins. `next.sellShip` without `vars.type` is that sale. A hold too full for the goods of a task: `next.sellRoom` in `sys/guide.js`. Tests: `poor.test.mjs`.
- The bar on top shows the date without the year up to 700 px (`dateHtml` in `screens/kit.js`); `bar.browser.mjs` measures the longest figures on seven sizes.
- **No voyage in circles** (`sys/guide.js`, `sys/quests.js`): goods of a `sell` task go to the port of the task that pays most, and only if that counts there; otherwise `tradeStep` alone decides. If no good in the hold earns the wages of the next voyage, the one that loses least is sold here (`next.sellWages`). The first ship is not for sale beside the ocean ship while work or any cargo helps (`onlyFirst`, `next.sellEldest`). `tests/advice.test.mjs` plays all captains to the end: never more than two voyages in a row without a trade.
- **Nagasaki through Lin Shouyi** (`linShut` in `sys/captains.js`): tavern and moneylender are shut, the warehouse too while nothing of ours lies in it. A loan is paid before the way there, or `next.loanAt` leads to the nearest port in time.
- **Table Bay as a stop** (`onward` in `sys/voyage.js`): list, plan and Market count cargo for the port behind the Bay, with the wages of the whole way; goods that the beach pays better for are counted there. The number of the Bay alone stands below, small. "Next" names both ports (`next.onward`).
- **No gap and no bare key on the screen**: `tests/unfilled.mjs` checks every line of "Next" in whole games and puts a guard into every page of the browser tests. `tests/keys.test.mjs` knows all keys that the code puts together: a new one fails until its values stand there. `tests/text.browser.mjs` shows every kind of moment of whole games, for all captains.
- **The task behind Table Bay**: the chart says so in the row and the plan of Table Bay (`map.toward`), also when "Next" sends us to the market first (`storyOnly` in `sys/quests.js`). In the plan every cargo line begins with the port its price belongs to.
- **After a heavy scene** (`graveNow` in `sys/saga.js`, `rest` in `data/tale.*.js`): until we sail the captain does not smile. "Next" shows the step of the story instead of a tip for trade, but only right after the scene, only while the player has done nothing yet, and only when that step can be done with what we have. `shownStep` in `sys/guide.js` decides it: the port and every simulation call this function, never `nextStep` directly (`follow.test.mjs`, `follow.browser.mjs`). With an empty purse no voyage goes out that should lose more than a sale here (`ashore`, same file). Whoever has no coins still gets the usual help (`mayWork`).
- **The voyage counts the pay** of passengers, letters and goods for a job that ends there in time (`withPay` in `sys/voyage.js`, for the chart only; the advice goes on with `plan`). **Market columns**: the port of the course, of Next, or the one that the buttons name most; a button that names another port shows its price in the second column, with the name. **Shipyard**: only what Next means is red; the wages in the head include the officers.
- **After a defeat** the card tells the wages of the tow and what is left (`result.lostWages`), computed with `harbour` on a copy. Below it stands the kind of announced blow that cost most hull, with the share that the hardest single one took, and what would have stopped it (`worst` in the result of `sys/battle.js`, `card.worst`); ordinary gunfire has no line. **Role and home**: `<captain>.role.<choice>` if it exists, `port.home` in the captain's own port (`homeOf`).
- **Market**: "likely a loss" stands in the buying button of every row that needs it (not only under the finger), never beside the goods we own; what was paid is always shown. The colour beside the price compares the price we see with that of 7 days ago, our own trade included. The flag stands on the good that "Next" means, also after the first voyages; only the red button stops then. A task for one good loads all that is still missing if the whole load pays (`gain` in `sys/guide.js`). A rumour never praises a price that this port beats. What came of a meeting stands in the log of the voyage for about five seconds before land is called out (`screens/voyage.js`); "Fast" shortens it. Test for all of this: `tests/firsttime.browser.mjs`.
- **Market order**: goods aboard, then what "Most" would buy by gain, then the rest; fixed for one visit. "Most" names the port it buys for (`market.forTo`). A number before a good goes through `app.low(good, n)`: "1 clock" (`one.*` where the plural differs).
- **Marco's notebook**: `note()` writes today's prices of every port in `reach` whenever it writes those of the port where he is.
- **Poor captains**: with an empty hold there is work ashore as soon as the coins pay fewer than 12 days of wages (`tooPoor` in `sys/quests.js`); a task that only counts guns no longer keeps a second ship that the purse cannot feed; nobody is sent over the ocean with nothing aboard and wages he cannot pay.
- **End of chapter 1** has its card for every captain (`endSeen` is set to false by `openUp`; text `end1.other`).
- **Log**: the 12 general lines come in turn, `folk.usual` in the save.
- **Great fairs** (`FAIR` in `data/world.js`, `fairIn` in `sys/market.js`): every 80 days one port of Europe pays as in a shortage for one good of America and one of Asia, for 28 days. Whoever has the licence hears of it up to 90 days before. That is the reason to come home, and to keep goods in a warehouse. They are events with `fair: true`, so forecast, chart, "Next" and logbook know them.
- **Pictures of ships:** `shipArt(state, ship)` in `sys/ship.js`. The types in the save keep their names. A caravel flies the colours of her captain; pinnaces look alike, also the first ships of Thomas and Marco.
- **Late loading:** the title loads `main.js` and what it shows. `app.prepare(captain, then)` brings `screens/game.js` (all other screens, their style sheets, the words behind the title and the story of this captain) when a voyage begins or goes on; nothing is saved before it has arrived. If a file is missing, `failed()` of `index.html` tells the player (`tests/late.browser.mjs`). The music comes with the first press. With `?debug=1` everything is there before `window.cc`.
- **Too weak:** `tooWeak(state, to)` in `sys/voyage.js`; the chart then advises a second ship or guns.
- **Waiting:** `waitCost(state)`, `waitDay(state)`; the button stands on the chart, for Marco only.
- **Share:** `giveShare` in `sys/share.js`, called by `trade()`; `done.given` = coins that went to the purse.
- **Lines that vary:** `turns(app, key, count)` in `screens/port.js` takes `key`, `key.2` and so on; for the other captains `key.2~thomas`. Where a captain has only one line, it comes every third time.
