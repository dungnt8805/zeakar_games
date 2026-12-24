// Owned by QA. ARCHITECTURE 8.10: when Accept on a consignment asks for a second press, on the real Guild Hall screen in lib/page.mjs, no browser.
// The rule is acceptAsks in lib/bots.mjs, the same one e2e/campaign.mjs judges the page with.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acceptAsks } from '../lib/bots.mjs';
import * as M from '../lib/model.mjs';
import { mount, t } from '../lib/page.mjs';

const r = M.stream(20261225), pick = list => list[Math.floor(r() * list.length)], upTo = n => Math.floor(r() * (n + 1));
/** A captain with little money, an empty hold and one to three contracts whose goods are still to be bought. */
function random() {
	const day = 1 + upTo(40), s = M.makeState({ quest: pick(['q_ch1_03', 'q_ch2_01', 'q_ch2_02', null]), day, coins: upTo(150), trust: 60, shipId: pick(M.SHIP_IDS), cargo: {} });
	s.portId = pick(M.openPorts(s));
	s.contracts = Array.from({ length: 1 + upTo(2) }, (_, i) => { const toPortId = pick(M.openPorts(s)); return { contractId: `c${i}`, templateId: 'contract_procure', fromPortId: toPortId, toPortId, goodId: pick(M.GOOD_IDS), qty: 1 + upTo(5), slots: 0, sealed: false, rewardCoin: 50, trustDelta: 6, due: day + 1 + upTo(13) }; });
	return s;
}
/** The wrong rules: the highest price of any port, and no exception at all. */
const dearest = (s, offer) => { const held = s.contracts.filter(c => c.qty * Math.max(...Object.values(M.GOODS[c.goodId].base)) <= s.coins); return M.keepable(s, [...held, offer]) <= M.keepable(s, held); };
const strict = (s, offer) => M.keepable(s, [...s.contracts, offer]) <= M.keepable(s, s.contracts);

test('a consignment asks twice only for contracts whose goods the captain can pay at the reference price', async () => {
	const seen = { asks: 0, plain: 0, price: 0, exception: 0 }, name = t('name.contract_consign'), late = t('voyage.late').split(':')[0];
	for (let i = 0; i < 4500; i++) {
		const s = random(), offer = M.consign(s); if (!offer) continue;
		const want = acceptAsks(s, offer), price = dearest(s, offer) !== want, exception = strict(s, offer) !== want;
		if (!want && !price && i % (exception ? 10 : 50)) continue; // most states are plain: a sample of them is enough
		const { root, sent, destroy } = await mount('guild_hall', s), what = `day ${s.day} at ${s.portId}, ${s.coins} coins, ${s.shipId}, to ${offer.toPortId}, held ${JSON.stringify(s.contracts.map(c => [c.goodId, c.qty, c.toPortId, c.due]))}`;
		const b = root.querySelectorAll('[data-action="guild.accept"]').find(x => x.closest('.card').textContent.includes(name)); assert.ok(b, `no consignment on the board: ${what}`);
		assert.equal(b.closest('.card').textContent.includes(late), want, `the late line: ${what}`);
		b.click(); assert.equal(b.classList.contains('is-armed'), want, `asks for a second press: ${what}`); assert.equal(sent.length, want ? 0 : 1, `after one press: ${what}`);
		if (want) b.click(); assert.deepEqual([sent.length, sent[0]?.type, sent[0]?.contractId], [1, 'guild.accept', offer.contractId], `accepted: ${what}`);
		destroy(); seen[want ? 'asks' : 'plain']++; if (price) seen.price++; if (exception) seen.exception++;
	}
	assert.ok(Object.values(seen).every(n => n >= 20), `thin sample: ${JSON.stringify(seen)}`);
	console.log(`# consignments on the screen: ${JSON.stringify(seen)}`);
});
