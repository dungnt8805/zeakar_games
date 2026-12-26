// The battle shows and names the right captain: the real page, for all four, at three sizes. Then the first warning: time to read, and clear words when the answer came too late.
// node scripts/crowns-cargo/tests/captain.browser.mjs [folder for pictures]
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { setOut } from '../../../public/playable/crowns-cargo/sys/open.js';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
const server = createServer((request, response) => {
  const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`, WHO = { ines: ['ines', /\bInês\b|\bDuarte\b/], thomas: ['hale', /\bThomas\b|\bHale\b/], annika: ['annika', /\bAnnika\b|\bDe Wit\b/], marco: ['marco', /\bMarco\b|\bBellini\b/] };
let failed = 0; const check = (ok, text, more = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}${ok ? '' : ` ${more}`}`); };
const browser = watched(await launch());
try {
  for (const [who, [face]] of Object.entries(WHO)) for (const [width, height] of [[1280, 720], [740, 360], [360, 640]]) {
    const p = await browser.page({ width, height }), at = `${who} ${width}`, state = store({ ...setOut(newGame(7, who)), intro: true }), others = Object.entries(WHO).filter(([w]) => w !== who).map(([, x]) => x[1]);
    await p.goto(`${url}?debug=1`); await p.until('window.cc?.app', 15_000);
    await p.eval(`(async () => { const s = JSON.parse(${JSON.stringify(state)}); await new Promise(done => cc.app.prepare(s.captain, done)); cc.app.state = s; cc.app.commit(); cc.app.prefs.calm = true; cc.battle(); })()`);
    const open = await p.until(`document.querySelector('.cb:not(.cb-loading) .cb-deck')`, 15_000); check(open, `${at}: the battle opens`); if (!open) { await p.close(); continue; }
    const text = await p.eval(`document.querySelector('.cb').innerText + [...document.querySelectorAll('.cb [aria-label]')].map(e => e.getAttribute('aria-label')).join(' ')`), wrong = others.filter(x => x.test(text)); check(!wrong.length, `${at}: names no other captain`, wrong.join());
    const seen = await p.eval(`(() => { const e = document.querySelector('.cb-face'), c = getComputedStyle(e); return { shown: c.display !== 'none', image: c.backgroundImage }; })()`);
    check(seen.image.includes(`/art/${face}-medal.webp`), `${at}: her or his own portrait${seen.shown ? '' : ' (not shown at this size)'}`, seen.image);
    if (seen.shown) check(await p.eval(`(async () => { const i = new Image(); i.src = getComputedStyle(document.querySelector('.cb-face')).backgroundImage.match(/url\\("([^"]+)"/)[1]; await i.decode(); return i.naturalWidth > 0; })()`), `${at}: the picture is there`);
    if (OUT) { await sleep(500); writeFileSync(path.join(OUT, `captain-${who}-${width}.png`), Buffer.from((await p.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }
    check(!p.problems.length, `${at}: no errors`, p.problems.join(' | ')); await p.close();
  }
  // The first battle: somebody closes the lesson and presses nothing, then the right shot, too late.
  const p = await browser.page({ width: 1280, height: 720 }), D = 'window.battle.debug', shot = `document.querySelectorAll('.cb-shot')`;
  await p.goto(`${url}dev-battle.html?fight=first&seed=11`); await p.until('window.battle', 9000); const go = `document.querySelector('.cb-coach:not([hidden]) button')`;
  await p.until(`${go}`, 9000); await p.eval(`${go}.click()`); if (!await p.until(`${D}.b.plan && ${go}`, 30_000)) throw new Error('no first warning');
  const kind = await p.eval(`${D}.b.plan.kind`), right = kind === 'broadside' ? 2 : 1; await p.eval(`${go}.click()`);
  const time = await p.eval(`new Promise(done => { const from = performance.now(), look = setInterval(() => { if (document.querySelector('.cb-shot[data-help=true]')) return; clearInterval(look); done((performance.now() - from) / 1000); }, 20); })`);
  check(time >= 5, `the first warning (${kind}) can be answered for ${time.toFixed(1)} s after the lesson is closed`);
  await p.eval(`${shot}[${right}].click()`); await p.until(`!${D}.b.plan`, 15_000);
  const words = await p.until(`/lost/.test(document.querySelector('.cb-btext b').textContent) && document.querySelector('.cb-btext').innerText`, 6000); check(/came too late/.test(words ?? ''), `then the banner says so: ${JSON.stringify(words)}`);
  check(await p.eval(`!document.querySelector('.cb-coach:not([hidden])')`), 'no lesson covers these words'); await sleep(2500); check(/came too late/.test(await p.eval(`document.querySelector('.cb-btext').innerText`)), 'they stay long enough to be read');
  check(!p.problems.length, 'first battle: no errors', p.problems.join(' | '));
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
console.log(failed ? `${failed} FAILED` : 'all passed'); process.exitCode = failed ? 1 : 0;
