// Plays whole battles in a real browser with real mouse and touch input, measures drawing time, renders every sound.
//   node scripts/crowns-cargo/tests/battle.browser.mjs [folder for screenshots] [only fights with this in the name]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], ONLY = process.argv[3] ?? '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer((request, response) => {
  const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
  response.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/dev-battle.html`, browser = watched(await launch());
let failed = 0; const check = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };

async function open([width, height, touch], query) {
  const page = await browser.page({ width, height });
  if (touch) { await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true }); await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true }); }
  await page.goto(base + query);
  page.press = async (x, y) => {
    if (touch) { await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return; }
    const mouse = { x, y, button: 'left', clickCount: 1 }; await page.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await page.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse }); await page.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse });
  };
  page.shot = async name => { if (OUT) writeFileSync(path.join(OUT, `${name}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
  return page;
}
// What a player can see: where to press next. Reads the page only, never the rules.
const LOOK = `(() => { const q = s => document.querySelector(s), at = (e, why) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, why }; };
  if (window.done) return { done: window.done }; if (!q('.cb') || q('.cb-over')) return {};
  const coach = q('.cb-coach:not([hidden])'); if (coach) return q('.cb-line.cb-glow') ? at(document.querySelectorAll('.cb-card')[1], 'lesson') : q('.cb-glow') ? at(q('.cb-glow'), 'lesson') : at(coach.querySelector('button'), 'go on');
  const orders = [...document.querySelectorAll('.cb-order')], shots = [...document.querySelectorAll('.cb-shot')], on = e => e.getAttribute('aria-disabled') !== 'true', hull = Math.min(...[...document.querySelectorAll('.cb-own .cb-num')].filter(e => !e.closest('[data-state=out]')).slice(0, q('.cb-card') ? 9 : 1).map(e => parseInt(e.textContent)));
  const help = q('.cb-shot[data-help=true]'); if (help) { const banner = q('.cb-banner[aria-disabled=false]'); return at(banner ?? help, 'answer'); }
  const relief = q('.cb-card[data-help=true]'); if (relief) return at(relief, 'relief');
  if (on(orders[1])) return at(orders[1], 'board');
  const front = q('.cb-card[aria-pressed=true]'); if (front && parseInt(front.querySelector('.cb-num').textContent) < 45) { const best = [...document.querySelectorAll('.cb-card:not([aria-disabled=true])')].sort((x, y) => parseInt(y.querySelector('.cb-num').textContent) - parseInt(x.querySelector('.cb-num').textContent))[0]; if (best && parseInt(best.querySelector('.cb-num').textContent) > 65) return at(best, 'front'); }
  if (q('.cb-banner[data-kind=warn], .cb-banner[data-kind=set]:not([hidden])')) return {};
  if (hull < 60 && on(orders[0])) return at(orders[0], 'repair');
  if (shots[1].getAttribute('aria-checked') === 'true') return at(shots[0], 'round'); return {}; })()`;
const SIZES = `(() => { const bad = [], W = innerWidth, H = innerHeight; for (const b of document.querySelectorAll('.cb button:not([aria-disabled=true])')) { const r = b.getBoundingClientRect(); if (!r.width || getComputedStyle(b).visibility === 'hidden') continue; if (r.width < 44 || r.height < 44) bad.push('small ' + b.className + ' ' + r.width + 'x' + r.height); if (r.left < 0 || r.top < 0 || r.right > W + 1 || r.bottom > H + 1) bad.push('outside ' + b.className); }
  for (const e of document.querySelectorAll('.cb *')) if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 14) bad.push('text ' + e.className);
  for (const e of document.querySelectorAll('.cb-shot b, .cb-words, .cb-own h2, .cb-plate b, .cb-state, .cb-card .cb-num, .cb-cardstate')) { const r = e.getBoundingClientRect(), p = e.closest('button, .cb-own').getBoundingClientRect(); if (r.width && (r.right > p.right + 1 || r.left < p.left - 1 || (e.scrollWidth > e.clientWidth + 1 && e.clientWidth))) bad.push('cut ' + e.textContent); }
  if (document.documentElement.scrollWidth > W) bad.push('scrolls sideways'); return bad; })()`;

/** lazy = only closes the lessons, and otherwise watches */
async function fight(size, query, name, lazy) {
  if (!name.includes(ONLY)) return;
  const page = await open(size, query), pressed = {}, end = Date.now() + 140_000; let result = null, shots = 0, sizes = new Set();
  while (Date.now() < end) {
    let seen = await page.eval(LOOK);
    if (lazy && seen.why) seen = await page.eval(`(() => { const e = document.querySelector('.cb-coach:not([hidden]) button'); if (!e) return {}; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, why: 'go on' }; })()`);
    if (seen.done) { result = seen.done; break; }
    if (seen.why) { await sleep(seen.why === 'go on' || seen.why === 'lesson' ? 350 : 220); if (seen.why === 'lesson' || seen.why === 'answer') await page.shot(`${name}-${seen.why}${shots++}`); await page.press(seen.x, seen.y); pressed[seen.why] = (pressed[seen.why] ?? 0) + 1; }
    for (const s of await page.eval(SIZES)) sizes.add(s);
    if (shots < 3 && await page.eval('window.battle?.debug.b.shots.filter(s => s.fire <= window.battle.debug.b.tick).length > 3')) await page.shot(`${name}-volley${shots++}`);
    await sleep(120);
  }
  const time = await page.eval(`(() => { const a = window.battle.debug.timing.all.slice(5).sort((x, y) => x - y); return { frames: a.length, mean: a.reduce((s, v) => s + v, 0) / a.length, p95: a[a.length * .95 | 0], max: a.at(-1) }; })()`);
  check(result, `${name}: ends. ${JSON.stringify(result)} presses ${JSON.stringify(pressed)}`);
  check(!page.problems.length, `${name}: no errors ${page.problems.slice(0, 3)}`);
  check(!sizes.size, `${name}: targets, text and edges ${[...sizes].slice(0, 6).join(' | ')}`);
  check(time.p95 <= 10, `${name}: drawing ${time.mean.toFixed(1)} ms mean, ${time.p95.toFixed(1)} ms for 95 %, ${time.max.toFixed(1)} ms worst, ${time.frames} frames`);
  await page.close();
}

try {
  const wide = [1280, 720], tall = [360, 640, true], low = [740, 360, true];
  { // sounds
    const page = await open(wide, ''); const list = await page.eval(`import('./fx/audio.js').then(async m => { const out = [], look = (name, d) => { let peak = 0, sum = 0, last = 0, high = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sum += v * v; if (v > 0.004) last = i; if (i) high += (d[i] - d[i - 1]) ** 2; } return { name, peak, length: last / 44100, tone: 44100 / 6.283 * Math.sqrt(high / sum) }; };
      for (const n of m.SOUND_NAMES) out.push(look(n, await m.renderSound(n))); const crowd = []; for (let i = 0; i < 16; i++) crowd.push([i % 3 ? 'cannon' : 'hit', i * 0.07]); out.push(look('16 shots at once', await m.renderSound(crowd))); m.audio.setMuted(true); m.audio.play('nothing'); m.audio.unlock(); m.audio.play('cannon'); return out; })`);
    for (const s of list) check(s.peak > 0.03 && s.peak < 0.99 && s.length > 0.03 && s.length < 3, `sound ${s.name}: peak ${s.peak.toFixed(2)}, ${s.length.toFixed(2)} s, mean pitch about ${s.tone.toFixed(0)} Hz`);
    check(['press', 'coin', 'buy', 'sell', 'cannon', 'hit', 'splash', 'sail', 'bell', 'win', 'lose', 'warn', 'page'].every(n => list.some(s => s.name === n)), 'all agreed sound names exist'); check(!page.problems.length, `sounds: no errors ${page.problems}`); await page.close();
  }
  if (!ONLY || ONLY === 'fleet' || ONLY === 'front') { // a fleet: the front by tap on the card, on the ship and by key; the sound switch
    const page = await open(wide, '?fight=trio&seed=4'), D = 'window.battle.debug', box = q => page.eval(`(() => { const r = ${q}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), front = () => page.eval(`${D}.b.turn?.id ?? ${D}.b.front`);
    await page.until(`${D}.b.tick > 30`); await page.press(...await box("document.querySelectorAll('.cb-card')[1]")); await sleep(150); check(await front() === 's1', 'fleet: a tap on a card sends her to the front');
    await page.until(`${D}.b.front === 's1' && !${D}.b.turn`, 8000); await sleep(1500); check(await page.eval(`${D}.ships.find(s => s.id === 's1').slot === 0`), 'fleet: she takes the first place in the picture');
    const spot = await page.eval(`(() => { const s = ${D}.ships.find(s => s.id === 's2'), r = document.querySelector('.cb canvas').getBoundingClientRect(); return [r.x + s.x, r.y + s.y - 20]; })()`); await page.press(...spot); await sleep(150); check(await front() === 's2', 'fleet: a tap on the ship does the same');
    await page.until(`!${D}.b.turn`, 8000); await page.key('KeyF', 'KeyF', { fast: true }); await sleep(100); check(await front() !== 's2', 'fleet: key F does the same');
    await page.press(...await box("document.querySelector('.cb-pause')")); await sleep(150); await page.press(...await box("document.querySelector('.cb-sound')")); await sleep(100);
    check(await page.eval("window.muted === true && document.querySelector('.cb-sound').textContent === 'Sound: off'"), 'pause panel: sound off, the callback is told'); await page.press(...await box("document.querySelector('.cb-sound')")); await sleep(100); check(await page.eval('window.muted === false'), 'pause panel: sound on again');
    check(!page.problems.length, `fleet controls: no errors ${page.problems}`); await page.close();
  }
  if (!ONLY || ONLY === 'plates') for (const f of ['two', 'magpie', 'duo', 'four']) for (const size of [[320, 568, true], [568, 320, true], [1280, 720], [768, 1024, true], [1024, 768]]) { // no plate covers another
    const page = await open(size, `?fight=${f}&seed=5`); await page.until('window.battle?.debug.b.tick > 50', 9000).catch(() => {}); let over = 0; const bad = new Set();
    for (let i = 0; i < 6; i++) { over = Math.max(over, await page.eval(`(() => { const r = [...document.querySelectorAll('.cb-plate:not([data-gone=true]), .cb-pause, .cb-banner:not([hidden])')].map(e => e.getBoundingClientRect()); let worst = 0; for (let i = 0; i < r.length; i++) for (let j = 0; j < i; j++) { const w = Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left), h = Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top); if (w > 0 && h > 0) worst = Math.max(worst, Math.min(w, h)); } return worst; })()`)); for (const x of await page.eval(SIZES)) bad.add(x); await sleep(700); }
    check(over <= 2 && !bad.size, `${f} at ${size[0]}x${size[1]}: nothing covers a plate (${over.toFixed(0)} px), sizes ${[...bad].slice(0, 4).join(' | ')}`); await page.shot(`plates-${f}-${size[0]}`);
    await page.eval("document.querySelector('.cb-pause').click()"); await sleep(250); const under = await page.eval("(() => { const n = document.querySelector('.cb-note').getBoundingClientRect(); return [...document.querySelectorAll('.cb-plate:not([data-gone=true]), .cb-pause, .cb-banner:not([hidden])')].filter(e => { const r = e.getBoundingClientRect(); return Math.min(r.right, n.right) - Math.max(r.left, n.left) > 1 && Math.min(r.bottom, n.bottom) - Math.max(r.top, n.top) > 1; }).map(e => e.className); })()");
    check(!under.length && !(await page.eval(SIZES)).length, `${f} at ${size[0]}x${size[1]}: the pause box covers nothing ${under}`); await page.close();
  }
  if (!ONLY || ONLY === 'answer') for (const f of ['magpie', 'trio']) for (const size of [wide, tall, low]) for (const way of ['button', 'key', 'banner']) { // a warning from a ship we do not aim at: the glowing shot answers it, target included
    const page = await open(size, `?fight=${f}&seed=21`), D = 'window.battle.debug', tell = `${f} ${size[0]} ${way}`; await page.until(`${D}.b.tick > 20`);
    // The second ship warns first, and the next warning comes right after the first is broken, from the leader.
    await page.eval(`(() => { const b = ${D}.b; b.planned = 1; b.planAt = b.tick + 5; b.enemies.forEach(e => { e.plans = e.kind === 'sloop' ? 1 : 0; }); })()`); const [lead, second] = await page.eval(`${D}.b.enemies.map(e => e.id)`);
    const answerIt = async () => { await sleep(300); if (way === 'key') await page.key('Digit3', 'Digit3', { fast: true }); else await page.press(...await page.eval(`(() => { const r = document.querySelector(${way === 'button' ? "'.cb-shot[data-help=true]'" : "'.cb-banner'"}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`)); await sleep(150); };
    await page.until(`${D}.b.plan`, 6000); check(await page.eval(`${D}.b.plan.id === '${second}' && ${D}.b.target === '${lead}' && document.querySelectorAll('.cb-shot')[2].dataset.help === 'true'`), `${tell}: the second ship warns while we aim at the leader`);
    await answerIt(); check(await page.eval(`${D}.b.target === '${second}' && ${D}.b.shot === 'grape' && document.querySelectorAll('.cb-plate')[1].getAttribute('aria-pressed') === 'true' && document.querySelector('.cb-btext span').textContent.includes(document.querySelectorAll('.cb-plate')[1].querySelector('b').textContent)`), `${tell}: the answer aims at her and says so`); await page.shot(`answer-${f}-${size[0]}-${way}`);
    const end = await page.eval(`new Promise(done => { const from = ${D}.b.enemies[1].plans, hull = ${D}.b.player.hull, look = setInterval(() => { if (!${D}.b.plan) { clearInterval(look); ${D}.b.planAt = ${D}.b.tick + 3; ${D}.b.planned = 0; setTimeout(() => done([document.querySelector('.cb-btext b').textContent, ${D}.b.target]), 60); } }, 20); })`);
    check(/gunners run/.test(end[0]) && end[1] === lead, `${tell}: her plan breaks, and we aim at the leader again (${end})`);
    await page.until(`${D}.b.plan`, 6000); await page.press(...await page.eval(`(() => { const r = document.querySelectorAll('.cb-plate')[1].getBoundingClientRect(); return [r.x + 40, r.y + 12]; })()`)); await sleep(100); check(await page.eval(`${D}.b.target === '${second}' && ${D}.b.plan.id === '${lead}'`), `${tell}: then the leader warns, while the player aims at the second`);
    const can = await page.eval(`document.querySelector('.cb-shot[data-help=true]') !== null`); if (can) { await answerIt(); check(await page.eval(`${D}.b.target === '${lead}'`), `${tell}: the second warning in a row is answered too`); }
    check(!page.problems.length, `${tell}: no errors ${page.problems}`); await page.close();
  }
  if (!ONLY || ONLY === 'cost') for (const size of [wide, tall, low]) { // what an ignored warning cost, "Aim" instead of "Load", the old shot comes back
    const page = await open(size, '?fight=magpie&seed=21'), D = 'window.battle.debug', text = q => page.eval(`document.querySelector('.cb-btext ${q}').textContent`), tell = `cost ${size[0]}`, plan = (who, n) => page.eval(`(() => { const b = ${D}.b; b.plan = null; b.planned = ${who}; b.planAt = b.tick + 2; b.enemies[${who}].plans = ${n}; b.player.hull = b.player.hullMax; b.enemies.forEach(e => { e.sails = 100; e.hull = e.hullMax; e.resolve = 100; }); })()`), help = async () => { await sleep(150); await page.press(...await page.eval("(() => { const r = document.querySelector('.cb-shot[data-help=true]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")); await sleep(120); };
    await page.until(`${D}.b.tick > 20`); const kinds = {}; for (const n of [0, 1]) { await plan(1, n); await page.until(`${D}.b.plan`, 4000); const kind = await page.eval(`${D}.b.plan.kind`); kinds[kind] = n; await page.until(`!${D}.b.plan`, 15000); await page.until("document.querySelector('.cb-btext b').textContent.includes('hull lost')", 4000).catch(() => {});
      check(/^(Rammed|Broadside)! \d+% hull lost$/.test(await text('b')) && await text('span') === (kind === 'ram' ? 'Chain would have stopped her' : 'Grape would have cleared her deck'), `${tell}: an ignored ${kind} says what it cost and what stops it (${await text('b')} / ${await text('span')})`); await page.shot(`cost-${kind}-${size[0]}`); }
    await page.eval(`${D}.b.shot = 'grape'; ${D}.b.target = 'magpie'; undefined`); await plan(1, kinds.broadside); await page.until(`${D}.b.plan`, 4000); await sleep(120); check(/^Aim Grape at /.test(await text('span')), `${tell}: Grape is loaded, so it says ${await text('span')}`); await page.shot(`aim-${size[0]}`);
    await page.eval(`${D}.b.shot = 'round'; undefined`); await plan(0, 0); await page.until(`${D}.b.plan`, 4000); const answers = await page.eval(`${D}.b.plan.kind === 'broadside' ? 'grape' : 'chain'`); await help(); check(await page.eval(`${D}.b.shot === '${answers}'`), `${tell}: the glowing shot is loaded`);
    await page.until(`!${D}.b.plan`, 15000); await sleep(120); check(await page.eval(`${D}.b.shot === 'round'`) && await text('span') === 'Round is loaded again', `${tell}: afterwards the old shot is back, and the banner says so (${await text('b')} / ${await text('span')})`); await page.shot(`again-${size[0]}`);
    await plan(0, 0); await page.until(`${D}.b.plan`, 4000); await help(); await page.press(...await page.eval(`(() => { const r = document.querySelectorAll('.cb-shot')[['round','chain','grape'].indexOf('${answers}')].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`)); await page.until(`!${D}.b.plan`, 15000); await sleep(120); check(await page.eval(`${D}.b.shot === '${answers}'`), `${tell}: a second press keeps the new shot`);
    await page.eval(`${D}.b.planAt = 1e9; ${D}.b.shots.length = 0; ${D}.b.player.reload = 1e6; ${D}.b.enemies.forEach((e, i) => { e.resolve = i ? 34 : 36; }); undefined`); await sleep(400); check(await page.eval(`(() => { const [a, b] = [...document.querySelectorAll('.cb-plate')].map(p => { const u = p.querySelector('.cb-resolve u').getBoundingClientRect(), m = p.querySelector('.cb-resolve em').getBoundingClientRect(); return [u.right - m.right, u.right - m.left]; }); return a[0] >= 1 && b[1] <= 0; })()`), `${tell}: 36 is seen above the mark and 34 below it`); await page.shot(`mark-${size[0]}`);
    check(!page.problems.length, `${tell}: no errors ${page.problems}`); await page.close();
  }
  { // pause, orders while paused, keys, hidden page, destroy
    const page = await open(wide, '?fight=two&seed=4'), D = 'window.battle.debug', key = c => page.key(c, c, { fast: true });
    await page.until(`${D}.b.tick > 60`); const at = await page.eval(`(() => { const r = document.querySelector('.cb-pause').getBoundingClientRect(); return [r.x + 20, r.y + 20]; })()`); await page.press(...at); await sleep(100);
    const tick = await page.eval(`${D}.b.tick`); await key('Digit2'); const pos = await page.eval(`(() => { const r = document.querySelectorAll('.cb-plate')[1].getBoundingClientRect(); return [r.x + 20, r.y + 20]; })()`); await page.press(...pos); await sleep(400);
    check(await page.eval(`${D}.b.tick === ${tick} && ${D}.b.shot === 'chain' && ${D}.b.target === 'penny'`), 'pause holds time; shot and target change while paused');
    check(await page.eval(`document.querySelectorAll('.cb-shot')[1].getAttribute('aria-checked') === 'true' && document.querySelectorAll('.cb-plate')[1].getAttribute('aria-pressed') === 'true'`), 'the screen shows it while paused');
    await key('Space'); await sleep(400); check(await page.eval(`${D}.b.tick > ${tick}`), 'Space goes on');
    const ship = await page.eval(`(() => { const s = ${D}.ships[1]; return [s.x, s.y - 40]; })()`); await page.press(...ship); await sleep(80); check(await page.eval(`${D}.b.target === 'plum'`), 'a press on the ship itself aims at it');
    await page.eval(`Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`); const hid = await page.eval(`${D}.b.tick`); await page.eval('delete document.hidden'); await sleep(300); check(await page.eval(`${D}.b.tick <= ${hid} + 1 && document.querySelector('.cb-paused') !== null`), 'a hidden page pauses, and stays paused');
    await page.eval('window.battle.destroy(); window.battle.destroy()'); await key('Digit1'); check(await page.eval(`document.querySelector('.cb') === null && window.done === null`), 'destroy removes everything and does not report a result'); check(!page.problems.length, `controls: no errors ${page.problems}`); await page.close();
  }
  for (const [size, n] of [[wide, 'wide'], [tall, 'tall'], [low, 'low']]) for (const f of ['duo', 'trio', 'four', 'rammer', 'boarder', 'mender']) await fight(size, `?fight=${f}&seed=${f.length * 7 + n.length}`, `fleet-${f}-${n}`);
  await fight(wide, '?fight=first&seed=11', '1280-first');
  await fight(tall, '?fight=first&seed=12', '360-first');
  await fight(low, '?fight=two&seed=13', '740-two');
  await fight(tall, '?fight=two&seed=14&guns=8', '360-two');
  await fight(wide, '?fight=magpie&seed=15&guns=8&hull=130', '1280-magpie');
  await fight(wide, '?fight=brig&seed=16&calm=1', '1280-calm');
  await fight(tall, '?fight=first&seed=17', '360-lazy-first', true);
  await fight(low, '?fight=magpie&seed=18', '740-lazy-magpie', true);
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
console.log(failed ? `${failed} FAILED` : 'all passed'); process.exitCode = failed ? 1 : 0;
