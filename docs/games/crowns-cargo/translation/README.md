# Sheet for the translators

Made by `node scripts/crowns-cargo/lang/sheet.mjs`: do not edit by hand. 2413 texts, 31918 English words in 17 tables. Read [VOICES.md](../VOICES.md) first: who the people are and how they speak.

| Table | Texts | Words |
|---|---|---|
| [captains](captains.md) | 19 | 230 |
| [main](main.md) | 626 | 4234 |
| [marks](marks.md) | 7 | 12 |
| [tales](tales.md) | 223 | 2885 |
| [voices](voices.md) | 122 | 1618 |
| [battle](battle.md) | 139 | 641 |
| [battle-asia](battle-asia.md) | 42 | 237 |
| [places](places.md) | 375 | 3804 |
| [story2](story2.md) | 151 | 2616 |
| [folk](folk.md) | 44 | 806 |
| [sealog](sealog.md) | 61 | 1130 |
| [deeds](deeds.md) | 42 | 290 |
| [tale.move](tale.move.md) | 107 | 2554 |
| [tale.hale](tale.hale.md) | 147 | 3316 |
| [tale.dewit](tale.dewit.md) | 26 | 776 |
| [tale.dewit.turn](tale.dewit.turn.md) | 130 | 3412 |
| [tale.bellini](tale.bellini.md) | 152 | 3357 |

## How a table is written

`public/playable/crowns-cargo/i18n/<table>.<lang>.js` with `export default { 'key': 'text', ... };`. Every key of the English table, no other. The English table `en.js` is called `main.<lang>.js`. `battle` and `battle-asia`, `tale.dewit` and `tale.dewit.turn` are separate files and do not import each other. `marks.<lang>.js` is done for all six languages; it lies in `scripts/crowns-cargo/lang/game/i18n/` and comes into the game with the switch.

- `{name}`: a slot. All of them must be there, in any order. Numbers and dates arrive finished.
- `|`: a new paragraph. As many as in English.
- Curly quotation marks and the apostrophe ’ only; no `<` or `>`, no line breaks, no emojis.
- **Kind, room:** *button* and *sign* must fit, *heading* and *label* should. The number is the room at the narrowest of the three sizes, in halves of a letter's height: a Latin or Thai letter counts 1 (marks above and below 0), a Chinese, Japanese or Korean sign 2, a slot 4. *read aloud* is never seen. "-" was not reached by the browser test: 1066 texts, mostly one of many that take turns.
- **Side by side:** the code puts this text next to another one, with a space, a comma or a colon of your language between them (`marks.<lang>.js`). It must stand on its own.
- `key@one`: an optional extra text for exactly one, if {n} is the number and your language needs it: `'loan.owed@one': 'Nous devons {n} pièce'`. In practice only French.
- `days.one` and `days.other`: languages without a form for one write the same twice.
- Names: `scripts/crowns-cargo/lang/names.template.json` lists the people and places that stand only inside sentences. Copy it to `names.<lang>.json` and fill it in **first**, together with `port.*`, `good.*`, `low.*`, `ship.*`, `gov.*`, `foe.*` and `sign.*`. The checker holds every sentence against them.
- **When the English changes:** the keys stay. `node scripts/crowns-cargo/lang/changed.mjs start --lang <lang>` lists every key that is new, changed, moved or removed since you got the sheet, with the old text, the new text and your translation.
- Check with `node scripts/crowns-cargo/lang/check.mjs <lang>`; `--all` also shows what is only worth a look.

## English texts that do not go over word for word

**A number and a noun.** English itself has only the plural here ("1 coins" can happen). Languages that count without a plural have no trouble; French may add `key@one` where the slot is {n}, or write around it: `deed.cargo.done`, `title.where`, `title.whereSea`, `days.one`, `days.other`, `next.aimSea`, `step.gunsFit`, `step.gunsBuy`, `next.aimSell`, `next.aimFor`, `next.aimPay`, `next.aim`, `say.short`, `yard.short`, `yard.thin`, `ships.one`, `ships.other`, `fleet.sum`, `fleet.ask`, `sale.ask`, `sale.left`, `sale.leftThin`, `led.last`, `led.loan`, `led.wages`, `ocean.licence`, `gov.take`, `gov.workText`, `gov.workDo`, `gov.worked`, `map.costs`, `map.costsNews`, `map.wages`, `map.riskText`, `map.waitCost`, `meet.payText`, `result.bounty`, `set.deleteAsk`, `bay.deal`, `bay.saves`, `bay.given`, `bay.have`, `bay.work`, `licence.here`, `licence.where`, `licence.left`, `licence.offer`, `licence.short`, `voyages.one`, `voyages.other`, `gov.pays`, `job.warn.room`, `job.kept`, `job.keptExtra`, `tavern.round`, `store.size`, `store.left`, `store.got`, `store.grown`, `store.none`, `store.short`, `loan.lateOpen`, `loan.owed`, `loan.days`, `loan.limit`, `loan.late`, `loan.think`, `loan.taken`, `loan.open`, `loan.openLate`, `loan.soon`, `loan.becameLate`, `next2.sell`, `next2.sellKeep`, `task2.chairs.do`, `pick.borrowed.does`, `pick.price.does`, `pick.rook.does`, `pick.alone.does`, `bellini.task.lens.do`, `bellini.task.lens.offer`, `bellini.task.quiet.report`, `bellini.task.harbours.do`, `bellini.blot.cost`, `bellini.task.coast.do`, `bellini.task.pass.do`, `bellini.pick.draw.does`, `bellini.pick.spy.does`, `bellini.task.depths.do`, `bellini.task.depths.report`, `bellini.task.copies.do`, `bellini.task.copies.report`, `bellini.task.world.do`, `dewit.task.sign.do`, `dewit.task.sign.offer`, `dewit.task.sign.report`, `dewit.task.room.do`, `dewit.task.room.report`, `dewit.task.bearer.do`, `dewit.task.bearer.report`, `dewit.task.contract.do`, `dewit.task.contract.report`, `dewit.task.order.do`, `dewit.task.order.report`, `dewit.pick.break.does`, `dewit.task.price.do`, `dewit.task.price.report`, `dewit.pick.purse.does`, `dewit.task.purse.do`, `dewit.task.last.do`, `dewit.task.last.report`, `hale.task.halfpay.do`, `hale.task.halfpay.offer`, `hale.task.cloth.do`, `hale.task.cloth.report`, `hale.task.anchor.do`, `hale.task.anchor.offer`, `hale.task.iron.do`, `hale.task.iron.report`, `hale.task.receipts.do`, `hale.task.escort.do`, `hale.task.account.do`, `hale.pick.widows.does`, `hale.task.widows.do`, `hale.task.widows.report`, `move.task.fleet.do`, `move.task.fleet.offer`, `move.task.stone.do`, `move.task.stores.do`, `move.task.paper.do`, `move.task.names.do`, `step.pay`, `step.sell`, `step.sellAt`, `step.bring`, `step.load`, `step.guns`, `step.store`, `debt.short`, `debt.enough`, `debt.sign`, `debt.left`, `debt.paid`, `debt.thanks`, `sheet.sum`, `sheet.clean`, `gov.workText~thomas`, `say.short~thomas`, `gov.workText~annika`, `say.short~annika`, `gov.workText~marco`, `say.short~marco`.

**An article or a possessive before a slot.** The gender of what comes is not known. Write around it ("Acheter : {ship}") : `intel.plain`, `intel.trait.rotten`, `intel.trait.raw`, `intel.trait.stubborn`, `intel.trait.drilled`, `intel.manner.rammer`, `intel.manner.boarder`, `intel.manner.mender`, `intel.manner.burner`, `intel.manner.grappler`, `title.whereSea`, `ines.role`, `next.sellFor`, `next.buy`, `next.sell`, `next.sellLoss`, `step.gunsFit`, `step.gunsBuy`, `next.sellWages`, `next.sellEldest`, `next.ship`, `next.sellShip`, `next.aimSell`, `next.sellSpare`, `next.sellRoom`, `next.aimFor`, `news.fair`, `news.fairSoon`, `fleet.leads`, `fleet.ask`, `fleet.sold`, `sale.ask`, `sale.done`, `led.fair`, `led.fairSoon`, `licence.noShip`, `job.deliver`, `job.passenger`, `job.letter`, `job.bounty.do`, `next.sellFirst`, `step.bring`.

**Names of things put into small letters by the code** (`ship.*` and `yard.*` in "Next" and "Fitted: ...", `coins` after a sum): the translation must also be right in small letters: `ship.caravel`, `ship.pinnace`, `ship.fluyt`, `ship.brigantine`, `ship.frigate`, `ship.galleon`, `coins`, `yard.guns`, `yard.hull`, `yard.hold`.

**"She" for a ship.** Do not carry it over where the language does not do it; in French the ship is *il* or *elle* by its type, so avoid the pronoun: `battle.learn.fire`, `battle.learn.hook`, `intel.plain`, `intel.manner.rammer`, `intel.manner.boarder`, `intel.manner.mender`, `intel.manner.burner`, `intel.manner.grappler`, `battle.chain.does`, `battle.front.title`, `battle.card.turn`, `battle.swarmed`, `battle.busy.mend`, `battle.manner.mender`, `battle.warn.mend`, `battle.late.swap`, `battle.broken.swarm`, `battle.no.weak`, `battle.silenced`, `battle.mark`, `battle.state.ready`, `battle.do.chain`, `battle.do.grape`, `battle.late.ram`, `battle.late.broadside`, `battle.late.flee`, `battle.cost.mend`, `battle.missed.ram`, `battle.missed.flee`, `battle.missed.broadside`, `battle.broken.ram`, `battle.broken.broadside`, `battle.broken.flee`, `battle.no.resolve`, `battle.sailsGone`, `battle.learn.round`, `battle.learn.ram`, `battle.learn.flee`, `battle.learn.broadside`, `battle.learn.back`, `battle.learn.board`, `battle.learn.front`, `battle.learn.swarm`, `battle.learn.mend`, `yard.partNo`, `yard.whole`, `yard.hull.does`, `fleet.lead`, `fleet.sell`, `fleet.stop.cargo`, `fleet.askText`, `fleet.yes`, `sale.galleon`, `sale.crew`, `sale.slower`, `sale.leftThin`, `sale.yes`, `sale.done`, `result.someAway`, `result.hurt`.

**A number, then a good** (Ledger, "12 glassware, 8 salt"; after a battle): the code writes the number, a space and `low.*`. No counting word can stand between them.

**Verb first, then the good, for those who listen** (Warehouse): `store.in` or `store.out` and then `low.*`, in this order.

## Texts that stand side by side

- `standing` + `standing.0`: Standing: A stranger (estrela-chairs-task)
- `foe.regrets` + `foe.condolences`: With Regrets, Condolences (estrela-wake-meet-alone-own)
- `debt.free` + `debt.purse`: No fee and no last day. In the purse now: (move-names-pay-whole)
- `ship.caravel` + `fleet.flag`: Caravel, flagship (move-lisbon-shipyard)
- `from.lisbon` + `market.own`: From Lisbon, 9 aboard (move-ledger-prices)
- `low.glass` + `low.salt`: 12 glassware, 8 salt (move-ledger-affairs)
- `ship.caravel` + `fleet.flag` + `led.ship`: Caravel, flagship. Room 40, hull 100 of 100, sails 100. (move-ledger-fleet)
- `ship.fluyt` + `led.ship`: Fluyt. Room 100, hull 130 of 130, sails 100. (move-ledger-fleet)
- `officer.most` + `officer.cost`: Two at a time. They are paid by the day, at sea only. Officers: 3 a day. (move-tavern-pilot)
- `ship.pinnace` + `fleet.flag`: Pinnace, flagship (hale-lisbon-shipyard)
- `ship.pinnace` + `fleet.flag` + `led.ship`: Pinnace, flagship. Room 26, hull 98 of 98, sails 100. (hale-ledger-fleet)
- `job.risk.deliver` + `low.wine` + `job.broken` + `port.havana` + `job.until`: What could stop it: too little wine, a lost battle, or too long a way round. If we miss the day: no pay, and our standing in Havana drops by 1, if we have any. Nothing worse. On offer until 9 April. (hale-job-a2)
- `job.risk.passenger` + `job.broken` + `port.havana` + `job.until`: What could stop it: too long a way round. Passengers are never lost, only late. If we miss the day: no pay, and our standing in Havana drops by 1, if we have any. Nothing worse. On offer until 9 April. (hale-job-b2)
- `job.risk.bounty` + `job.broken` + `port.havana` + `job.until`: What could stop it: a lost battle. We may try again until the last day. If we miss the day: no pay, and our standing in Havana drops by 1, if we have any. Nothing worse. On offer until 9 April. (hale-job-w2)
- `battle.manner.rammer` + `battle.manner.rammer.does`: Likes to ram: keep Chain ready (move-battle-three)
