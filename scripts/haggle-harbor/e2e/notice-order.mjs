// Owned by QA. G4-05: a promise kept lifts a port to a new tier while a quest is handed in and a port opens. Every notice comes once, in the order of UX_FLOWS section 3.
// Banners about good news leave by themselves after 6 seconds in sight, or with the screen after 1 second; bad news and Free Trade stay until closed (ARCHITECTURE section 7).
// node scripts/haggle-harbor/e2e/notice-order.mjs [--only word]   about a minute
// Each scene starts from a save in localStorage; then only real presses. The page logs every notice in the order it comes. No debug mode.
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { load } from '../lib/paths.mjs';
import { checkInvariants, sys } from '../lib/rig.mjs';

const SAVE = 'milaan.haggleHarbor.save', q = JSON.stringify, { TEXT } = await load('i18n/index.js'), text = Object.assign({}, ...Object.values(TEXT));
const say = (key, values = {}) => text[key][0].replace(/\{(\w+)\}/g, (_, k) => values[k]), name = id => say(`name.${id}`);
const one = selector => `document.querySelector(${q(selector)})`, screen = id => one(`[data-screen="${id}"]`), DIALOGUE = one('[data-overlay="overlay_dialogue"]');
/** Logs what comes: toast, banner, strip (the stamp of a new tier), chip (the +N beside coins or trust), scene (its first line). */
const LOG = `{ const log = window.__log = [], words = e => (e?.textContent ?? '').replace(/\\s+/g, ' ').trim();
	new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) for (const e of n.nodeType === 1 ? [n, ...n.querySelectorAll('.toast, .banner, [data-overlay="overlay_dialogue"], [data-under]')] : []) {
		const kind = e.matches('.toast') ? 'toast' : e.matches('.banner') ? (e.querySelector('[data-action="close-banner"]') ? 'banner' : 'strip') : e.matches('[data-overlay="overlay_dialogue"]') ? 'scene' : e.dataset.under ? 'chip' : '';
		if (!kind || log.some(l => l.e === e)) continue;
		const entry = { e, kind, at: performance.now(), text: '' }; log.push(entry);
		const read = () => { entry.text = kind === 'scene' ? words(e.querySelector('.talk-in')) : kind === 'strip' ? words(e.querySelector('.sr')) : kind === 'banner' ? words(e.querySelector('.banner-text')) : words(e); };
		read(); if (!entry.text) requestAnimationFrame(read);
	} }).observe(document, { childList: true, subtree: true });
	/** How long each banner was in sight: shown, and no scene over it. */
	let last = performance.now(); (function watch() { const now = performance.now(), free = !document.querySelector('[data-overlay="overlay_dialogue"]'); for (const l of log) if (l.kind === 'banner' && l.e.isConnected && l.e.getClientRects().length && free) l.seen = (l.seen ?? 0) + now - last; last = now; requestAnimationFrame(watch); })(); }`;
const { check, end } = report('notice-order'), site = await serve(), browser = await launch();

const FLAGS = { metRaider: true, bossMet: false, pactReady: false, seenHeavyHint: true };
/** A promise from one port to another; the fields are those of DATA_SCHEMA. */
const promise = (no, templateId, fromPortId, toPortId, goodId, qty, rewardCoin, due) => ({ contractId: `${fromPortId}|0|${no}`, templateId, fromPortId, toPortId, goodId, qty, slots: templateId === 'contract_procure' ? 0 : qty * M.GOODS[goodId].bulk, sealed: templateId !== 'contract_procure', rewardCoin, trustDelta: M.TRUST_GAIN[templateId], due });
const steps = (quest, at) => { const all = M.questsAt(quest); Object.assign(all[quest].steps, at); return all; };
const kept = (port, n) => ({ kind: 'toast', text: say('guild.kept', { port: name(port), trust: n }) }), tier = port => ({ kind: 'strip', text: `${name(port)}, ${name('trust')}: ${name('trust_regular')}`, start: true });
const coins = n => ({ kind: 'chip', text: `+${n}` }), trust = (port, n) => ({ kind: 'chip', text: `${name(port)} · ${name('trust')} ${n < 0 ? '−' : '+'}${Math.abs(n)}` });
const reward = n => ({ kind: 'toast', text: say('story.reward', { n }) });
const done = quest => ({ kind: 'banner', brief: true, text: say('story.quest_done', { quest: say(`story.${quest}.title`) }) }), opened = port => ({ kind: 'banner', brief: true, text: say('port.opened', { port: name(port) }) }), missed = port => ({ kind: 'banner', bad: true, text: say('guild.missed', { port: name(port), trust: 8 }) });
const scene = (quest, line) => ({ kind: 'scene', text: say(`story.${quest}.l${line}`) });

const QUEST2 = { portId: 'salt_dune', day: 5, coins: 500, flags: FLAGS, encounterImmune: true, trust: { lantern_wharf: 15, lotus_float: 12, salt_dune: 14, blue_kiln: 0, agar_bay: 0 } };
const SCENES = {
	/** The second promise of q_ch1_02 is kept in salt_dune: 14 + 6 = Regular; the quest is ready; Report back opens blue_kiln. */
	'a promise handed over, then Report back at once': {
		state: M.makeState({ ...QUEST2, quest: 'q_ch1_02', cargo: { fish_sauce: { qty: 4, cost: 50 } }, contracts: [promise(1, 'contract_procure', 'salt_dune', 'salt_dune', 'fish_sauce', 4, 90, 15)], quests: steps('q_ch1_02', { s1: 1, s2: 6 }) }),
		async act(g) { await g.guild(); await g.tap('Hand over', one('[data-screen="screen_guild_hall"] .guild-active article button')); await sleep(550); await g.report(); },
		want: [kept('salt_dune', 6), coins(90), tier('salt_dune'), scene('q_ch1_02', 3), reward(160), coins(160), trust('salt_dune', 10), done('q_ch1_02'), opened('blue_kiln')],
		after: { coins: 500 + 90 + 160, trust: { ...QUEST2.trust, salt_dune: 30 } },
	},
	/** Two promises are kept by landing, 12 + 5 + 5 = Regular in one stamp; a third is missed; then the quest, whose reward lifts salt_dune as well (14 + 10). */
	'two promises kept and one missed on landing, then Report back': {
		state: M.makeState({ ...QUEST2, portId: 'lotus_float', quest: 'q_ch1_02', quests: steps('q_ch1_02', { s1: 0, s2: 6 }), contracts: [promise(0, 'contract_deliver', 'lotus_float', 'salt_dune', 'sticky_rice', 4, 45, 20), { ...promise(2, 'contract_deliver', 'lotus_float', 'salt_dune', 'sticky_rice', 4, 55, 20) }, promise(0, 'contract_deliver', 'lantern_wharf', 'lotus_float', 'fish_sauce', 4, 60, 5)] }),
		async act(g) { await g.sail('salt_dune'); await sleep(2600); await g.guild(); await g.report(); },
		want: [kept('lotus_float', 5), coins(45), kept('lotus_float', 5), coins(55), tier('lotus_float'), missed('lantern_wharf'), trust('lantern_wharf', -8), scene('q_ch1_02', 3), reward(160), coins(160), tier('salt_dune'), done('q_ch1_02'), opened('blue_kiln')],
		after: { trust: { ...QUEST2.trust, lantern_wharf: 7, lotus_float: 22, salt_dune: 24 } },
	},
	/** The reward of q_ch1_03 itself lifts blue_kiln (12 + 6 + 10), opens agar_bay and starts the next quest, which has a scene. */
	'Report back lifts the tier, opens a port and starts the next quest': {
		...lastOfChapter(), async act(g) { await g.guild(); await g.tap('Hand over', one('[data-screen="screen_guild_hall"] .guild-active article button')); await sleep(550); await g.report(); },
	},
	/** The same, and the player goes to the Market as soon as the scenes are read. Effects may be cut short then, notices may not (UX_FLOWS 3.2). */
	'the same, and the player leaves for the Market in between': {
		...lastOfChapter(), chips: false, async act(g) { await g.guild(); await g.tap('Hand over', one('[data-screen="screen_guild_hall"] .guild-active article button')); await sleep(550); await g.report(); await sleep(420); await g.page.click(one('[data-tut="dock-market"]')); },
	},
	/** A banner that has been in sight for a second leaves with the screen; one that has just come, or still waits, follows. */
	'the same, and the player changes the screen once the first banner is read': {
		...lastOfChapter(), chips: false, async act(g) {
			await g.guild(); await g.tap('Hand over', one('[data-screen="screen_guild_hall"] .guild-active article button')); await sleep(550); await g.report();
			await g.must('a banner in sight for a second', '__log.some(l => l.kind === "banner" && l.seen > 1200)', 12_000);
			const list = '__log.filter(l => l.kind === "banner").map(l => ({ text: l.text, seen: Math.round(l.seen ?? 0), there: l.e.isConnected }))', before = await g.page.eval(list);
			await g.page.click(one('[data-tut="dock-market"]'));
			await sleep(500);
			const after = await g.page.eval(list);
			for (const [i, b] of before.entries()) if (b.there && (b.seen > 1100 ? after[i].there : b.seen < 700 && !after[i].there)) g.wrong.push(`"${b.text}", in sight for ${b.seen} ms, ${after[i].there ? 'follows to' : 'does not follow to'} the next screen`);
		}, early: true,
	},
	/** The last quest: no port opens; Free Trade is told by a banner that stays. */
	'the last quest, five ports thank at once': {
		state: M.makeState({ ...QUEST2, portId: 'lantern_wharf', quest: 'q_ch2_03', ready: true, trust: 30 }), async act(g) { await g.guild(); await g.report(); },
		want: [scene('q_ch2_03', 6), reward('1,250'), coins('1,250'), ...M.PORTS.map(p => trust(p, 5)), done('q_ch2_03'), { kind: 'banner', text: say('story.free_trade') }],
		after: { coins: 1750, trust: Object.fromEntries(M.PORTS.map(p => [p, 35])) },
	},
};
function lastOfChapter() {
	return {
		state: M.makeState({ ...QUEST2, portId: 'blue_kiln', quest: 'q_ch1_03', ready: true, trust: { ...QUEST2.trust, blue_kiln: 12 }, cargo: { sea_salt: { qty: 4, cost: 40 } }, contracts: [promise(1, 'contract_procure', 'blue_kiln', 'blue_kiln', 'sea_salt', 4, 80, 15)] }),
		want: [kept('blue_kiln', 6), coins(80), trust('blue_kiln', 6), scene('q_ch1_03', 3), scene('q_ch2_01', 1), reward(240), coins(240), tier('blue_kiln'), done('q_ch1_03'), opened('agar_bay')],
		after: { coins: 500 + 80 + 240, trust: { ...QUEST2.trust, blue_kiln: 28 } },
	};
}

for (const [label, { state }] of Object.entries(SCENES)) if (sys.save.deserialize(sys.save.serialize(state)).status !== 'ok') throw new Error(`scene "${label}" is not a sound save: ${checkInvariants(state).join('; ')}`);

async function run({ state, act, want, after, chips = true, early = false }, [width, height]) {
	const page = await browser.page({ width, height, before: `if (!sessionStorage.qaSeeded) { sessionStorage.qaSeeded = 1; localStorage.setItem(${q(SAVE)}, ${q(sys.save.serialize(state))}); } ${LOG}` }), wrong = [];
	const must = async (what, expression, ms = 8000) => { if (!await page.until(`Boolean(${expression})`, ms)) throw new Error(`${what} did not come; log: ${q(await page.eval('__log.map(l => l.kind + ": " + l.text)'))}`); };
	const g = {
		page, wrong, must,
		async tap(what, expression) { await must(what, `${expression}?.getClientRects().length`); await sleep(420); if (!await page.click(expression)) throw new Error(`${what} cannot be pressed`); },
		async guild() { await g.tap('the Guild Hall', one('[data-tut="dock-guild"]')); await must('the Guild Hall', screen('screen_guild_hall')); },
		async read() { await must('a scene', DIALOGUE); while (await page.until(`Boolean(${DIALOGUE})`, 60)) { await sleep(600); await page.click(one('[data-action="dialogue-continue"]')); } },
		async report() { await g.tap('Report back', one('[data-action="quest.report"]')); await g.read(); },
		async sail(to) {
			await g.tap('the map', one('[data-tut="dock-sail"]'));
			await g.tap(to, one(`button.node[data-port="${to}"]`));
			await g.tap('Cast off', one('[data-action="cast-off"]'));
			await must('the voyage', screen('screen_voyage'));
			await sleep(450);
			await page.click(one('[data-screen="screen_voyage"] [data-action="skip"]'));
			await must('the port', screen('screen_port'), 30_000);
		},
	};
	await page.goto(`${site.origin}${GAME_URL}?lang=en`);
	await g.tap('Continue', one('[data-screen="screen_title"] [data-action="continue"]'));
	await must('the port', screen('screen_port'));
	await sleep(500);
	await page.eval('(__log.length = 0)');
	await act(g);
	await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: height - 1 }); // a pointer on a notice holds it
	const lasting = want.filter(w => w.kind === 'banner' && !w.brief).map(w => w.text), banners = '__log.filter(l => l.kind === "banner")';
	// Flat window: one banner at a time, bad news first; the others wait behind it, and their time does not run (ARCHITECTURE section 7).
	const bad = want.find(w => w.bad);
	if (bad && height < 420) {
		await page.until(`${banners}.length === ${want.filter(w => w.kind === 'banner').length}`, 10_000);
		await sleep(7000);
		const sight = await page.eval('[...document.querySelectorAll(".banner")].filter(e => e.getClientRects().length).map(e => e.querySelector(".banner-text")?.textContent)');
		if (q(sight) !== q([bad.text])) wrong.push(`in sight: ${q(sight)}, expected only ${q(bad.text)}`);
		await page.click('[...document.querySelectorAll(".banner")].find(e => e.getClientRects().length).querySelector("[data-action=close-banner]")');
		await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: height - 1 });
		lasting.splice(lasting.indexOf(bad.text), 1);
	}
	// All banners of good news have come and gone; then long enough for a second copy to show itself.
	await page.until(`${banners}.filter(l => !l.e.isConnected).length >= ${want.filter(w => w.kind === 'banner').length - lasting.length}`, 30_000);
	await sleep(3000);
	for (const b of await page.eval(`${banners}.map(l => ({ text: l.text, seen: Math.round(l.seen ?? 0), there: l.e.isConnected }))`)) {
		const stays = lasting.includes(b.text);
		if (b.text === bad?.text && height < 420) continue; // put away above
		if (stays !== b.there) wrong.push(`"${b.text}" ${b.there ? 'is still there' : 'has left by itself'} after ${b.seen} ms in sight`);
		else if (!stays && !early && (b.seen < 5700 || b.seen > 7000)) wrong.push(`"${b.text}" left after ${b.seen} ms in sight, expected 6000`);
	}
	const all = (await page.eval('__log.map(({ kind, text, at }) => ({ kind, text, at }))')).filter(l => chips || l.kind !== 'chip'), list = want.filter(w => chips || w.kind !== 'chip');
	const fits = (l, w) => l && w && l.kind === w.kind && (w.start ? l.text.startsWith(w.text) : l.text === w.text), tell = l => (l ? `${l.kind} "${l.text}"` : 'nothing');
	for (let i = 0; i < Math.max(all.length, list.length); i++) if (!fits(all[i], list[i])) { wrong.push(`notice ${i + 1} is ${tell(all[i])}, expected ${tell(list[i])}`, `came: ${all.map(l => `${Math.round(l.at - all[0].at)} ms ${tell(l)}`).join('; ')}`); break; }
	// What is left goes when the player puts it away.
	const top = '[...document.querySelectorAll(".banner")].filter(e => e.getClientRects().length && e.querySelector("[data-action=close-banner]"))', seen = [];
	for (let n = 0; n < 8; n++) {
		const now = await page.eval(`${top}.map(e => e.querySelector('.banner-text').textContent)`);
		if (!now.length) break;
		seen.push(now[0]);
		await sleep(420);
		await page.click(`${top}[0].querySelector('[data-action="close-banner"]')`);
		await sleep(300);
	}
	if (q(seen) !== q(lasting)) wrong.push(`put away one by one: ${q(seen)}, expected ${q(lasting)}`);
	const save = JSON.parse(await page.eval(`localStorage.getItem(${q(SAVE)})`));
	for (const [k, v] of Object.entries(after)) if (q(save[k]) !== q(v)) wrong.push(`${k} is ${q(save[k])}, expected ${q(v)}`);
	wrong.push(...page.problems);
	await page.close();
	return wrong;
}

const word = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '', jobs = [[360, 640], [740, 360]].flatMap(frame => Object.keys(SCENES).map(n => [`${frame.join('x')} ${n}`, n, frame])).filter(([label]) => label.includes(word)), results = new Map(), queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) results.set(job[0], await run(SCENES[job[1]], job[2]).catch(error => [error.message])); }));
for (const [label] of jobs) check('G4-05', label, results.get(label));
if (!jobs.length) check('G4-05', `a scene named ${word}`, false);
await browser.close();
await site.close();
end();
