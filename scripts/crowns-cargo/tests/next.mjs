// Can the captain do what "Next" says, now and with the button it leads to? The reasons are those of the screens. Used by the simulations and by next.test.mjs.
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import * as act from '../../../public/playable/crowns-cargo/sys/actions.js';
import { canBuy, owned, quote } from '../../../public/playable/crowns-cargo/sys/market.js';
import { atlanticPlan, goodsOn } from '../../../public/playable/crowns-cargo/sys/ports.js';
import { business, mayWork, mostOf } from '../../../public/playable/crowns-cargo/sys/quests.js';
import { hold, repairPlan, sellShipPlan, upgradePlan, yard } from '../../../public/playable/crowns-cargo/sys/ship.js';
import { choices } from '../../../public/playable/crowns-cargo/sys/voyage.js';

/** @returns {string | null} why the step cannot be done; null = its button is enabled */
export function blocked(s, step) {
	const no = why => `${step.key} in ${s.at}: ${why}`;
	if (step.go === 'map') return choices(s).includes(step.to) ? null : no(`no way to ${step.to}`);
	if (step.go === 'money') return s.loan && s.coins > 0 ? null : no('nothing to pay');
	if (step.go === 'shipyard') {
		if (step.key === 'next.sellShip') { const p = s.ships.some(x => x.id === step.vars.ship) && sellShipPlan(s, step.vars.ship); return p && !p.stop ? null : no(`sale stopped: ${p && p.stop}`); }
		if (step.vars.ship) { const o = yard(s).find(x => x.type === step.vars.ship); return o && !o.stop ? null : no(o ? `shipyard says ${o.stop}` : 'not built here'); }
		if (step.vars.kind) { const u = upgradePlan(s, step.vars.kind); return u.cost !== null && u.cost <= s.coins ? null : no(`upgrade ${u.cost}`); }
		const r = repairPlan(s); return r.hull + r.sails > 0 ? null : no('nothing to mend');
	}
	if (step.go === 'governor') {
		if (step.key === 'next.licence') return atlanticPlan(s).can ? null : no('licence');
		if (step.key === 'next.job') return act.readyJobs(s).length ? null : no('no job');
		if (step.key === 'next.work') return mayWork(s) ? null : no('no work');
		if (business(s)) return null;
		const story = act.storyHere(s);
		if (!story) return no('nobody waits');
		const beat = estrela.beats[s.story2.id];
		return story.stage === 'offer' || (story.stage === 'report' && beat.choice.at !== 'report') || Object.keys(beat.choice.options).some(k => !act.storyStop(s, k)) ? null : no('every choice is stopped');
	}
	if (step.go !== 'market') return no(`where is ${step.go}?`);
	if (!goodsOn(s).includes(step.good)) return no(`${step.good} is not on the market`);
	// every row as the screen shows it with "Most": it must not throw, and must show the true price
	for (const g of goodsOn(s)) { const m = mostOf(s, g, step); if (m?.n && m.cost !== quote(s, g, m.n, 'buy')) return no(`Most shows ${m.cost} for ${m.n} ${g}`); }
	if (step.key.startsWith('next.sell') || step.act === 'sell') return owned(s, step.good) ? null : no(`no ${step.good} aboard`);
	const n = mostOf(s, step.good, step)?.n;
	return n && canBuy(s, step.good, n, hold(s)).n === n ? null : no(`Most buys ${n} ${step.good}`);
}
