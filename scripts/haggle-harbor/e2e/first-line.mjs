// Owned by QA. G4-05b: nobody loses the first line of a conversation to a press that was meant for something else. A new conversation takes no press for its first 400 ms.
// node scripts/haggle-harbor/e2e/first-line.mjs [--only word]   about a minute
// Found on the page: two conversations run back to back, and a slow double press on the last line of one turned the first line of the next before anyone could read it;
// the scene after settling comes by itself, and a press at that moment turned its first line after 0.04 s.
// Each scene starts from a save in localStorage; every press is a real one. The page itself notes when a line came and when it went.
import { GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { load } from '../lib/paths.mjs';
import { sys } from '../lib/rig.mjs';

const SAVE = 'milaan.haggleHarbor.save', QUIET = 400, q = JSON.stringify, { TEXT } = await load('i18n/index.js'), text = Object.assign({}, ...Object.values(TEXT)), line = id => text[`story.${id}`][0];
const one = selector => `document.querySelector(${q(selector)})`, DIALOGUE = one('[data-overlay="overlay_dialogue"]'), GO = one('[data-action="dialogue-continue"]'), SETTLE = one('[data-action="enc_settle"]'), REPORT = one('[data-action="quest.report"]'), SKIP = one('[data-screen="screen_voyage"] [data-action="skip"]');
/** came: the line is put on the page (a new conversation lies on top of the old one, which is still fading); gone: the next line of the same conversation, or its end. */
const LOG = `{ const log = window.__lines = [], own = new Map(); new MutationObserver(() => { const at = performance.now(); for (const [talk, entry] of own) if (!talk.isConnected) { entry.gone ??= at; own.delete(talk); }
	for (const talk of document.querySelectorAll('[data-overlay="overlay_dialogue"]')) { const now = talk.querySelector('.talk-in')?.textContent, old = own.get(talk); if (!now || old?.text === now) continue; if (old) old.gone = at; const entry = { text: now, came: at }; own.set(talk, entry); log.push(entry); } }).observe(document, { childList: true, subtree: true, characterData: true }); }`;
const flags = { metRaider: true, bossMet: true, pactReady: true, seenHeavyHint: true };
/** Lines in order; first = the first line of a conversation. story-quests section 4. */
const SCENES = {
	settling: { state: M.makeState({ quest: 'q_ch2_03', portId: 'agar_bay', coins: 3000, trust: 30, day: 5, flags }), lines: ['q_ch2_03.p1', 'q_ch2_03.p2', 'q_ch2_03.p3', 'q_ch2_03.l4', 'q_ch2_03.l5'], first: ['q_ch2_03.p1', 'q_ch2_03.l4'] },
	'handing in': { state: M.makeState({ quest: 'q_ch1_03', ready: true, portId: 'blue_kiln', day: 5, flags: { ...flags, pactReady: false } }), lines: ['q_ch1_03.l3', 'q_ch1_03.l4', 'q_ch1_03.l5', 'q_ch1_03.l6', 'q_ch2_01.l1', 'q_ch2_01.l2'], first: ['q_ch1_03.l3', 'q_ch2_01.l1'] },
};
const { check, end } = report('first-line'), site = await serve(), browser = await launch();

/** Up to the moment before the press that starts the scene. */
async function open(name, way) {
	const page = await browser.page({ before: `localStorage.setItem(${q(SAVE)}, ${q(sys.save.serialize(SCENES[name].state))});${LOG}` });
	if (way === 'touch') await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
	let at = null;
	const g = {
		page,
		lines: () => page.eval('__lines'),
		async must(what, expression, ms = 20_000) { if (!await page.until(`Boolean(${expression})`, ms)) throw new Error(`${what} did not come`); },
		async tap(what, expression) { await g.must(what, `${expression}?.getClientRects().length`); await sleep(520); await page.click(expression); },
		async aim(expression) { at = await page.eval(`(() => { const e = ${expression}, r = e?.getBoundingClientRect(); e?.focus(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`) ?? at; },
		/** One press with nothing between it and the page. */
		async press() {
			if (way === 'mouse') for (const type of ['mousePressed', 'mouseReleased']) await page.cdp('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
			else if (way === 'touch') { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
			else {
				const base = way === 'Space' ? { code: 'Space', key: ' ', windowsVirtualKeyCode: 32 } : { code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 };
				await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', text: way === 'Space' ? ' ' : '\r', ...base });
				await page.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
			}
		},
	};
	await page.goto(`${site.origin}${GAME_URL}?lang=en`);
	await g.tap('Continue', one('[data-screen="screen_title"] [data-action="continue"]'));
	if (name === 'settling') {
		await g.tap('the map', one('[data-tut="dock-sail"]'));
		await g.tap('salt_dune', one('button.node[data-port="salt_dune"]'));
		await g.tap('Cast off', one('[data-action="cast-off"]'));
		for (const stop = Date.now() + 40_000; !await page.eval(`Boolean(${SETTLE}?.getClientRects().length)`); await sleep(80)) { if (Date.now() > stop) throw new Error('the boss did not come'); if (await page.eval(`Boolean(${SKIP}?.getClientRects().length)`)) await page.click(SKIP); }
	} else { await g.tap('the Guild Hall', one('[data-tut="dock-guild"]')); await g.must('Report back', `${REPORT}?.getClientRects().length`); }
	await sleep(900);
	await g.aim(name === 'settling' ? SETTLE : REPORT);
	return g;
}
/** Waits for a line that has not been turned yet. */
const arrives = (g, id, ms = 6000) => g.must(`the line ${id}`, `__lines.some(l => l.text === ${q(line(id))})`, ms);
/** First lines stay for the quiet time, every line comes once and in order. A frame of play either way. */
function judge(name, lines) {
	const { lines: want, first } = SCENES[name], wrong = lines.map(l => l.text).join('|') === want.map(line).join('|') ? [] : [`lines: ${q(lines.map(l => l.text.slice(0, 24)))}`];
	for (const l of lines) if (first.map(line).includes(l.text) && l.gone && l.gone - l.came < QUIET - 20) wrong.push(`"${l.text.slice(0, 40)}" was turned after ${Math.round(l.gone - l.came)} ms, at least ${QUIET} expected`);
	return wrong;
}
/** The last line of the first conversation gets a slow double press. */
async function slowDouble(name, way, gap) {
	const g = await open(name, way), { lines, first } = SCENES[name], last = lines[lines.indexOf(first[1]) - 1];
	await g.press();
	for (const id of lines) {
		await arrives(g, id);
		await sleep(900);
		await g.aim(GO);
		const t = Date.now();
		await g.press();
		if (id === last) { await sleep(gap - (Date.now() - t)); await g.press(); }
	}
	await g.must('the end of the scene', `!${DIALOGUE}`);
	const wrong = [...judge(name, await g.lines()), ...g.page.problems];
	await g.page.close();
	return wrong;
}
/** A press right after a conversation has come; it is not taken. The next one, after the quiet time, is: the player is not locked out. */
async function early(name, way, delay) {
	const g = await open(name, way), { lines: [id, next] } = SCENES[name], wrong = [];
	await g.press();
	await g.page.until(`Boolean(${DIALOGUE})`, 6000);
	await g.aim(GO);
	const came = await g.page.eval('performance.now() - __lines[0].came');
	await sleep(Math.max(0, delay - came));
	await g.press();
	await sleep(700);
	const [l, ...more] = await g.lines();
	if (l.text !== line(id)) wrong.push(`the scene starts with "${l.text.slice(0, 40)}"`);
	if (l.gone && l.gone - l.came < QUIET - 20) wrong.push(`the first line was turned after ${Math.round(l.gone - l.came)} ms, at least ${QUIET} expected`);
	if (!more.length) { await g.press(); if (!await g.page.until(`__lines.at(-1).text === ${q(line(next))}`, 1500)) wrong.push('a press after the quiet time does not turn the page'); }
	wrong.push(...g.page.problems);
	await g.page.close();
	return wrong;
}
const jobs = [];
for (const name of Object.keys(SCENES)) {
	for (const way of ['Enter', 'Space', 'mouse', 'touch']) for (const gap of [365, 380]) jobs.push([`${name}, ${way}: a double press ${gap} ms apart on the last line leaves the next conversation its first line`, () => slowDouble(name, way, gap)]);
	for (const way of ['Enter', 'mouse', 'touch']) for (const delay of [0, 250]) jobs.push([`${name}, ${way}: a press ${delay ? `${delay} ms after` : 'just as'} the conversation opens is not taken, a later one is`, () => early(name, way, delay)]);
}
const word = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '', mine = jobs.filter(([label]) => label.includes(word)), queue = [...mine], results = new Map();
await Promise.all(Array.from({ length: 5 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) results.set(job[0], await job[1]().catch(error => [error.message])); }));
for (const [label] of mine) check('G4-05', label, results.get(label));
if (!mine.length) check('G4-05', `a check named ${word}`, false);
await browser.close();
await site.close();
end();
