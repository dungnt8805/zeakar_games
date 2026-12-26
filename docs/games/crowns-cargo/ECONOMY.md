# The economy

Numbers: `data/world.js` (goods, ports, routes), `data/ship.js` (ship, pirates), `data/quests.js` (tasks). The battle has its own page, BATTLE.md. Check: `node scripts/crowns-cargo/tests/sim.mjs 200`.

## Goods

Middle price per unit in coins. *Push* is how much one unit bought or sold moves the price.

| Good | Lisbon | Seville | London | Push | Role |
|---|---|---|---|---|---|
| Wine | **14** | 21 | 28 | 0.95% | The first cargo: middle price in London is double, fills the hold |
| Salt | **9** | 14 | 17 | 0.7% | For a thin purse |
| Olive oil | 20 | **13** | 27 | 1% | The way back from Seville |
| Saffron | 96 | **70** | 116 | 3.4% | Dear, few units |
| Wool cloth | 55 | 57 | **37** | 1.8% | The way back from London |
| Clocks | 146 | 142 | **98** | 4.8% | Dear, the price falls quickly |
| Glassware | 66 | **46** | 70 | 2.7% | From Venice, cheapest in Seville |

- **Wages stay in the purse:** advice and "Most" never spend the coins that the crew needs for the way.
- **Push:** a dear good must not fill the hold alone, so the best cargo is a mix.
- **Back to normal** after about 13 days (two thirds): repeating one route pays less, but it is never closed.
- **Spread 3.5%** each way: buying and selling at once always loses a little.
- **Drift at most 13%**, **events x1.5 or x0.68** for 18 to 25 days, from day 14, with news in the other ports: a longer trip can still catch one.

- **One number for another port:** the market columns, "Most", "no gain seen" and the chart all use the same forecast: what one more unit should fetch there when we arrive, from the last price seen, the news and our own trades.

## Sea and ship

| | Days | Pirates |
|---|---|---|
| Lisbon to Seville | 3 | 8% |
| Lisbon to London | 9 | 18% |
| Seville to London | 11 | 24% |
| Hunt for the Magpie, ends in Seville | 4 | certain |

- **Start:** 400 coins; the crew costs 3 a day. At the start 400 coins buy about 24 wine of the 40 the hold takes: the price climbs with every unit, so a full hold is the second goal.
- **Upgrades:** guns 520 and 760, hull 460 and 680, hold 380 and 620. The first of guns and hull together cost 980, four to five trips of profit (about 206 each) less the starting purse and rewards, so the last task is prepared by trade.
- **Repair:** hull 1 coin a point, sails 0.6. A thin purse mends a part.
- **Pay** 13% of coins and cargo (first meeting 9%, at least 25). **Flee** works 80% with whole sails, 30% without.
- **Defeat:** half of the cargo is lost, never coins; the ship comes back with at least 40% hull.
- **Harbour work:** below 60 coins of worth, 4 days bring the purse to 140. No dead end.
- **Tasks** pay 60, 100 and 600. The early ones are small, so that profit comes from trade.
- **Enemies:** level 1 only at the first meeting, level 2 for ordinary pirates. The Magpie is always a brig of level 3 with a sloop of level 2. The sloop stays away only when she was really sunk or boarded. The task counts only if the Magpie herself was sunk or boarded.
- **Quiet voyages:** the letter brings its own certain meeting. Without the letter, ordinary pirates begin after five voyages.
- **Advice for the hunt:** as soon as the odds that the chart shows reach 8 in 10 with a whole ship (`MAGPIE.good`). They are the odds of captains on their first hunt (`FIRST` in `sys/odds.js`): about 1 in 10 without an upgrade, 6 to 7 in 10 with one, 9 in 10 with two, and good without any when the Magpie sails alone. A defeat asks for no further upgrade. 90 coins stay in the purse for cargo.
- **A larger hold** is advised when the purse pays for it and can still fill it with goods that gain at least 15%.

## Measured (chapter 1, 200 seeds, final battle rules of step 3)

| Player | End card | Trips 10/50/90% | Days | Return a trip 10/50/90% | Battles lost | Magpie, first try |
|---|---|---|---|---|---|---|
| Sensible | 200 | 5 / 5 / 8 | 42 | 7 / 35 / 72% | 1% | 97% |
| Follows every suggestion | 200 | 3 / 5 / 6 | 44 | 7 / 47 / 100% | 0% | 100% |
| The same, only watches battles | 200 | 5 / 6 / 13 | 45 | 8 / 45 / 89% | 12% | 65% |
| Greedy, upgrades only after two lost hunts | 200 | 13 / 21 / 29 | 146 | 0 / 30 / 73% | 29% | 8% |
| Loses every battle, 25 trips | 0 | - | - | 0 / 47 / 102% | 100% | 0% |

- **Stuck runs:** 0 in all groups. Lowest worth in the story 60 coins; harbour work helps below 60.
- **"Next" followed literally** from 780 strange beginnings (a hold full of each good, 150 random acts, steps of 1, 5 or 10): every run reaches the end card.
- **First trip:** sensible 56%, worst case 26%; following suggestions 45%, worst 20%.
- **Honest chart:** expected 195, came true 220 a trip (sensible); half of the trips end within 31 coins of the forecast.
- **Free trade, 30 trips, sensible:** median return 29%. Lisbon-London 45% of the profit, London-Seville 39%, Lisbon-Seville 16%. Wine and cloth are the best goods with 19% each.
- **Shown battle odds** are those of a captain who answers every warning, and the texts say so. They depend only on the ship, never on the voyage. The Magpie with her consort: about 3 in 10 without upgrades, 9 in 10 with one (guns or hull), 9 in 10 with two (measured 96 to 100%; the text never says 10). Alone she loses always. Chart, captain and governor take their words from one function, `magpieOdds()`: with one upgrade they say that the odds are good if nobody makes a mistake, with two that we are ready. A captain who only watches needs both.

## Chapter 2: the ocean

Prices: `PRICE` in `data/world.js`. The licence costs 600 (1000 until step 4) and the fluyt 1200 (1500 until step 4): saving up for the crossing took a third too long. American goods sold at home, and European goods sold in the Americas, move the price only 0.35 times as much as usual, so a large hold can be emptied; buying them back on the wrong side moves it 3 times as much, so nobody resells them there.

Expected gain of one voyage / the same per day, best cargo, usual prices (`legs`, caravel and fluyt, purse 4000):

| From | To | Coins | A day |
|---|---|---|---|
| Lisbon | Seville / London | 157 / 486 | 52 / 49 |
| Seville | Cartagena / Veracruz / Havana / Salvador | 3114 / 3137 / 2827 / 2536 | 84 / 77 / 76 / 79 |
| London, Lisbon | the Americas | 1800 to 2340 | 47 to 58 |
| Cartagena | Venice / Amsterdam / Seville | 3076 / 2885 / 2152 | 70 / 69 / 58 |
| Havana, Veracruz | one another | 187 / 193 | 27 / 28 |
| Cartagena | Salvador and back | 286 / 521 | 16 / 29 |

- Both directions pay, about 1.5 times a European route a day. Seville loads best for the way out, so "Next" leads there first from London and Amsterdam. Venice pays best at home.
- Inside the Americas a trip is filling between two crossings: it pays, but less than sailing home.

## Which ship, for which purse and plan

`node scripts/crowns-cargo/tests/economy.mjs`: a sensible trader, 300 days, median coins a day after crews, repairs, pirates and prizes, for a purse of 1000 / 4000 / 10000.

| Fleet | Crew a day | Hold | Europe | Americas | Ocean |
|---|---|---|---|---|---|
| caravel | 3 | 40 | 40 / 42 / 42 | - | - |
| pinnace | 2 | 26 | **50 / 50 / 50** | - | - |
| fluyt | 4 | 100 | 41 / 42 / 42 | 29 / 28 / 28 | 59 / 66 / 66 |
| brigantine | 6 | 70 | 47 / 49 / 49 | 42 / 43 / 43 | 64 / 73 / 73 |
| frigate | 7 | 60 | 50 / 50 / 50 | **56 / 55 / 55** | 70 / 74 / 74 |
| galleon | 10 | 180 | 33 / 34 / 34 | 40 / 41 / 41 | **73 / 81 / 77** |
| caravel + pinnace | 5 | 66 | 45 / 47 / 47 | - | - |
| caravel + caravel | 6 | 80 | **49 / 47 / 47** | - | - |
| caravel + fluyt | 7 | 140 | 40 / 40 / 40 | 32 / 33 / 33 | 67 / 73 / 72 |
| caravel + brigantine | 9 | 110 | 46 / 45 / 45 | **56 / 56 / 56** | 73 / 82 / 83 |
| caravel + frigate | 10 | 100 | 48 / 45 / 45 | 47 / 47 / 47 | 72 / 81 / 81 |
| caravel + galleon | 13 | 220 | 32 / 33 / 33 | 39 / 39 / 39 | 72 / **83 / 92** |
| caravel + fluyt + pinnace | 9 | 166 | 40 / 41 / 41 | 54 / 54 / 54 | 76 / 85 / 84 |
| caravel + fluyt + brigantine | 13 | 210 | 40 / 42 / 42 | **59 / 58 / 58** | 82 / 90 / 95 |
| caravel + fluyt + fluyt | 11 | 240 | 38 / 39 / 39 | 52 / 48 / 48 | 83 / 93 / 96 |
| caravel + fluyt + galleon | 17 | 320 | 28 / 28 / 28 | 38 / 37 / 37 | **90 / 99 / 109** |
| the same + fluyt | 21 | 420 | 25 / 25 / 25 | 40 / 41 / 41 | 92 / **109 / 122** |
| the same + frigate | 24 | 380 | 32 / 25 / 25 | 43 / 53 / 53 | 93 / 106 / 119 |

| Ship | She is the sensible purchase when |
|---|---|
| Pinnace (600) | the purse is small and the plan is Europe: the cheapest second hull, two coins a day |
| Caravel (900) | the same with a little more money: 80 units on short routes |
| Fluyt (1200) | the first crossing: the cheapest ship for the ocean, and later the cheapest hold. Alone she loses one meeting in five, so she needs company |
| Brigantine (1900) | the second ship for the ocean and the Americas: with her the losses stop |
| Frigate (3400) | one ship is to sail alone: the best single hull in the Americas, and she loses 1 meeting in 1500 |
| Galleon (4200) | the purse holds 4000 and more and the plan is the ocean; at home she earns less than a caravel |

Large fleets gain on long routes and lose on short ones. The shipyard says so before the purchase: crews a day now and with her, what Lisbon to London and Lisbon to Havana then cost in wages, how much slower the fleet becomes, and a plain warning for a galleon or for crews of 16 coins a day and more.

## Pirates and prizes

Each meeting draws the odds it should have for these ships without officers, and `mightForOdds` looks for the strength that gives them (`PIRATES.odds`): Europe 95, 85 or 70 in 100, on the ocean and in the Americas 90, 75 or 60. Officers, keepsakes and Thomas's guns are left out of the sum, so they improve the odds. After a lost battle the next ones are weak (0.75 of a fair fight, as all of Europe was in step 3) until one is won. A single ship in Europe meets nobody stronger than 1.25 times a fair fight: a slow captain wins 96 to 100% there. On the ocean and in the Americas they are at least a match for a caravel with a brigantine, so cargo ships without guns are in danger, exactly as in step 3.

| Fleet | Odds without officers | With all six |
|---|---|---|
| caravel + fluyt without upgrades, to Havana | 0.46 | 0.90 |
| frigate + brigantine + fluyt, Havana to Cartagena | 0.78 | 0.98 |
| caravel + pinnace, Europe | 0.95 | 0.99 |
 Prize less repair, coins (`tests/prizes.mjs`):

| Fleet | Sloop: board / sink | Brig | Raider |
|---|---|---|---|
| caravel + fluyt | **226** / 68 | 165 / 148 | 54 / **181** |
| brigantine + caravel | **401** / 130 | 297 / 268 | 111 / **316** |
| galleon + fluyt + brigantine | **845** / 295 | 621 / 544 | 263 / **633** |

The meeting tells which of the two is better.

## Jobs, loans, warehouses

| | Pays | Does not pay |
|---|---|---|
| Jobs, 200 days in Europe | +169 (one caravel, 300 coins), +585 (1500), +1376 (caravel and fluyt, 3000); better in 21, 28 and 35 of 40 | never a loss on average, but little with a thin purse |
| Loan | for a crossing: 1850 becomes 3230 with 500 coins, 3596 becomes 4418 with 1500, after the fee; better in 40 of 40 | at home: +78 and -68 in 200 days, that is nothing; with 3000 coins and three ships also nothing |
| Warehouse | American goods brought home and sold over time from Lisbon: 6938 becomes 7523 in 120 days, the building paid; better in 30 of 40 | as a general store for European goods |

"Next" never sends anybody to borrow, to build or to take a job. Once a job is taken, it buys the goods, never sells them, and sails there in time: of about 35 jobs in a run 34 are kept. The rest are mostly wanted pirates that nobody looked for in 150 days.

## Measured (chapter 2, 40 seeds)

`node scripts/crowns-cargo/tests/sim2.mjs 40`, from the end of chapter 1 to the end of the second story. All reach the end.

| Player | Voyages 10/50/90% | Days | Worth at the end, first ship not counted | Pirates won | Kalfas won |
|---|---|---|---|---|---|
| Follows "Next" | 8 / 12 / 14 | 171 | 5199 | 86% | 100% |
| The same, only watches battles | 13 / 18 / 28 | 247 | 2512 | 27% | 11% |
| Uses jobs, officers, more ships | 20 / 30 / 42 | 382 | 13078 | 97% | 100% |
| Loses every battle | 14 / 23 / 37 | 320 | 2230 | 0% | 0%, passes with the chart |

Goal: 10 to 16 voyages for the player who follows; half of them need 12 or less, one in ten more than 14. Nobody is stuck.

## Asia (step 4, prepared; `data/asia.js`)

Every way to Asia calls at Table Bay: 40 to 48 days from Europe. She buys little (every unit moves her prices four times as much) and gives water for the next long voyage: it costs goods worth 6 days of wages and takes 45% off the wages of the next voyage of 20 days or more. Europe has little that Asia wants (clocks, glass); America has more (emeralds, tobacco). That is what makes the triangle worth sailing.

Coins a day, purse 2,500 / 6,000 / 15,000, whole rounds with crews, repairs, pirates and water (`tests/asia.mjs 3`, median):

| Round | days, voyages | caravel + fluyt | + brigantine | caravel + fluyt + galleon | large fleet |
|---|---|---|---|---|---|
| Europe – Americas, short | 82–86, 3 | 46 / 53 / 52 | 67 / 73 / 73 | 84 / 97 / 98 | 99 / 109 / 105 |
| Europe – Americas, long | 102–108, 4 | 60 / 75 / 76 | 70 / 84 / 89 | 83 / 94 / 100 | 89 / 101 / 110 |
| Europe – Goa and back | 154–164, 4 | 35 / 39 / 44 | 50 / 56 / 67 | 57 / 77 / 89 | 61 / 77 / 104 |
| Europe – all of Asia | 215–226, 7 | 43 / 52 / 55 | 64 / 94 / 95 | 90 / 113 / 118 | 123 / 137 / 144 |
| Inside Asia | 71–74, 6 | 41 / 46 / 46 | 49 / 91 / 95 | 49 / 95 / 99 | 109 / 111 / 115 |
| Triangle to Goa | 194–204, 6 | 82 / 93 / 90 | 94 / 105 / 111 | 136 / 138 / 135 | 152 / 160 / 165 |
| **Triangle, all of Asia** | 249–264, 9 | 91 / 104 / 106 | 130 / 140 / 144 | 133 / 148 / 156 | 156 / 166 / 188 |

Asia alone does not pay for a small fleet: that is meant. The full triangle earns 1.4 to 1.9 times as much as the better of the two Atlantic rounds. Three seeds a cell: differences below about 10% mean nothing.

Two sums of the stories against the median market (40 days): 24 cloth cost Annika about 1,090 in London and would bring 2,090 in Veracruz, the story pays 4,400. 30 units of wine or oil cost Inês 460 to 500 in Europe and would bring 750 to 970 in Goa, the story pays 1,500; bought in Goa itself they cost about 1,350.

## Length of a campaign

`tests/campaign.mjs` follows "Next" from the first day to the last card, with ships bought when the purse allows it and with one ocean ship only: 160 of 160 runs reach the end (20 seeds for each captain, both ways, 25 December). The table shows the first way.

| Captain | Voyages (10% / 50% / 90%) | Calculated minutes | Longest way without a beat of the story |
|---|---|---|---|
| Inês, three chapters | 24 / 27 / 29 | 53 / 57 / 62 | 8 voyages, licence and ship |
| Thomas | 14 / 21 / 30 | 39 / 47 / 53 | 9 voyages, licence and ship |
| Annika | 21 / 26 / 36 | 41 / 51 / 69 | 9 voyages, licence, ship and 24 cloth |
| Marco | 28 / 30 / 33 | 49 / 55 / 60 | 10 voyages, licence, ship and the first American ports |

The slowest games: 100 seeds for each captain and four ways of buying ships (none, with 1,300 coins left, with 300 left, only the large ones), 1,600 games: the longest takes 55 voyages. Before the rules of `RESERVE` (STATE.md) it was 118: with four ships and an empty purse the wages ate everything.

From the end of chapter 1 to the first American port (median, 30 to 40 seeds): Inês 8 voyages, Thomas 4, Annika 10, Marco 5. Before, with a licence for 1000 and a fluyt for 1500: Inês 11, Thomas 9, Marco 8.

The minutes are a calculation, not a measurement: 70 s for a call in port, 12 s for a voyage, 30 s for a card, and the battles as long as they are. The 70 s are an assumption; with three minutes a call the same campaigns take about 1.5 to 2.1 hours.
