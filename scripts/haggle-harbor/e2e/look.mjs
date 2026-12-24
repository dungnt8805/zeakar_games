// Owned by QA. G6-03, G6-04, G6-06, G6-07: every screen and overlay, filled with an ordinary mid-game state.
// node scripts/haggle-harbor/e2e/look.mjs <layout|tree|contrast> [--view part] [--frame 360x640] [--lang en] [--shots folder]
// layout:   5 frames x 7 languages and English 40% longer: nothing sideways, no cut text but the three places of UI_COMPONENTS section 2, nothing covered, 44x44, 4 px apart, 13 px
//           (rows of one selection list from 52 px and the switches in the settings from 48 px may touch: UI_COMPONENTS section 2, both allowed on 2026-12-24 after the measurement; a button that stays while the rest scrolls below it is no neighbour)
// tree:     accessibility tree of Chrome: names, one h1, dialog, inert
// contrast: colours as drawn, three winds: text 4.5, borders of controls and focus ring 3
import { writeFileSync } from 'node:fs';
import { FRAMES, GAME_URL, launch, report, serve, sleep } from '../lib/cdp.mjs';
import * as M from '../lib/model.mjs';
import { atSea } from '../lib/rig.mjs';

const mode = process.argv[2], option = (key, other = '') => { const i = process.argv.indexOf(`--${key}`); return i < 0 ? other : process.argv[i + 1]; };
if (!['layout', 'tree', 'contrast'].includes(mode)) { console.error('Use: layout, tree, contrast'); process.exit(2); }
const note = (sell, day) => ({ sell, day, source: 'seen' });
/** An ordinary evening of chapter 2: goods, contracts, a debt, rumours, noted prices. */
const port = M.makeState({ quest: 'q_ch2_02', portId: 'salt_dune', day: 13, coins: 1240, trust: { lantern_wharf: 26, lotus_float: 55, salt_dune: 31, blue_kiln: 12, agar_bay: 5 }, shipId: 'swallow_runner', upgrades: { upg_hold: 1 }, cargo: { sticky_rice: { qty: 9, cost: 95 }, pearls: { qty: 2, cost: 310 }, sea_salt: { qty: 3, cost: 30 } }, voyageIndex: 9 });
port.hull = 48; port.debts = { lotus_float: { principal: 100, amount: 105, due: 18, latePenalties: 0, day: 4 } };
port.contracts = [{ contractId: 'a', templateId: 'contract_procure', fromPortId: 'blue_kiln', toPortId: 'agar_bay', goodId: 'sticky_rice', qty: 4, due: 15, rewardCoin: 210, trustDelta: 6, sealed: false, slots: 0 }, { contractId: 'b', templateId: 'contract_deliver', fromPortId: 'lotus_float', toPortId: 'lantern_wharf', goodId: 'blue_ceramics', qty: 2, due: 27, rewardCoin: 95, trustDelta: 5, sealed: true, slots: 6 }];
for (const p of M.PORTS) port.ledger[p] = Object.fromEntries(M.GOOD_IDS.map((g, i) => [g, note(M.bid(port, p, g), 3 + i)]));
port.rumors = [];
const sea = (leg, enemy, over = {}) => { const s = atSea({ ...port, ...over }, 'agar_bay', leg, enemy); if (leg === 'result') s.voyage.encounter.outcome = 'win'; if (leg !== 'encounter' && s.voyage.encounter && leg !== 'sailing') s.voyage.encounter.choiceId = 'enc_fight'; s.flags.metRaider = true; s.flags.seenHeavyHint = true; return s; };
const tab = (id, params) => ({ name: `${id} ${Object.values(params)[0]}`, id, state: port, params });
const VIEWS = [{ name: 'screen_title', id: 'screen_title' }, { name: 'screen_captain_select', id: 'screen_captain_select' }, { name: 'screen_port', id: 'screen_port', state: port },
	{ name: 'screen_market buy', id: 'screen_market', state: port, params: { goodId: 'sea_salt', side: 'buy' } }, { name: 'screen_market sell', id: 'screen_market', state: port, params: { goodId: 'sticky_rice', side: 'sell' } },
	{ name: 'screen_shipyard', id: 'screen_shipyard', state: port }, { name: 'screen_guild_hall', id: 'screen_guild_hall', state: port }, { name: 'screen_sea_map', id: 'screen_sea_map', state: port, press: 'document.querySelector(\'[data-port="lantern_wharf"]\')' },
	{ name: 'screen_sea_map two warnings', id: 'screen_sea_map', state: { ...port, contracts: port.contracts.map(c => ({ ...c, due: 14 })) }, press: 'document.querySelector(\'[data-port="agar_bay"]\')' },
	{ name: 'screen_voyage', id: 'screen_voyage', state: sea('sailing') }, { name: 'screen_encounter', id: 'screen_encounter', state: sea('encounter', 'copper_star_enforcer') }, { name: 'screen_encounter boss', id: 'screen_encounter', state: sea('encounter', 'black_wave_flagship', { quests: M.questsAt('q_ch2_03') }) },
	{ name: 'screen_battle start', id: 'screen_battle', state: sea('battle', 'black_wave_cutter') }, { name: 'screen_battle running', id: 'screen_battle', state: sea('battle', 'black_wave_cutter'), start: true }, { name: 'screen_result', id: 'screen_result', state: sea('result', 'black_wave_cutter') },
	...['prices', 'promises', 'journey', 'rumors'].map(t => tab('screen_ledger', { tab: t })),
	{ name: 'overlay_dialogue', id: 'overlay_dialogue', state: port, params: { questId: 'q_ch2_01', scene: 'start' } }, { name: 'overlay_tutorial', id: 'overlay_tutorial', fresh: true }, { name: 'overlay_almanac', id: 'overlay_almanac', state: port }, { name: 'overlay_settings', id: 'overlay_settings', state: port }];

// Round 5: buttons that wait for a second press, the upkeep row of the ships, and three contracts late at once.
const act = a => `document.querySelector('[data-action="${a}"]')`, order = (contractId, over) => ({ ...port.contracts[0], contractId, ...over });
VIEWS.push({ name: 'screen_market second press', id: 'screen_market', state: { ...port, contracts: [order('a', { due: 25 })] }, params: { goodId: 'sticky_rice', side: 'sell' }, press: [act('qty-max'), act('trade')], armed: true },
	{ name: 'screen_guild_hall second press', id: 'screen_guild_hall', state: { ...port, contracts: [order('a', { toPortId: 'salt_dune', due: 14 }), order('b', { toPortId: 'lantern_wharf', qty: 8, due: 25 })] }, press: [act('guild.handOver')], armed: true },
	{ name: 'screen_shipyard ships', id: 'screen_shipyard', state: port, press: ['document.querySelectorAll("[data-screen=screen_shipyard] [role=tab]")[1]'] },
	{ name: 'screen_sea_map three warnings', id: 'screen_sea_map', state: { ...port, contracts: [order('a', { due: 14, toPortId: 'lotus_float', fromPortId: 'lotus_float' }), order('b', { due: 14, toPortId: 'blue_kiln' }), order('c', { due: 14, toPortId: 'lantern_wharf', fromPortId: 'lantern_wharf' })] }, press: ['document.querySelector(\'[data-port="agar_bay"]\')'] });

// Round 6: Accept that costs a contract, a swap that leaves no coins for the upkeep, marks on goods still needed.
const held = [order('a', { due: 16, toPortId: 'lotus_float', fromPortId: 'lotus_float' }), order('b', { due: 17, toPortId: 'blue_kiln', goodId: 'cinnamon_bark' })];
const clash = Array.from({ length: 300 }, (_, i) => ({ ...port, seed: i + 1, contracts: held })).map(s => ({ s, offer: M.board(s).find(o => (o.slots ?? 0) <= M.shipStats(s).hold - M.used(s) && M.clashes(s, o)) })).find(x => x.offer);
VIEWS.push({ name: 'screen_guild_hall accept twice', id: 'screen_guild_hall', state: clash.s, press: [`document.querySelectorAll('[data-action="guild.accept"]')[${M.board(clash.s).findIndex(o => o.contractId === clash.offer.contractId)}]`], armed: true },
	{ name: 'screen_shipyard stranded', id: 'screen_shipyard', state: { ...port, coins: 3070, contracts: [] }, press: ['document.querySelectorAll("[data-screen=screen_shipyard] [role=tab]")[1]', act('swap-whale_barge')], armed: true },
	{ name: 'screen_market needed', id: 'screen_market', state: { ...port, contracts: [order('a', { goodId: 'pearls', due: 25 }), order('b', { goodId: 'sea_salt', qty: 8, due: 22 }), order('c', { goodId: 'sticky_rice', qty: 12, due: 24 })] } });

/** In the page. Everything a player sees of this view: the top layer only, or the screen with its status bar and dock. */
const LIB = `(() => {
	const seen = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getClientRects().length > 0, name = e => (e.dataset?.action ?? e.dataset?.port ?? e.dataset?.good ?? e.dataset?.tut ?? (typeof e.className === 'string' ? e.className : '') ?? e.tagName) + ' "' + (e.getAttribute('aria-label') ?? e.textContent).trim().replace(/\\s+/g, ' ').slice(0, 36) + '"';
	const hidden = e => { for (let p = e; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (/inset\\((50|100)%/.test(c.clipPath) || (p.offsetWidth <= 1 && c.overflow !== 'visible')) return true; } return false; };
	const live = e => seen(e) && !e.closest('[inert]') && !hidden(e);
	const CTRL = 'button, a[href], input, select, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="spinbutton"], [role="option"]';
	const texts = () => { const out = []; for (const e of document.querySelectorAll('body *')) { if (e.closest('svg, canvas, script, style') || !live(e)) continue; const nodes = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()); if (nodes.length) { const r = document.createRange(); r.setStartBefore(nodes[0]); r.setEndAfter(nodes.at(-1)); out.push([e, r]); } } return out; };
	return { seen, live, hidden, name, CTRL, texts };
})()`;
const layout = `(L => {
	const out = [], add = t => { if (!out.includes(t)) out.push(t); }, W = innerWidth, H = innerHeight, ALLOWED = '.dock .btn-label, .wind-left, .wind-short, .wind-now, .wind-then, [data-tut="wind"], [data-screen="screen_sea_map"] .name';
	if (document.documentElement.scrollWidth > W) add('the page scrolls sideways: ' + document.documentElement.scrollWidth);
	for (const [e, range] of L.texts()) {
		const size = parseFloat(getComputedStyle(e).fontSize); if (size < 12.99) add('text of ' + size + ' px: ' + L.name(e));
		const boxes = [...range.getClientRects()].filter(r => r.width > 0.5); if (!boxes.length) continue;
		const t = { l: Math.min(...boxes.map(r => r.left)), r: Math.max(...boxes.map(r => r.right)), t: Math.min(...boxes.map(r => r.top)), b: Math.max(...boxes.map(r => r.bottom)) }, slack = (t.b - t.t) * 0.12 + 2;
		if (e.closest(ALLOWED)) continue; let scrollsY = false, scrollsX = false;
		for (let p = e; p && p !== document.documentElement; p = p.parentElement) { const c = getComputedStyle(p), q = p.getBoundingClientRect(); if (c.overflowX !== 'visible' && !scrollsX) { if (/auto|scroll/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 1 && !p.matches('[role="tablist"], .tabs')) add('scrolls sideways inside: ' + L.name(p)); if (t.l < q.left - 1.5 || t.r > q.right + 1.5) add('cut at the side: ' + L.name(e)); if (/auto|scroll/.test(c.overflowX)) scrollsX = true; } if (c.overflowY !== 'visible' && !scrollsY) { if (/auto|scroll/.test(c.overflowY)) scrollsY = true; else if (t.t < q.top - slack || t.b > q.bottom + slack) add('cut above or below: ' + L.name(e)); } }
		if (t.l < -1 || t.r > W + 1) add('text leaves the window: ' + L.name(e)); if (!scrollsY && (t.t < -2 || t.b > H + 2)) add('text below or above the window: ' + L.name(e));
	}
	const all = [...document.querySelectorAll(L.CTRL)].filter(L.live), clipped = e => { const r = e.getBoundingClientRect(), b = { l: r.left, t: r.top, r: r.right, b: r.bottom }; for (let p = e.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') { const q = p.getBoundingClientRect(); b.l = Math.max(b.l, q.left); b.t = Math.max(b.t, q.top); b.r = Math.min(b.r, q.right); b.b = Math.min(b.b, q.bottom); } return b; };
	for (const e of all) { const r = e.getBoundingClientRect(); if (r.width < 43.9 || r.height < 43.9) add('small: ' + L.name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
	const boxes = all.map(e => [e, clipped(e)]).filter(([, b]) => b.r - b.l > 2 && b.b - b.t > 2);
	for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [a, p] = boxes[i], [b, q] = boxes[j]; if (a.contains(b) || b.contains(a) || [a, b].some(e => { for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).position === 'sticky' && !(p.contains(a) && p.contains(b))) return true; return false; }) || (a.parentElement === b.parentElement && [['[role="option"]', 51.9], ['[data-overlay="overlay_settings"] [role="switch"]', 47.9]].some(([kind, high]) => [a, b].every(e => e.matches(kind) && e.getBoundingClientRect().height > high)))) continue; const dx = Math.max(p.l - q.r, q.l - p.r), dy = Math.max(p.t - q.b, q.t - p.b), gap = Math.max(dx, dy); if (gap < 3.9) add('only ' + gap.toFixed(1) + ' px between ' + L.name(a) + ' and ' + L.name(b)); }
	const scrolls = [...document.querySelectorAll('*')].filter(e => e.scrollTop || (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))).map(e => [e, e.scrollTop]);
	for (const e of all) { e.scrollIntoView({ block: 'nearest', behavior: 'instant' }); const r = e.getBoundingClientRect(), hits = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)), ok = hits.filter(h => h && (e.contains(h) || h.contains(e))); if (!ok.length) add('cannot be pressed, covered by ' + (hits[0] ? L.name(hits[0]) : 'nothing (outside the window)') + ': ' + L.name(e)); else if (ok.length < 3) add('partly covered by ' + L.name(hits.find(h => !h || !(e.contains(h) || h.contains(e))) ?? e) + ': ' + L.name(e)); }
	for (const [e, y] of scrolls) e.scrollTop = y;
	return out;
})(${LIB})`;
const shade = `(L => {
	const out = [], add = t => { if (!out.includes(t)) out.push(t); }, cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1;
	const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }, mix = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
	const lum = c => [0, 1, 2].map(i => c[i] / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0), ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
	/** Every plain colour that may lie behind an element: its own backgrounds and those of its parents, gradients by each of their colours. */
	const behind = (e, own = true) => { let layers = []; for (let p = own ? e : e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p), grads = c.backgroundImage === 'none' ? [] : (c.backgroundImage.match(/(?:rgba?|color|oklab|oklch)\\([^)]*\\)/g) ?? []).map(rgba).filter(x => x[3] > 0.05), base = rgba(c.backgroundColor); if (grads.length) { layers.push(grads); if (grads.every(g => g[3] > 0.99)) break; } if (base[3] > 0) { layers.push([base]); if (base[3] > 0.99) break; } } let tops = [[255, 255, 255, 1]]; for (const l of layers.reverse()) tops = l.flatMap(a => tops.map(b => (a[3] > 0.99 ? a : mix(a, b)))); return tops; };
	const low = (color, backs) => Math.min(...backs.map(b => ratio(color[3] < 1 ? mix(color, b) : color, b))); let worst = 99, count = 0;
	for (const [e] of L.texts()) { const c = getComputedStyle(e); if (e.closest('.bt-count')) continue; const v = low(rgba(c.color), behind(e)); count++; worst = Math.min(worst, v); if (v < 4.5) add('text ' + v.toFixed(2) + ': ' + L.name(e) + ' ' + c.color); }
	for (const e of [...document.querySelectorAll(L.CTRL)].filter(L.live)) { const c = getComputedStyle(e), wide = parseFloat(c.borderTopWidth), line = rgba(c.borderTopColor); if (wide > 0 && c.borderTopStyle !== 'none' && line[3] > 0.1) { const own = behind(e), v = Math.max(low(line, behind(e, false)), c.backgroundImage === 'none' && own.length === 1 ? low(own[0], behind(e, false)) : 0); /* the fill may show the button as well as the border does */ if (v < 3) add('border ' + v.toFixed(2) + ': ' + L.name(e)); } }
	return { out, worst, count };
})(${LIB})`;

const { check, end } = report(`look ${mode}`), browser = await launch(), site = await serve(), only = option('view');
const langs = option('lang') ? [option('lang')] : mode === 'layout' ? ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko', 'en&pseudo=1'] : mode === 'tree' ? ['en', 'vi', 'th'] : ['en'];
const frames = option('frame') ? [option('frame').split('x').map(Number)] : mode === 'layout' ? FRAMES : mode === 'tree' ? [[360, 640], [1280, 720]] : [[360, 640], [1280, 720]];
async function show(page, view, lang) {
	const overlay = view.id.startsWith('overlay_'), go = `${site.origin}${GAME_URL}?debug=1&seed=5&fx=0&lang=${lang}`;
	if (page.used && !overlay && view.state) { await page.eval(`__hh.setState(${JSON.stringify(port)}); __hh.goTo('screen_port')`); await sleep(40); } else { await page.goto('about:blank'); await page.goto(view.fresh ? go : `${go}&screen=${overlay ? 'screen_port' : view.id}`); }
	page.used = !overlay && Boolean(view.state);
	if (!await page.until('window.__hh && __hh.ready.then(() => true)', 15_000)) return ['not ready'];
	if (view.fresh) { await page.eval('__hh.dispatch({ type: "campaign.start", captainId: "captain_mai", seed: 5 })'); await sleep(100); await page.eval('__hh.goTo("screen_port")'); const talk = 'Boolean(document.querySelector(\'[data-overlay="overlay_dialogue"]:not([inert])\'))'; for (let n = 0; n < 12 && await page.eval(talk); n++) { await page.key('Enter'); await sleep(200); } if (await page.eval(talk) || !await page.until('Boolean(document.querySelector(".coach")?.getClientRects().length)', 2000)) return ['the tutorial bubble is not on the screen']; }
	if (view.state) { await page.eval(`__hh.setState(${JSON.stringify(view.state)})`); await sleep(60); await page.eval(overlay ? `void __hh.openOverlay(${JSON.stringify(view.id)}, ${JSON.stringify(view.params ?? {})})` : `__hh.goTo(${JSON.stringify(view.id)}, ${JSON.stringify(view.params ?? {})})`); }
	await sleep(150); for (const one of [view.press ?? []].flat()) { if (!await page.click(one)) return [`cannot press ${one}`]; await sleep(100); }
	if (view.armed && !await page.eval('Boolean(document.querySelector(".btn.is-armed"))')) return ['no button waits for a second press'];
	if (view.start) { await page.click('document.querySelectorAll(\'[data-screen="screen_battle"] [role="radio"]\')[1]'); await sleep(250); await page.eval('__hh.stepBattle(20)'); }
	const found = await page.eval(`(e => Boolean(e?.getClientRects().length))(document.querySelector('[data-${overlay ? 'overlay' : 'screen'}="${view.id}"]'))`); return found ? [] : [`${view.id} is not shown`];
}
/** The accessibility tree as a screen reader gets it. */
async function tree(page, view) {
	const out = [], { nodes } = await page.cdp('Accessibility.getFullAXTree'), at = nodes.filter(n => !n.ignored), role = n => n.role?.value, has = (n, key) => n.properties?.find(p => p.name === key)?.value?.value, overlay = view.id.startsWith('overlay_') && view.id !== 'overlay_tutorial';
	for (const n of at) if (['button', 'link', 'radio', 'tab', 'switch', 'spinbutton', 'option', 'radiogroup', 'tablist', 'listbox', 'dialog', 'meter', 'progressbar', 'image', 'img'].includes(role(n)) && !n.name?.value?.trim()) out.push(`${role(n)} without a name (node ${n.backendDOMNodeId})`);
	const heads = at.filter(n => role(n) === 'heading' && has(n, 'level') === 1).map(n => n.name?.value); if (heads.length !== (overlay ? 0 : 1)) out.push(`${heads.length} headings of level 1: ${heads.join(' | ')}`);
	for (const n of at) if (n.name?.value && /undefined|\{\w+\}|\[object|NaN|screen_|overlay_|\bname\./.test(n.name.value)) out.push(`raw text in a name: ${n.name.value.slice(0, 60)}`);
	if (overlay) { const boxes = at.filter(n => role(n) === 'dialog'); if (boxes.length !== 1) out.push(`${boxes.length} dialogs`); else if (!has(boxes[0], 'modal')) out.push('the dialog is not modal'); const buttons = await page.eval(`(L => [...document.querySelectorAll(L.CTRL)].filter(e => L.seen(e) && !L.hidden(e) && !e.closest('[data-overlay="${view.id}"]') && !e.closest('[inert]')).map(L.name))(${LIB})`); if (buttons.length) out.push(`not inert below: ${buttons.slice(0, 3)}`); }
	return out;
}
/** Tab through the view: every stop must show a ring of 3:1 against what is around it. */
const ring = `(L => { const e = document.activeElement; if (!e || e === document.body) return null; const c = getComputedStyle(e); return { key: L.name(e), shown: (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2), color: c.outlineColor, offset: parseFloat(c.outlineOffset) }; })(${LIB})`;
let worst = 99, texts = 0;
for (const [width, height] of frames) for (const lang of langs) { const page = await browser.page({ width, height }); for (const view of VIEWS.filter(v => v.name.includes(only))) {
	let out = [];
	try {
		out = await show(page, view, lang);
		if (option('shots')) writeFileSync(`${option('shots')}/${view.name.replace(/\W+/g, '-')}-${width}x${height}-${lang.slice(0, 2)}.png`, Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
		if (mode === 'layout') out.push(...await page.eval(layout)); else if (mode === 'tree') out.push(...await tree(page, view));
		else for (const phase of M.PHASES) {
			await page.eval(`document.documentElement.dataset.phase = '${phase}'`); await sleep(30); const r = await page.eval(shade); worst = Math.min(worst, r.worst); texts += r.count; out.push(...r.out.map(t => `${phase}: ${t}`));
			if (phase === 'phase_storm') { const seen = new Set(); let lost = 0; for (let n = 0; n < 40; n++) { await page.key('Tab', 'Tab', { fast: true }); const f = await page.eval(ring); if (!f) { if (++lost > 3) break; continue; } if (seen.has(f.key)) break; seen.add(f.key); if (!f.shown) out.push(`no focus ring: ${f.key}`); else { const v = await page.eval(`(() => { const e = document.activeElement, d = document.createElement('i'); d.style.cssText = 'position:absolute;width:44px;height:44px;border:2px solid ' + getComputedStyle(e).outlineColor; d.setAttribute('role', 'button'); d.className = 'qa-ring'; e.parentElement.append(d); const r = ${shade}.out.filter(t => t.startsWith('border') && t.includes('qa-ring')); d.remove(); return r; })()`); if (v.length) out.push(`focus ring too weak at ${f.key}: ${v}`); } } if (!seen.size) out.push('Tab reaches nothing'); }
		}
	} catch (e) { out.push(String(e.stack ?? e).split('\n')[0]); }
	check(`G6-${{ layout: '03/04', tree: '06', contrast: '07' }[mode]}`, `${view.name} ${width}x${height} ${lang}`, [...out, ...page.problems.splice(0)]);
} await page.close(); }
if (mode === 'contrast') console.log(`     ${texts} pieces of text measured, lowest contrast ${worst.toFixed(2)}`);
await browser.close(); await site.close(); end();
