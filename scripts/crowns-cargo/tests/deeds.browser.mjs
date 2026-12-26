// The page "Deeds" in the Ledger, the best worth in the storage, and the line after the last card, at five sizes. node scripts/crowns-cargo/tests/deeds.browser.mjs [folder for pictures]
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { watched } from './unfilled.mjs';
import { deeds, watch } from '../../../public/playable/crowns-cargo/sys/deeds.js';
import { newGame, store } from '../../../public/playable/crowns-cargo/sys/game.js';
import { openUp, setOut } from '../../../public/playable/crowns-cargo/sys/open.js';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), OUT = process.argv[2], TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = createServer((request, response) => {
  const file = path.join(GAME, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); response.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`;
const LAYOUT = `(() => { const bad = [], seen = e => e.getBoundingClientRect().width && !e.closest('[hidden]');
  if (document.documentElement.scrollWidth > innerWidth) bad.push('scrolls sideways');
  for (const e of document.querySelectorAll('.sheet button, .page button')) { if (!seen(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) bad.push('small ' + e.textContent); if (r.right > innerWidth + 1 || r.left < -1) bad.push('outside ' + e.textContent); if (e.scrollWidth > e.clientWidth + 1) bad.push('cut ' + e.textContent); }
  for (const e of document.querySelectorAll('.sheet *, .page *')) if (seen(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) { if (parseFloat(getComputedStyle(e).fontSize) < 14) bad.push('tiny ' + e.textContent); if (/\\{\\w+\\}|undefined|NaN|deeds?\\.\\w/.test(e.textContent)) bad.push('text ' + e.textContent); }
  for (const e of document.querySelectorAll('.sheet, .sheet [data-scroll], .page [data-scroll], .fortune div')) if (seen(e) && e.scrollWidth > e.clientWidth + 1) bad.push('wide ' + e.className);
  const box = document.querySelector('.sheet:not([hidden]) [data-scroll], .page [data-scroll]'); if (box && box.scrollHeight > box.clientHeight + 2 && box.clientHeight < 120) bad.push('only ' + box.clientHeight + ' px to read in');
  return [...new Set(bad)]; })()`;
const old = Object.assign(setOut(newGame(7, 'thomas')), { trips: 60, day: 900, coins: 48_250, saga: { id: 'hale', past: [], story: { id: 'done', stage: 'done', sold: 0, tries: 0, chosen: {}, card: null } } });
openUp(old); old.endSeen = true; // chapter 1 is long over, and its card has been read
const later = structuredClone(old); watch(later); later.deeds.top = { port: 'veracruz', good: 'copperware', n: 90, coins: 12_345, day: 880 }; later.day += 5; watch(later);
const first = setOut(newGame(7, 'ines'));
let checks = 0, failed = 0;
const check = (name, ok, more = '') => { checks++; if (!ok) { failed++; console.log(`FAILED ${name} ${more}`); } };
const browser = watched(await launch());
try {
  for (const [width, height] of [[1280, 720], [768, 1024], [740, 360], [360, 640], [320, 568]]) {
    for (const [name, state] of [['early', first], ['old', old], ['later', later]]) {
      const before = `if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('milaan.crownsCargo.save.${state.captain}', ${JSON.stringify(store(state))}); localStorage.setItem('milaan.crownsCargo.captain', '${state.captain}'); }`;
      const p = await browser.page({ width, height, before }), at = `${width}x${height} ${name}`;
      await p.goto(`${url}?debug=1`); // debug gives window.cc
      check(`${at}: starts`, await p.until('window.cc?.app', 15_000));
      await p.eval(`(async () => { const s = ${JSON.stringify({ ...state, intro: true })}; await new Promise(done => cc.app.prepare(s.captain, done)); cc.app.state = s; cc.app.commit(); cc.app.go('port'); })()`);
      await sleep(500);
      const opened = await p.eval(`(() => { const b = document.querySelector('[data-id=ledger]'); if (!b) return false; b.click(); return true; })()`);
      check(`${at}: the ledger from the third call in port on`, opened === (state.trips >= 2));
      if (!opened) { await p.close?.(); continue; }
      await p.until(`document.querySelector('.ledger')`); await p.eval(`document.querySelector('.ledger [data-id=deeds]')?.click()`);
      check(`${at}: the page`, await p.until(`document.querySelectorAll('.deeds li').length === 10`, 4000));
      check(`${at}: done`, await p.eval(`document.querySelectorAll('.deeds .done').length`) === deeds(state === old ? (() => { const s = structuredClone(old); watch(s, ['thomas']); return s; })() : later, ['thomas']).filter(d => d.done).length);
      const bad = await p.eval(LAYOUT); check(`${at}: layout`, !bad.length, bad.join(' | '));
      if (OUT) { const shot = async more => writeFileSync(path.join(OUT, `deeds-${width}-${name}${more}.png`), Buffer.from((await p.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); await sleep(300); await shot(''); if (name === 'later') { await p.eval(`document.querySelector('.ledger [data-scroll], .ledger .book').scrollTop = 9999`); await sleep(100); await shot('-end'); } }
      if (name === 'old') {
        await p.eval(`(() => { cc.app.state.saga.story.card = 'end'; cc.app.go('tale'); })()`); await sleep(400);
        check(`${at}: the line after the last card`, /trade goes on/.test(await p.eval(`document.querySelector('.page')?.textContent ?? ''`)));
        const end = await p.eval(LAYOUT); check(`${at}: last card`, !end.length, end.join(' | '));
      }
      check(`${at}: no errors`, !p.problems.length, p.problems.join(' | ')); await p.close?.();
    }
  }
  const p = await browser.page({ width: 1280, height: 720, before: `if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('milaan.crownsCargo.save.thomas', ${JSON.stringify(store(old))}); localStorage.setItem('milaan.crownsCargo.captain', 'thomas'); }` });
  await p.goto(url); await p.until(`document.querySelector('.s-title button')`, 15_000); await sleep(500);
  await p.eval(`document.querySelector('.s-title [data-do=go]').click()`);
  const best = await p.until(`localStorage.getItem('milaan.crownsCargo.best')`, 8000); check('the real storage holds the best worth as a plain number', /^\d+$/.test(best ?? ''), String(best)); console.log(`best = ${best}, told = ${await p.eval(`localStorage.getItem('milaan.crownsCargo.told')`)}`);
  await p.until(`document.querySelector('.s-port [data-id=ledger]')`); await p.eval(`document.querySelector('[data-id=ledger]').click()`); await sleep(300); await p.eval(`document.querySelector('.ledger [data-id=deeds]').click()`);
  check('an old voyage opens the page at once', await p.until(`document.querySelectorAll('.deeds .done').length === 1`), p.problems.join()); check('no errors', !p.problems.length, p.problems.join());
} finally { await browser.close(); server.close(); }
console.log(`${checks - failed} of ${checks} checks passed`); process.exitCode = failed ? 1 : 0;
