// Owned by QA. Round 5: promised goods in the Market and the Guild Hall, over many random states. Real screens in lib/page.mjs, no browser.
// Expected values: SCREEN_SPECS sections 4 and 6, ARCHITECTURE 8.9, lib/model.mjs. Timing of the presses: e2e/screens.mjs, "second press".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';
import { fmt, mount, t } from '../lib/page.mjs';

const r = M.stream(20261224), pick = list => list[Math.floor(r() * list.length)], upTo = n => Math.floor(r() * (n + 1));
/** A captain with some goods, a delivery quest and up to four procurement contracts, mostly for the same few goods. */
function random() {
	const quest = pick(['q_ch1_02', 'q_ch1_03', 'q_ch2_01', null]), wanted = M.DELIVER[quest]?.goodId ?? 'sticky_rice', day = 1 + upTo(40);
	const s = M.makeState({ quest, day, coins: 60 + upTo(1500), trust: 60, shipId: pick(['reed_skiff', 'swallow_runner']), cargo: {} });
	s.portId = pick(M.openPorts(s)); if (quest) { const step = M.DELIVER[quest]; s.quests[quest].steps[step.step] = upTo(step.n - 1); if (step.after) s.quests[quest].steps[step.after] = 1; if (quest === 'q_ch1_02') s.quests[quest].steps.s1 = 2; }
	for (const g of new Set([wanted, pick(M.GOOD_IDS)])) { const qty = upTo(9); if (qty) s.cargo[g] = { qty, cost: qty * 10 }; }
	const dues = [...Array(14).keys()].map(n => day + n).sort(() => r() - 0.5);
	s.contracts = Array.from({ length: upTo(4) }, (_, i) => { const toPortId = r() < 0.6 ? s.portId : pick(M.openPorts(s)); return { contractId: `c${i}`, templateId: 'contract_procure', fromPortId: pick(M.openPorts(s).filter(p => p !== toPortId)), toPortId, goodId: r() < 0.8 ? wanted : pick(M.GOOD_IDS), qty: 1 + upTo(5), due: dues[i], rewardCoin: 100, trustDelta: 6, sealed: false, slots: 0 }; });
	return s;
}
const have = (s, g) => s.cargo[g]?.qty ?? 0, need = (s, g) => (M.questNeed(s, g)?.n ?? 0) + (M.contractNeed(s, g)?.total ?? 0), armed = b => b.classList.contains('is-armed');

test('the market sells goods to spare with one press and promised goods with two; Buy offers what is missing', async () => {
	let asked = 0, sold = 0, missing = 0;
	for (let i = 0; i < 500; i++) {
		const s = random();
		for (const g of Object.keys(s.cargo)) {
			const { root, sent, destroy } = await mount('market', s, { goodId: g, side: 'sell' }), at = a => root.querySelector(`[data-action="${a}"]`), what = () => `${JSON.stringify({ ...s, ledger: 0, quests: 0 })} ${g}`;
			root.querySelectorAll('[role="radio"]')[1].click();
			for (let n = upTo(3); n > 0; n--) at(pick(['qty-more', 'qty-less', 'qty-half', 'qty-max'])).click();
			const qty = Number(/\d+/.exec(at('trade').textContent)?.[0]), over = qty > M.spareUnits(s, g); assert.ok(qty >= 1, what());
			at('trade').click(); assert.equal(armed(at('trade')), over, `sell ${qty}: ${what()}`); assert.equal(sent.length, over ? 0 : 1, `sell ${qty}: ${what()}`);
			if (over) { asked++; await new Promise(done => { setTimeout(done, 0); }); at('trade').click(); }
			assert.deepEqual([sent.length, sent[0]?.type, sent[0]?.qty], [1, 'market.sell', qty], what()); sold++; destroy();
		}
		for (const g of M.GOOD_IDS.filter(x => M.isSold(s, s.portId, x) && need(s, x) > have(s, x))) {
			const most = M.maxBuyCash(s, g), max = most.n ?? most; if (!(max > 0)) continue;
			const { root, destroy } = await mount('market', s, { goodId: g, side: 'buy' }), label = root.querySelector('[data-action="trade"]').textContent; missing++;
			assert.equal(Number(/\d+/.exec(label)?.[0]), Math.min(max, need(s, g) - have(s, g)), `${label}: ${JSON.stringify({ ...s, ledger: 0, quests: 0 })} ${g}`); destroy();
		}
	}
	assert.ok(asked > 100 && sold - asked > 100 && missing > 100, `thin sample: ${asked} asked, ${sold} sold, ${missing} missing`);
});

test('the guild hall asks before it uses goods that somebody else was promised, and counts reserved goods as missing', async () => {
	const seen = { asked: 0, plain: 0, short: 0, reserved: 0, questAsked: 0, questPlain: 0 };
	for (let i = 0; i < 1500; i++) {
		const s = random(), what = () => JSON.stringify({ ...s, ledger: 0, quests: s.quests });
		let { root, sent, destroy } = await mount('guild_hall', s); const again = async () => { destroy(); ({ root, sent, destroy } = await mount('guild_hall', s)); }; // one hand-over for each time the screen opens
		const press = (b, others, type, left) => { const over = left < others; b.click(); assert.equal(armed(b), over, `${b.textContent}: ${what()}`); assert.equal(sent.length, over ? 0 : 1, what()); if (over) b.click(); assert.deepEqual([sent.length, sent[0]?.type], [1, type], what()); return over; };
		const here = s.contracts.filter(c => c.toPortId === s.portId && s.day <= c.due), buttons = () => root.querySelectorAll('[data-action="guild.handOver"]'); assert.equal(buttons().length, here.length, what());
		for (const c of here) {
			const others = need({ ...s, contracts: s.contracts.filter(x => x !== c) }, c.goodId), own = have(s, c.goodId), due = t('guild.due', { day: c.due, days: fmt.days(c.due - s.day) }), b = buttons().find(x => x.closest('.card').textContent.includes(due)); assert.ok(b, `no card for ${due}: ${what()}`);
			if (own >= c.qty) { seen[press(b, others, 'guild.handOver', own - c.qty) ? 'asked' : 'plain']++; await again(); continue; }
			const before = need({ ...s, contracts: s.contracts.filter(x => x.due < c.due) }, c.goodId), lack = c.qty - Math.max(0, own - before); seen.short++; if (before && own) seen.reserved++;
			assert.ok(b.textContent.includes(`${lack} still needed`), `${b.textContent}, not ${lack}: ${what()}`);
		}
		const step = Object.values(M.DELIVER).find(d => M.questNeed(s, d.goodId)), b = root.querySelector('[data-action="quest.deliver"]');
		if (step && b && step.portId === s.portId && have(s, step.goodId)) { const left = have(s, step.goodId) - Math.min(have(s, step.goodId), M.questNeed(s, step.goodId).n); seen[press(b, M.contractNeed(s, step.goodId)?.total ?? 0, 'quest.deliver', left) ? 'questAsked' : 'questPlain']++; }
		destroy();
	}
	assert.ok(Object.values(seen).every(n => n >= 20), `thin sample: ${JSON.stringify(seen)}`);
});
