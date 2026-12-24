// Owned by QA. ARCHITECTURE 8.10: bestRoute of lib/model.mjs against a search that works another way, so that the checks which rest on it can be trusted.
// The search picks, for every contract, where its goods come from (hold or a selling port), then tries every order of buying and handing over, with every day on which each stop can be reached.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as M from '../lib/model.mjs';

/** Every day up to the last one on which each port can be reached, by single trips from one port on any of some days. */
function reach(s, from, starts, last) {
	const found = Object.fromEntries(M.PORTS.map(p => [p, new Set()])), { speed } = M.shipStats(s), days = new Map(starts.map(d => [d, new Set([from])]));
	for (let d = Math.min(...starts); d <= last; d++) for (const p of days.get(d) ?? []) { found[p].add(d); for (const q of M.neighbors(s, p)) { const at = d + M.days(p, q, M.phaseOf(d), speed); if (!days.has(at)) days.set(at, new Set()); days.get(at).add(q); } }
	return Object.fromEntries(Object.entries(found).map(([p, list]) => [p, [...list].sort((a, b) => a - b)]));
}
function search(s, contracts) {
	const last = Math.max(...contracts.map(c => c.due)), walks = new Map(), go = (from, to, on) => { const k = `${from}|${on}`; if (!walks.has(k)) walks.set(k, reach(s, from, on, last)); return walks.get(k)[to]; };
	const spare = g => Math.max(0, (s.cargo[g]?.qty ?? 0) - (M.questNeed(s, g)?.n ?? 0)); let best = { n: 0, dues: [], end: s.day };
	const better = (a, b) => { if (a.n !== b.n) return a.n > b.n; const i = a.dues.findIndex((d, k) => d !== b.dues[k]); return i >= 0 ? a.dues[i] < b.dues[i] : a.end < b.end; };
	const order = (jobs, port, on, end, bought, result) => {
		if (!jobs.length) { const r = { ...result, end }; if (better(r, best)) best = r; return; }
		for (const j of jobs) {
			if (j.after && !bought.includes(j.after)) continue;
			const at = go(port, j.port, on).filter(d => d <= j.by); if (!at.length) continue;
			order(jobs.filter(x => x !== j), j.port, at, j.after === undefined ? end : at[0], j.buy ? [...bought, j.buy] : bought, result);
		}
	};
	for (let mask = 1; mask < 1 << contracts.length; mask++) {
		const list = contracts.filter((_, i) => mask >> i & 1), result = { n: list.length, dues: list.map(c => c.due).sort((a, b) => a - b) }; if (result.n < best.n) continue;
		const source = (i, jobs, used) => {
			if (i === list.length) { order(jobs, s.portId, [s.day], s.day, [], result); return; }
			const c = list[i], give = after => ({ port: c.toPortId, by: c.due, after });
			if (c.sealed) return source(i + 1, [...jobs, give(null)], used);
			if ((used[c.goodId] ?? 0) + c.qty <= spare(c.goodId)) source(i + 1, [...jobs, give(null)], { ...used, [c.goodId]: (used[c.goodId] ?? 0) + c.qty });
			for (const port of M.openPorts(s)) if (M.isSold(s, port, c.goodId)) source(i + 1, [...jobs, { port, by: last, buy: `${i + 1}` }, give(`${i + 1}`)], used);
		};
		source(0, [], {});
	}
	return best;
}
const r = M.stream(810), pick = list => list[Math.floor(r() * list.length)], upTo = n => Math.floor(r() * (n + 1));
test('the best route agrees with an exhaustive search, two contracts for the same goods included', () => {
	let kept = 0, lost = 0, shared = 0;
	for (let i = 0; i < 1200; i++) {
		const s = M.makeState({ quest: pick(['q_ch1_02', 'q_ch1_03', 'q_ch2_01', null]), day: 1 + upTo(80), trust: 60, shipId: pick(M.SHIP_IDS), cargo: {} }), open = M.openPorts(s), goods = M.GOOD_IDS.filter(g => M.isOpen(s, M.GOODS[g].madeAt)), same = pick(goods);
		s.portId = pick(open); for (const g of new Set([same, pick(goods)])) { const qty = upTo(12); if (qty) s.cargo[g] = { qty, cost: qty * 10 }; }
		const dues = [...Array(16).keys()].map(n => s.day + n).sort(() => r() - 0.5), deal = (k, goodId) => ({ contractId: `c${k}`, toPortId: pick(open), goodId, qty: 1 + upTo(5), due: dues[k], sealed: false });
		const list = [deal(0, same), deal(1, same), ...Array.from({ length: upTo(1) }, () => ({ ...deal(2, pick(goods)), sealed: r() < 0.5 }))], want = search(s, list), got = M.bestRoute(s, list);
		assert.deepEqual(got, want, JSON.stringify({ port: s.portId, day: s.day, ship: s.shipId, cargo: s.cargo, list })); if (want.n === list.length) kept++; else lost++; if (want.n >= 2) shared++;
	}
	assert.ok(kept > 200 && lost > 200 && shared > 200, `thin sample: ${kept} ${lost} ${shared}`);
});
test('a way round can beat the straight way when the wind turns (seed 35, captain_khoi, day 92)', () => {
	// lotus_float to blue_kiln takes 2 days, and home again 4 with the south wind: day 98. By lantern_wharf the kiln is reached on day 95, with the north wind: home on day 97.
	const s = M.makeState({ quest: 'q_ch2_03', day: 92, portId: 'lotus_float', trust: 60, shipId: 'swallow_runner', cargo: {} }), c = { contractId: 'c', toPortId: 'lotus_float', goodId: 'blue_ceramics', qty: 5, due: 97, sealed: false };
	assert.equal(M.keepable(s, [c]), 1); assert.equal(M.keepable(s, [{ ...c, due: 96 }]), 0);
});
test('goods on board wait for the contract that needs them sooner (seed 1, captain_ba_sau, day 39)', () => {
	const s = M.makeState({ quest: 'q_ch1_03', day: 39, portId: 'lantern_wharf', trust: 60, shipId: 'reed_skiff', cargo: { blue_ceramics: { qty: 6, cost: 60 } } }), deal = (toPortId, due) => ({ contractId: toPortId, toPortId, goodId: 'blue_ceramics', qty: 3, due, sealed: false });
	assert.equal(M.keepable(s, [deal('salt_dune', 42), deal('lotus_float', 45), deal('lantern_wharf', 53)]), 3);
});
