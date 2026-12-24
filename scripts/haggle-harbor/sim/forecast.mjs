// Owned by QA. G4-m4, a permanent check: how far the profit shown on the map is from what the sale really brings.
// node scripts/haggle-harbor/sim/forecast.mjs [--seeds 40]   each seed: three captains, both endings
// Limits (coordinator, 2026-12-23): average error at most 40 coins; at most 5% of the trips with a forecast promise more than 2x the real net profit, counting only promises over 30 coins.
// Real: the same goods sold unit by unit at the prices of the day of arrival, from lib/model.mjs. Goods lost at sea and trips that end in another port are not the forecast's fault: the cargo at cast-off counts, a trip that lands elsewhere is left out.
import { createCaptain } from '../lib/bots.mjs';
import * as M from '../lib/model.mjs';
import { sys } from '../lib/rig.mjs';
import { createGame, sail } from './run.mjs';

const i = process.argv.indexOf('--seeds'), seeds = i < 0 ? 40 : Number(process.argv[i + 1]), list = [], faults = []; let trips = 0;
for (let seed = 1; seed <= seeds; seed++) for (const captainId of M.CAPTAINS) for (const ending of ['fight', 'pact']) {
	const g = createGame(captainId, seed), act = g.act; let open = null;
	g.act = action => {
		const s = g.s;
		if (action.type === 'voyage.castOff') {
			trips++; const { cargoResult } = sys.routes.tripQuote(s, action.toPortId), goods = Object.keys(s.cargo).filter(id => s.ledger[action.toPortId]?.[id] && M.spareUnits(s, id) > 0);
			if ((cargoResult === null) !== (goods.length === 0)) faults.push(`seed ${seed} trip ${trips}: forecast ${cargoResult}, goods with a noted price ${goods}`);
			open = cargoResult === null ? null : { shown: cargoResult, fee: M.fee(s, action.toPortId), to: action.toPortId, goods: goods.map(id => ({ id, n: M.spareUnits(s, id), cost: M.costOut(s.cargo[id], M.spareUnits(s, id)), cell: s.ledger[action.toPortId][id] })) };
		}
		const r = act(action);
		if (r && action.type === 'voyage.arrive' && open) {
			if (g.s.portId === open.to) { const real = open.goods.reduce((n, o) => n + M.trade(g.s, o.id, o.n, 'sell').total - o.cost, 0), over = open.goods.some(o => M.fairAt(open.to, o.cell.day) === M.GOODS[o.id].cat && M.GOODS[o.id].madeAt !== open.to && M.fairAt(open.to, g.s.day) !== M.GOODS[o.id].cat); list.push({ promise: open.shown - open.fee, net: real - open.fee, over }); }
			open = null;
		}
		return r;
	};
	sail(g, createCaptain({ ending })); faults.push(...g.problems);
}
const tell = part => { const error = part.reduce((n, t) => n + Math.abs(t.promise - t.net), 0) / part.length, wrong = 100 * part.filter(t => t.promise > 30 && t.promise > 2 * t.net).length / part.length; return { error, wrong, text: `${part.length} trips, average error ${error.toFixed(1)} coins, ${wrong.toFixed(1)}% promise more than twice the real profit` }; };
const all = tell(list), ok = !faults.length && list.length > 0.5 * trips && all.error <= 40 && all.wrong <= 5;
console.log(`forecast: ${seeds * 6} campaigns, ${trips} trips`);
console.log(`     prices noted in a fair that has ended: ${tell(list.filter(t => t.over)).text}`);
console.log(`     the others: ${tell(list.filter(t => !t.over)).text}`);
if (faults.length) console.log(`     faults: ${faults.slice(0, 4).join(' | ')}`);
console.log(`${ok ? 'PASS' : 'FAIL'} G4-m4 average error at most 40 coins, at most 5% too good to be true (${all.text})`);
process.exit(ok ? 0 : 1);
