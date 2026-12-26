// Tavern, warehouse, moneylender, jobs and the story of chapter 2. node --test scripts/crowns-cargo/tests/places.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { FACES } from '../../../public/playable/crowns-cargo/art/sheets.js';
import { EFFECTS, FOES, MANNERS } from '../../../public/playable/crowns-cargo/data/battle.js';
import { JOBS } from '../../../public/playable/crowns-cargo/data/jobs.js';
import { FLEE_MOST, LOAN, OFFICERS, OFFICERS_MOST, ROGUES, STANDING, STORE, TAVERN } from '../../../public/playable/crowns-cargo/data/places.js';
import { BEATS, KALFAS } from './story.engine.mjs';
import places from '../../../public/playable/crowns-cargo/i18n/places.en.js';
import tale from '../../../public/playable/crowns-cargo/i18n/story2.en.js';
import words from './words.mjs';
import { caught, hunted, keep, lapse, newBoard, offersOn, openBounties, ready, refresh, schedule, takeJob, warnings } from '../../../public/playable/crowns-cargo/sys/jobs.js';
import { battleEffects, borrow, daysWith, dismiss, emptyStore, enlarge, fleeWith, forHire, hire, jobExtra, levelOf, loanLimit, loanOffers, loanOn, putIn, reduced, repayLoan, rumours, standing, standingAfter, storePlan, takeOut, tavernTurn, wages } from '../../../public/playable/crowns-cargo/sys/places.js';
import { accept2, arrived, business2, choose, fought, keepsakes, meeting2, newStory2, pickVars, read, readStory2, report, rewardOf, show, sold, step2, stopped, turned } from './story.engine.mjs';
import { daysPass } from '../../../public/playable/crowns-cargo/sys/days.js';
import { door, newDoor } from '../../../public/playable/crowns-cargo/sys/doors.js';
import { stream } from '../../../public/playable/crowns-cargo/core/rng.js';

const GAME = new URL('../../../public/playable/crowns-cargo/', import.meta.url);
// A stand-in for the sea of step 3: near inside one region, about a month across.
const SPOT = { lisbon: [0, 0], seville: [0, 3], london: [0, 10], amsterdam: [0, 12], venice: [0, 17], havana: [1, 0], veracruz: [1, 5], cartagena: [1, 7], salvador: [1, 18] }, PORTS = Object.keys(SPOT);
const days = (a, b) => (a === b ? 0 : SPOT[a][0] !== SPOT[b][0] ? 28 + (SPOT[a][1] + SPOT[b][1]) % 13 : Math.max(3, Math.abs(SPOT[a][1] - SPOT[b][1])));
const MAKES = { lisbon: ['wine', 'salt'], seville: ['oil', 'saffron'], london: ['cloth'], amsterdam: ['clocks'], venice: ['glass'], havana: ['tobacco'], cartagena: ['emeralds'], veracruz: ['cocoa'], salvador: ['sugar'] };
const PRICES = { wine: 25, salt: 15, oil: 24, saffron: 110, cloth: 55, clocks: 140, glass: 66, tobacco: 40, emeralds: 260, cocoa: 60, sugar: 30 }, price = (port, good) => PRICES[good] + port.length;
const ctx = (over = {}) => { const c = { seed: 7, port: 'lisbon', day: 60, ports: PORTS, days, price, hold: 60, level: 0, bounties: [], taken: [], ...over }; return { ...c, makes: MAKES[c.port] }; };
const seeds = Array.from({ length: 80 }, (_, i) => i * 97 + 5);

// ---- texts and data

test('every text that data and rules name exists, and no name stands in two tables', () => {
	const need = [];
	for (const id of Object.keys(OFFICERS)) need.push(...['', '.role', '.does', '.who', '.pitch', '.hired', '.gone', '.log'].map(x => `officer.${id}${x}`));
	for (const [id, r] of Object.entries(ROGUES)) need.push(id, r.ship.nameKey, ...['who', 'how', 'wanted', 'hail', 'won', 'lost', 'away'].map(x => `${id}.${x}`), `rumour.${id}.1`, `rumour.${id}.2`);
	for (const p of PORTS.slice(3)) need.push(`gov.${p}`, `gov.${p}.role`, `gov.idle.${p}`, `port.${p}.sub`, ...[1, 2, 3, 4].map(n => `say.${p}.${n}`));
	for (let i = 1; i <= TAVERN.tales; i++) need.push(`rumour.tale.${i}`);
	for (let i = 1; i <= JOBS.passenger.people; i++) need.push(`who.${i}`, `who.${i}.bye`, `guest.${i}`);
	for (let i = 1; i <= JOBS.letter.people; i++) need.push(`letter.${i}`);
	for (let i = 0; i < STANDING.levels.length; i++) need.push(`standing.${i}`);
	for (const k of ['deliver', 'passenger', 'letter', 'bounty']) need.push(`job.${k}`, `job.${k}.do`, `job.risk.${k}`);
	for (const k of ['full', 'lapsed', 'late', 'alone', 'tight', 'room', 'coins']) need.push(`job.warn.${k}`);
	for (const t of LOAN.terms) need.push(`loan.${t.id}`);
	for (const [id, b] of Object.entries(BEATS)) need.push(`task2.${id}`, `task2.${id}.do`, `task2.${id}.report`, `story2.${id}`, `story2.${id}.title`, `story2.${id}.go`, `pick.${id}`, ...Object.keys(b.choice.options).flatMap(o => [`pick.${o}`, `pick.${o}.does`, `pick.${o}.done`]));
	need.push('task2.passenger.offer', KALFAS.ship.nameKey, KALFAS.escort.nameKey, 'meet2.own', 'meet2.borrowed', 'next2.report.wake');
	for (const key of need) assert.ok(Object.hasOwn(words, key), key);
	for (const key of Object.keys(places)) assert.ok(!Object.hasOwn(tale, key), `twice: ${key}`);
});
test('the numbers in the texts are the numbers of the rules', () => {
	assert.equal(OFFICERS.gunner.show, Math.round(100 - 100 * OFFICERS.gunner.does.battle.reload));
	assert.equal(OFFICERS.carpenter.show, Math.round(100 * OFFICERS.carpenter.does.battle.repair - 100));
	assert.equal(OFFICERS.sailmaker.show, Math.round(100 - 100 * OFFICERS.sailmaker.does.battle.sails));
	assert.equal(OFFICERS.purser.show, 100 * OFFICERS.purser.does.jobs);
	assert.equal(OFFICERS.boatswain.show, 100 * OFFICERS.boatswain.does.flee);
	assert.equal(OFFICERS.pilot.does.days, 10); // "one day less for every ten"
	assert.equal(OFFICERS_MOST, 2); // "Two at a time"
	assert.match(places['rogues.done'], /three/i); assert.equal(Object.keys(ROGUES).length, 3);
});
test('the choices of the chapter tell their true effect', () => {
	const fill = (id, key) => ['does', 'done'].map(x => tale[`pick.${key}.${x}`].replace(/\{(\w+)\}/g, (slot, name) => pickVars(id, key)[name] || slot)).join(' ');
	const told = Object.entries(BEATS).flatMap(([id, b]) => Object.keys(b.choice.options).map(key => [key, fill(id, key)]));
	for (const [key, text] of told) assert.doesNotMatch(text, /[{}]/, key);
	const all = Object.fromEntries(told);
	for (const [key, part] of [['own', '+2'], ['borrowed', '150 coins'], ['gift', '12 cocoa'], ['price', '350 coins'], ['powder', '15%'], ['rook', '200 coins'], ['rook', 'other 300'], ['alone', '500 coins'], ['aboard', '15% quicker'], ['stay', '+2']]) assert.ok(all[key].includes(part), `${key}: ${all[key]}`);
});
test('people have the faces that were painted for them, and pirates fight as the battle knows it', () => {
	const faces = [...Object.keys(OFFICERS).map(id => `officer-${id}`), ...Object.values(ROGUES).map(r => r.face), ...Object.values(BEATS).flatMap(b => [b.face, b.offerFace].filter(Boolean)), ...PORTS.map(p => `governor-${p}`)];
	for (const f of faces) assert.ok(FACES[f] && existsSync(new URL(`art/${FACES[f]}`, GAME)), f);
	for (const r of [...Object.values(ROGUES).map(x => x.ship), KALFAS.ship]) assert.ok(FOES[r.sprite] && MANNERS[r.manner] && r.level === 3, r.id);
	const shot = { flett: 'chain', martis: 'round', kalfas: 'grape' };
	for (const [id, r] of Object.entries(ROGUES)) { assert.equal(MANNERS[r.ship.manner].answer, shot[id]); assert.match(places[`${id}.how`].toLowerCase(), new RegExp(shot[id])); assert.match(places[`rumour.${id}.2`].toLowerCase(), new RegExp(shot[id])); }
	const effects = [...Object.values(OFFICERS).map(o => o.does.battle ?? {}), ...Object.values(BEATS).flatMap(b => Object.values(b.choice.options).map(o => o.effects ?? {})), { round: 1 }];
	for (const e of effects) for (const key of Object.keys(e)) assert.ok(Object.hasOwn(EFFECTS, key), key);
});
test('nothing in these files makes its own chance or its own time', () => {
	for (const f of ['sys/places', 'data/places', 'sys/jobs', 'data/jobs', 'sys/story', 'sys/saga', 'data/tale.estrela']) assert.doesNotMatch(readFileSync(new URL(`${f}.js`, GAME), 'utf8'), /Math\.random|Date\b|localStorage|window|document/);
});

// ---- tavern

test('every port has somebody for hire, and everybody can be found again', () => {
	for (const p of PORTS) assert.ok(forHire(p, []).length >= 1, p);
	for (const [id, o] of Object.entries(OFFICERS)) for (const p of o.ports) { const a = hire(id, p, []); assert.deepEqual(a, [id]); assert.ok(forHire(p, dismiss(id, a)).includes(id)); }
});
test('two officers at most, nobody twice, nobody from the wrong port', () => {
	const two = hire('pilot', 'lisbon', hire('purser', 'lisbon', []));
	assert.equal(two.length, 2);
	assert.equal(hire('carpenter', 'seville', two), two);
	assert.equal(hire('purser', 'veracruz', ['purser']).length, 1);
	assert.equal(hire('gunner', 'venice', []).length, 0);
	assert.equal(wages(two), OFFICERS.pilot.wage + OFFICERS.purser.wage);
});
test('officers do what their card says, and no more', () => {
	assert.deepEqual(battleEffects([]), {});
	assert.deepEqual(battleEffects(['purser', 'pilot']), {});
	assert.deepEqual(battleEffects(['gunner', 'sailmaker'], { round: 1.15 }), { reload: 0.88, sails: 0.5, round: 1.15 });
	assert.ok(Math.abs(battleEffects(['gunner'], { reload: 0.5 }).reload - 0.44) < 1e-9);
	assert.deepEqual([3, 9, 10, 19, 28, 40].map(d => daysWith(d, ['pilot'])), [3, 9, 9, 18, 26, 36]);
	assert.equal(daysWith(28, ['gunner']), 28);
	assert.ok(Math.abs(fleeWith(0.5, ['boatswain']) - 0.65) < 1e-9);
	assert.equal(fleeWith(0.9, ['boatswain']), FLEE_MOST);
	assert.equal(fleeWith(0.97, ['boatswain']), 0.97); // help never makes it worse
	assert.equal(jobExtra(400, ['purser']), 40); assert.equal(jobExtra(400, []), 0);
});
test('rumours about events and prices are true, and news comes first', () => {
	const usual = { lisbon: { wine: 14 }, london: { wine: 28, cloth: 37 }, havana: { wine: 40 } }, prices = { lisbon: { wine: 30 }, london: { wine: 27, cloth: 38 }, havana: { wine: 50 } };
	const events = [{ id: 'l1', port: 'london', good: 'cloth', up: true, start: 45, end: 66 }, { id: 'h1', port: 'havana', good: 'wine', up: false, start: 30, end: 50 }, { id: 'far', port: 'havana', good: 'wine', up: true, start: 99, end: 120 }, { id: 'own', port: 'lisbon', good: 'wine', up: true, start: 40, end: 60 }, { id: 'old', port: 'london', good: 'wine', up: true, start: 10, end: 39 }];
	for (const seed of seeds) {
		const all = rumours({ seed, port: 'lisbon', day: 40, events, prices, usual });
		assert.deepEqual(all, rumours({ seed, port: 'lisbon', day: 40, events, prices, usual }));
		assert.ok(all.length >= 1 && all.length <= 1 + TAVERN.more);
		assert.deepEqual(all.slice(0, 2).map(x => [x.key, x.event.id]), [['rumour.now.down', 'h1'], ['rumour.soon.up', 'l1']]);
		for (const x of all) assert.ok(Object.hasOwn(words, x.key), x.key);
		const known = rumours({ seed, port: 'lisbon', day: 40, events, known: ['h1', 'l1'], prices, usual, beaten: Object.keys(ROGUES) });
		assert.deepEqual(known[0], { key: 'rumour.price', vars: { port: 'havana', good: 'wine', n: 50, date: 40 } });
		assert.ok(!rumours({ seed, port: 'lisbon', day: 40, events, known: ['h1', 'l1'], prices: { ...prices, lisbon: { wine: 50 } }, usual }).some(x => x.key === 'rumour.price')); // nobody praises a price that is no better than here
		assert.ok(known.every(x => !Object.keys(ROGUES).some(id => x.key.includes(`.${id}.`))));
	}
	assert.equal(tavernTurn(0), 0); assert.equal(tavernTurn(TAVERN.fresh), 1);
});

test('nobody stands on one board twice, or on the board and aboard', () => {
	const cities = ['london', 'lisbon', 'seville', 'amsterdam', 'venice'];
	for (let seed = 1; seed < 400; seed++) {
		const ctx = { seed, port: 'london', ports: cities, days: () => 9, makes: ['cloth'], price: () => 50, hold: 40, level: 0, taken: [] }; let board = newBoard();
		for (let day = 1; day < 60; day += 7) { board = refresh(board, { ...ctx, day }); const people = [...offersOn(board), ...ctx.taken].filter(j => ['passenger', 'letter'].includes(j.kind)).map(j => `${j.kind}${j.who}`); assert.equal(new Set(people).size, people.length, `seed ${seed}, day ${day}`); if (!ctx.taken.length && offersOn(board).length) { ctx.taken = offersOn(board).slice(0, 1); board = { ...board, slots: board.slots.map(x => (x.job === ctx.taken[0] ? { empty: day } : x)) }; } }
	}
	const twin = { id: 'london.1', kind: 'passenger', from: 'london', to: 'lisbon', who: 1, pay: 45, until: 90, last: 99 }, old = { serial: 3, slots: [{ job: twin }, { job: { ...twin, id: 'london.2', to: 'seville' } }] };
	assert.deepEqual(refresh(old, { seed: 1, port: 'london', day: 5, ports: cities, days: () => 9, makes: [], price: () => 50, hold: 40, level: 0 }).slots.slice(0, 2), old.slots); // an offer in an old save stays as it is
});
test('the word about a drop in standing comes only where it dropped', () => {
	const job = { id: 'a.1', kind: 'letter', from: 'london', to: 'lisbon', who: 1, pay: 40, until: 5, last: 9 }, at = standing => ({ day: 10, jobs: [job], loan: null, standing });
	assert.deepEqual(daysPass(at({})).fell, []); assert.deepEqual(daysPass(at({ london: 2 })).fell, ['london']);
});

// ---- standing

test('standing grows with kept jobs, stops at the top and never falls below a stranger', () => {
	assert.deepEqual([0, 1, 2, 4, 5, 9, 12].map(levelOf), [0, 0, 1, 1, 2, 3, 3]);
	assert.equal(standingAfter(0, -1), 0); assert.equal(standingAfter(undefined, 1), 1); assert.equal(standingAfter(STANDING.most, 2), STANDING.most);
	assert.deepEqual(standing(3), { level: 1, discount: 0.03, next: 2 });
	assert.equal(standing(12).next, null);
	assert.equal(reduced(100, 0), 100); assert.equal(reduced(100, 9), 90); assert.equal(reduced(1, 9), 1);
	for (let p = 1; p <= 12; p++) assert.ok(reduced(377, p) <= reduced(377, p - 1));
});

// ---- warehouse

test('the warehouse loses nothing and makes nothing, whatever is moved', () => {
	for (const seed of seeds) {
		const r = stream(seed), goods = ['wine', 'cloth', 'clocks'];
		let store = { size: 1, goods: {} }, cargo = { wine: { n: 31, paid: 417 }, cloth: { n: 9, paid: 333 }, clocks: { n: 4, paid: 0 } };
		const sum = () => goods.map(g => [(cargo[g]?.n ?? 0) + (store.goods[g]?.n ?? 0), (cargo[g]?.paid ?? 0) + (store.goods[g]?.paid ?? 0)]), all = sum();
		for (let i = 0; i < 60; i++) {
			const g = goods[Math.floor(r() * 3)], n = Math.floor(r() * 14) - 1, done = r() < 0.5 ? putIn(store, cargo, g, n) : takeOut(store, cargo, g, n, 44 - Object.values(cargo).reduce((s, c) => s + c.n, 0));
			if (done) ({ store, cargo } = done);
			assert.deepEqual(sum(), all);
			assert.ok(storePlan(store).free >= 0);
			for (const c of [...Object.values(cargo), ...Object.values(store.goods)]) assert.ok(c.n > 0 && c.paid >= 0);
		}
	}
});
test('no key, no store; the room grows in two steps, for the price that is shown', () => {
	const cargo = { wine: { n: 5, paid: 70 } };
	assert.equal(putIn(emptyStore(), cargo, 'wine', 5), null);
	assert.equal(enlarge(emptyStore(), STORE.cost[0] - 1), null);
	const one = enlarge(emptyStore(), 9999);
	assert.equal(one.cost, storePlan(emptyStore()).next.cost);
	const held = putIn(one.store, cargo, 'wine', 5).store, two = enlarge(held, 9999, 9);
	assert.equal(two.cost, reduced(STORE.cost[1], 9));
	assert.deepEqual(two.store.goods, { wine: { n: 5, paid: 70 } });
	assert.equal(storePlan(two.store).next, null); assert.equal(enlarge(two.store, 9999), null);
	assert.equal(takeOut(held, {}, 'wine', 5, 4), null);
	assert.equal(putIn(one.store, cargo, 'wine', 2.5), null);
	assert.deepEqual(cargo, { wine: { n: 5, paid: 70 } }); // the old values stay as they were
});

// ---- moneylender

test('a loan costs exactly what the screen said, in time and late', () => {
	for (const worth of [0, 90, 700, 1333, 5000, 1e6]) {
		const offers = loanOffers(worth, 30);
		assert.ok(offers.length >= 2);
		for (const o of offers) {
			assert.ok(o.sum <= loanLimit(worth) && o.sum >= LOAN.step && o.sum % LOAN.step === 0);
			assert.equal(o.back, o.sum + o.fee); assert.equal(o.lateBack, o.back + o.raise); assert.ok(o.raise <= o.fee);
			const loan = borrow(o, 30);
			assert.equal(loan.due, o.due); assert.equal(loan.owed, o.back);
			assert.equal(loanOn(loan, o.due), loan); // the last day is still in time
			let late = loanOn(loan, o.due + 1);
			for (let d = 2; d < 900; d += 50) late = loanOn(late, o.due + d);
			assert.equal(late.owed, o.lateBack); // once, and never again
			assert.deepEqual(loanOffers(1e6, 40, late), []);
			assert.deepEqual(repayLoan(late, 1e6), { loan: null, paid: o.lateBack });
		}
	}
});
test('the limit grows with worth, and a loan can be paid in parts but never beyond the purse', () => {
	assert.equal(loanLimit(0), LOAN.least); assert.ok(loanLimit(3000) > loanLimit(1500)); assert.equal(loanLimit(1e7), LOAN.most);
	let loan = borrow(loanOffers(2500, 0).at(-1), 0);
	const owed = loan.owed, first = repayLoan(loan, 70, 500);
	assert.equal(first.paid, 70); assert.equal(first.loan.owed, owed - 70);
	loan = loanOn(first.loan, 500);
	assert.equal(loan.owed, owed - 70 + first.loan.raise);
	assert.equal(repayLoan(null, 50).paid, 0); assert.equal(repayLoan(loan, 50, -5).paid, 0); assert.equal(loanOn(null, 9), null);
	assert.ok(LOAN.terms.at(-1).days >= 80 && LOAN.terms[0].days >= 40); // there and back across the ocean; one way
});

// ---- jobs

test('an offer never changes while it stands on the board, however often and when we look', () => {
	for (const seed of seeds) for (const port of ['lisbon', 'havana', 'salvador']) {
		let board = refresh(newBoard(), ctx({ seed, port })), seen = new Map(offersOn(board).map(j => [j.id, JSON.stringify(j)]));
		assert.ok(offersOn(board).length >= 1 && offersOn(board).length <= JOBS.offers);
		for (let day = 60; day < 160; day += 3) {
			board = refresh(JSON.parse(JSON.stringify(board)), ctx({ seed, port, day, hold: 40 + day, level: day % 4, bounties: openBounties([], []) })); // the save, another ship, another standing
			assert.deepEqual(refresh(board, ctx({ seed, port, day })), board);
			for (const j of offersOn(board)) { if (seen.has(j.id)) assert.equal(JSON.stringify(j), seen.get(j.id)); seen.set(j.id, JSON.stringify(j)); assert.ok(day <= j.until); }
			for (const [id, text] of seen) if (day <= JSON.parse(text).until) assert.ok(offersOn(board).some(j => j.id === id), 'no offer goes before its day');
		}
	}
});
test('every offer can be kept from the port that makes it, until its own last day on the board', () => {
	const kinds = {};
	for (const seed of seeds) for (const port of PORTS) for (const j of offersOn(refresh(newBoard(), ctx({ seed, port, bounties: openBounties([], ['wake']) })))) {
		kinds[j.kind] = (kinds[j.kind] ?? 0) + 1;
		assert.deepEqual(warnings(j, { at: port, day: j.until, taken: [], days, hold: 60, coins: 9999 }), [], JSON.stringify(j));
		assert.ok(j.pay > 0 && j.pay % 5 === 0);
		if (j.kind === 'deliver') { assert.ok(j.n >= 2 && j.n <= 24 && j.pay > j.n * j.usual * 1.1 && MAKES[port].includes(j.good) && j.to !== port); assert.equal(j.each, Math.floor(j.pay / j.n)); }
	}
	for (const k of ['deliver', 'passenger', 'letter', 'bounty']) assert.ok(kinds[k] > 40, `${k}: ${kinds[k]}`);
});
test('a taken job leaves an empty place for some days, and the same offers stay beside it', () => {
	const c = ctx({ seed: 3 }), board = refresh(newBoard(), c), [job, ...rest] = offersOn(board), view = { at: 'lisbon', day: 60, taken: [], days, hold: 60, coins: 999 };
	const got = takeJob(board, job.id, view);
	assert.deepEqual(got.taken, [job]); assert.deepEqual(offersOn(refresh(got.board, c)), rest);
	assert.equal(takeJob(got.board, job.id, view), null);
	assert.ok(offersOn(refresh(got.board, { ...c, day: 60 + JOBS.fresh, taken: got.taken })).length >= rest.length);
	assert.equal(offersOn(board).length, rest.length + 1); // the old board is untouched
});
const JOB = (id, to, last, more = {}) => ({ id, kind: 'letter', from: 'lisbon', to, pay: 50, last, until: 70, who: 1, ...more });
test('the schedule finds the best order, by trying them all', () => {
	for (const seed of seeds) {
		const r = stream(`s${seed}`), jobs = [0, 1, 2, 3].map(i => JOB(`j${i}`, PORTS[Math.floor(r() * PORTS.length)], 60 + Math.floor(r() * 90)));
		let best = -Infinity;
		const go = (left, at, day, spare) => { if (!left.length) best = Math.max(best, spare); left.forEach((j, i) => { const d = day + days(at, j.to); go(left.filter((_, k) => k !== i), j.to, d, Math.min(spare, j.last - d)); }); };
		go(jobs, 'lisbon', 60, Infinity);
		const plan = schedule({ at: 'lisbon', day: 60, jobs, days });
		assert.equal(plan.spare, best); assert.equal(plan.ok, best >= 0); assert.equal(new Set(plan.order).size, 4);
	}
	const mid = schedule({ at: 'lisbon', day: 0, jobs: [{ ...JOB('b', 'havana', 99), kind: 'bounty', who: 'flett' }], days });
	assert.equal(mid.spare, 99 - Math.min(days('lisbon', 'havana'), days('lisbon', 'veracruz')) - days('havana', 'veracruz'));
	assert.deepEqual(schedule({ at: 'lisbon', day: 0, jobs: [], days }), { ok: true, spare: Infinity, order: [] });
});
test('we are warned before a job that cannot be kept with those already taken, and have to say yes twice', () => {
	const letter = JOB('x', 'london', 72), havana = JOB('h', 'havana', 60 + days('lisbon', 'havana') + 2), view = { at: 'lisbon', day: 60, taken: [havana], days, hold: 60, coins: 100 }, board = { serial: 1, slots: [{ job: letter }] };
	const keys = (job, v) => warnings(job, v).map(w => w.key);
	assert.deepEqual(keys(letter, view), ['late']);
	assert.equal(takeJob(board, 'x', view), null); assert.ok(takeJob(board, 'x', view, true));
	assert.deepEqual(keys(letter, { ...view, taken: [] }), ['tight']);
	assert.deepEqual(keys(letter, { ...view, taken: [], day: 71 }), ['lapsed', 'alone']);
	assert.equal(takeJob(board, 'x', { ...view, taken: [], day: 71 }, true), null);
	assert.deepEqual(keys(JOB('y', 'seville', 99), { ...view, taken: [1, 2, 3].map(i => JOB(`${i}`, 'seville', 99)) }), ['full']);
	const goods = JOB('g', 'seville', 99, { kind: 'deliver', good: 'wine', n: 20 });
	assert.deepEqual(warnings(goods, { ...view, taken: [{ ...goods, id: 'g2', n: 50 }], cost: 300 }).map(w => [w.key, w.vars]), [['room', { n: 70, of: 60 }], ['coins', { n: 300 }]]);
});
test('jobs are kept on the last day, broken the day after, and cost one step of standing, not more', () => {
	const goods = JOB('g', 'seville', 80, { kind: 'deliver', good: 'wine', n: 10 }), mail = JOB('m', 'seville', 80), taken = [goods, mail];
	assert.deepEqual(ready(taken, { at: 'seville', day: 80, cargo: { wine: 9 } }), [mail]);
	assert.deepEqual(ready(taken, { at: 'london', day: 80, cargo: { wine: 10 } }), []);
	const done = keep(taken, 'g', { at: 'seville', day: 80, cargo: { wine: 12 } });
	assert.deepEqual([done.take, done.standing, done.taken], [{ wine: 10 }, { lisbon: 1 }, [mail]]);
	assert.equal(keep(taken, 'g', { at: 'seville', day: 81, cargo: { wine: 12 } }), null);
	assert.deepEqual(lapse(taken, 80), { taken, broken: [], standing: {} });
	assert.deepEqual(lapse(taken, 81), { taken: [], broken: taken, standing: { lisbon: -2 } });
	assert.deepEqual(lapse([], 81).standing, {});
});
test('a hunted pirate waits between her two ports, once, and only sinking or boarding pays', () => {
	assert.deepEqual(openBounties([], []), ['flett', 'martis']); assert.deepEqual(openBounties(['flett'], ['wake']), ['martis', 'kalfas']);
	const job = offersOn(refresh(newBoard(), ctx({ port: 'havana', bounties: openBounties([], []) }))).find(j => j.kind === 'bounty');
	assert.equal(job.who, 'flett');
	assert.ok(hunted([job], { from: 'veracruz', to: 'havana', day: 70 }) && hunted([job], { from: 'havana', to: 'veracruz', day: job.last }));
	assert.equal(hunted([job], { from: 'havana', to: 'veracruz', day: job.last + 1 }), null); assert.equal(hunted([job], { from: 'havana', to: 'cartagena', day: 70 }), null);
	assert.equal(caught([job], { sunk: [], boarded: [] }), null);
	assert.deepEqual(caught([job], { boarded: ['flett'] }), { taken: [], job, standing: { havana: 1 } });
	for (const seed of seeds) assert.ok(!offersOn(refresh(newBoard(), ctx({ seed, port: 'havana', bounties: openBounties([], [], [job]), taken: [job] }))).some(j => j.kind === 'bounty'));
});

// ---- chapter 2

const here = (at, cargo = {}, free = 40) => ({ at, cargo, free });
/** Plays the chapter with one choice in each beat. battle(try) = 'win' | 'lose' | 'turn' */
function play(pick, battle) {
	let s = newStory2(), coins = 0, fights = 0;
	const stand = {}, goods = {}, add = gain => { coins += gain.coins ?? 0; for (const [p, n] of Object.entries(gain.standing ?? {})) stand[p] = (stand[p] ?? 0) + n; for (const [g, n] of Object.entries(gain.goods ?? {})) goods[g] = n; };
	const settle = (at, cargo) => { const id = s.id, b = BEATS[id], done = report(s, b.choice.at === 'report' ? pick[id] : undefined, here(at, cargo)); assert.ok(done, id); add(done.gain); s = done.story; };
	s = sold(s, { at: 'havana', good: 'wine', n: 5 }); assert.equal(business2(s, here('havana')), null);
	s = sold(sold(s, { at: 'lisbon', good: 'wine', n: 50 }), { at: 'havana', good: 'sugar', n: 50 }); assert.equal(s.sold, 5);
	s = sold(s, { at: 'havana', good: 'clocks', n: 30 }); settle('havana');
	assert.equal(business2(s, here('veracruz')), null); settle('veracruz', { clocks: 1 });
	assert.equal(arrived(s, { at: 'cartagena' }).stage, 'offer'); s = accept2(s, here('veracruz')); s = arrived(s, { at: 'cartagena' }); settle('cartagena');
	let c = choose(s, pick.wake, here('cartagena')); add(c.gain); s = c.story;
	for (let i = 0; s.stage === 'active'; i++) {
		assert.ok(i < 20); const m = meeting2(s, { to: 'salvador' }); assert.ok(m); assert.equal(meeting2(s, { to: 'havana' }), null); fights++;
		const how = battle(i, m);
		s = how === 'win' ? fought(s, { outcome: 'won', sunk: ['kalfas'] }) : how === 'lose' ? fought(s, { outcome: 'lost' }) : how === 'show' ? show(s) : turned(s);
	}
	settle('salvador'); c = choose(s, pick.moves, here('salvador')); add(c.gain); s = arrived(c.story, { at: 'lisbon' }); settle('lisbon');
	return { s, coins, stand, goods, fights };
}
const A = { chairs: 'own', clock: 'gift', passenger: 'planks', wake: 'alone', moves: 'aboard' }, B = { chairs: 'borrowed', clock: 'price', passenger: 'powder', wake: 'rook', moves: 'stay' };
test('the chapter can be played to its end with every choice, and every choice changes something', () => {
	const a = play(A, () => 'win'), b = play(B, () => 'win');
	assert.equal(a.s.id, 'done'); assert.equal(b.s.stage, 'done'); assert.deepEqual(a.s.chosen, A);
	assert.equal(a.coins, 200 + 0 + 200 + 500 + 600); assert.equal(b.coins, 200 + 150 + 350 + 200 + 200 + 600);
	assert.deepEqual(a.stand, { havana: 2, veracruz: 2 }); assert.deepEqual(b.stand, { salvador: 2 }); assert.deepEqual(a.goods, { cocoa: 12 });
	assert.deepEqual(keepsakes(a.s), { repairTime: 0.85 }); assert.deepEqual(keepsakes(b.s), {});
	assert.equal(step2(a.s, here('lisbon')), null);
});
test('Kalfas gets easier, and a captain who never wins a battle still finishes the chapter', () => {
	const seen = [], never = play(A, (i, m) => { seen.push(m); return m.options.includes('show') && i > 5 ? 'show' : 'lose'; });
	assert.equal(never.coins, 200 + 200 + 600); assert.equal(never.s.id, 'done');
	assert.deepEqual(seen[0].options, ['fight', 'turn']); assert.equal(seen[0].enemies.length, 2); assert.equal(seen[1].enemies.length, 1);
	for (let i = 1; i < seen.length; i++) assert.ok(seen[i].hard <= seen[i - 1].hard && seen[i].hard >= KALFAS.least);
	assert.equal(play(B, i => (i ? 'show' : 'turn')).fights, 2); // also one who only turns back
	assert.equal(seen[0].repairs, 1); assert.equal(seen[0].name, 'own');
	let s = readStory2({ id: 'wake', stage: 'active', chosen: B }), m = meeting2(s, { to: 'salvador' });
	assert.equal(m.enemies.length, 1); assert.deepEqual(m.effects, { round: 1.15 }); assert.equal(m.name, 'borrowed'); assert.equal(rewardOf(s), 200);
	assert.equal(show(s), s); // not before we have met him
	s = fought(s, { outcome: 'retreated', sunk: ['escort'], boarded: [] }); assert.equal(s.stage, 'active');
	assert.equal(fought(s, { outcome: 'retreated', boarded: ['kalfas'] }).stage, 'report'); // what counts is Kalfas, not the word "won"
});
test('a full hold never blocks the reward, and nothing is paid twice', () => {
	const s = { ...newStory2(), id: 'clock' }, full = here('veracruz', { clocks: 1 }, 0);
	assert.equal(stopped(s, 'gift', full), 'room'); assert.equal(report(s, 'gift', full), null);
	const paid = report(s, 'price', full);
	assert.deepEqual(paid.gain, { coins: 350, take: { clocks: 1 } });
	assert.equal(report(paid.story, 'price', full), null);
	assert.equal(stopped(s, 'gift', { ...full, free: 11 }), null); // the clock makes room
	assert.equal(report(s, 'nonsense', full), null);
});
test('from every state of the chapter there is a next step with a text, and saves are read with care', () => {
	for (const id of Object.keys(BEATS)) for (const stage of ['offer', 'choose', 'active', 'report']) for (const at of PORTS) for (const cargo of [{}, { clocks: 2 }]) {
		const s = readStory2({ id, stage, sold: 3 }), step = step2(s, here(at, cargo));
		assert.ok(Object.hasOwn(tale, step.key), `${id} ${stage} ${at}: ${step.key}`);
		assert.ok(PORTS.includes(step.to)); if (step.go === 'map') assert.notEqual(step.to, at, `${id} ${stage} ${at}`);
	}
	for (const bad of [null, undefined, 5, {}, { id: 'toString' }, { id: 'chairs', stage: 'done', sold: 'x' }, { id: 'chairs', stage: 'report', sold: 2 }]) { const s = readStory2(bad); assert.equal(s.id, 'chairs'); assert.equal(s.stage, 'active'); }
	assert.equal(readStory2({ id: 'chairs', sold: 99 }).stage, 'report');
	const s = play(A, () => 'win').s; assert.deepEqual(readStory2(JSON.parse(JSON.stringify(s))), s);
});
test('the doors open one at a time, and stay open', () => {
	const at = (id, trips, port = 'lisbon', ended = 9) => ({ quest: { id }, trips, at: port, ended: id === 'done' ? { trips: ended } : null }), ids = ['tavern', 'warehouse', 'money', 'board'];
	const shut = s => ids.filter(id => !door(s, id).open);
	assert.deepEqual(shut(at('cargo', 0)), ids); assert.equal(newDoor(at('cargo', 0)), null);
	assert.deepEqual(shut(at('letters', 1, 'london')), ['warehouse', 'money', 'board']); assert.equal(newDoor(at('letters', 1, 'london')), 'tavern');
	assert.equal(newDoor(at('magpie', 5, 'london')), null);
	const steps = [0, 1, 2, 3, 40].map(n => at('done', 9 + n));
	assert.deepEqual(steps.map(newDoor), ['board', 'warehouse', 'money', null, null]);
	assert.deepEqual(steps.map(s => shut(s).length), [2, 1, 0, 0, 0]);
	assert.equal(door(steps[0], 'money').left, 2); assert.equal(door(at('letters', 3), 'money').left, null);
	for (const id of ['market', 'shipyard', 'governor']) assert.ok(door(at('cargo', 0), id).open);
	for (const k of ['tavern', 'board', 'warehouse', 'money']) assert.ok(Object.hasOwn(words, `door.${k}.open`));
	for (const k of ['tavern', 'warehouse', 'money']) assert.ok(Object.hasOwn(words, `door.${k}.shut`) && Object.hasOwn(words, `door.${k}.when`));
});
test('every beat leaves a card, a reload keeps it, and reading it takes it away', () => {
	let s = newStory2(); assert.equal(s.card, 'start'); assert.deepEqual(readStory2(JSON.parse(JSON.stringify(s))), s); assert.equal(read(s).card, null);
	const end = play(A, () => 'win').s; assert.equal(end.card, 'moves'); assert.equal(read(end).card, 'end'); assert.deepEqual(readStory2({ ...read(end) }), read(end)); assert.equal(read(read(end)).card, null);
	assert.equal(readStory2({ id: 'clock', card: 'moves' }).card, null); assert.equal(readStory2({ id: 'clock', card: 'chairs' }).card, 'chairs'); assert.equal(readStory2({ id: 'clock' }).card, null);
	for (const id of ['start', ...Object.keys(BEATS)]) for (const x of ['', '.title', '.go']) assert.ok(Object.hasOwn(tale, `story2.${id}${x}`), id + x);
	for (const id of ['rook', 'bell']) for (const x of ['', '.title', '.ask']) assert.ok(Object.hasOwn(tale, `story2.${id}${x}`), id + x);
	for (const b of Object.values(BEATS)) for (const key of Object.keys(b.choice.options)) assert.ok(Object.hasOwn(tale, `end2.${key}`), key);
});
test('a letter is remembered in two ports, a passenger in one', () => {
	const make = kind => [{ id: 'q', kind, from: 'seville', to: 'lisbon', good: null, n: 0, pay: 100, last: 90, until: 70, who: 1 }];
	assert.deepEqual(keep(make('letter'), 'q', { at: 'lisbon', day: 80, cargo: {} }).standing, { seville: 1, lisbon: 1 });
	assert.deepEqual(keep(make('passenger'), 'q', { at: 'lisbon', day: 80, cargo: {} }).standing, { seville: 1 });
	assert.deepEqual(lapse(make('letter'), 91).standing, { seville: -1 }); // late: only the sender minds
});
test('every text that a screen asks for by name exists', () => {
	for (const file of ['governor', 'moneylender', 'port', 'seatalk', 'story', 'story2', 'talk', 'tale', 'tavern', 'warehouse'].filter(f => existsSync(new URL(`screens/${f}.js`, GAME)))) for (const [, key] of readFileSync(new URL(`screens/${file}.js`, GAME), 'utf8').matchAll(/\bt\('([\w.]+)'/g)) assert.ok(Object.hasOwn(words, key), `${file}: ${key}`);
});
