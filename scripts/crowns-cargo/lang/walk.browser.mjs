// One walk through chapter 1 in one language, with real clicks, voyages and battles, on the switched game. Every text on the screen carries its key (server.mjs, marks), so English that stood in for a missing translation, a bare key or an open slot cannot hide.
// On the way: a reload in port, and in the middle of a voyage a change to another language and back, as the site makes it (?lang=; the game itself has no menu for it).
// node scripts/crowns-cargo/lang/walk.browser.mjs <rehearsal folder> <lang> <ines | thomas | annika | marco> [width] [seed] [folder for pictures]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { tablesOf } from './check.mjs';
import { english } from './counts.mjs';
import { serve } from './server.mjs';

const [, , ROOT, LANG, who = 'ines', wide = '1280', seed = '11', OUT] = process.argv, GAME = path.join(path.resolve(ROOT), 'public/playable/crowns-cargo'), width = Number(wide), height = { 1280: 720, 360: 640, 740: 360, 320: 568 }[width];
const OTHER = { vi: 'ja', zh: 'fr', fr: 'th', th: 'ko', ja: 'vi', ko: 'zh' }[LANG], TAG = l => (l === 'zh' ? 'zh-Hans' : l), KEY = `milaan.crownsCargo.save.${who}`;
if (OUT) mkdirSync(OUT, { recursive: true });
const flat = async l => Object.assign({}, ...Object.values(await tablesOf(GAME, l))), own = { [LANG]: await flat(LANG), [OTHER]: await flat(OTHER) }, en = Object.assign({}, ...Object.values(await english(GAME)));
const LOOK = readFileSync(new URL('./look.page.js', import.meta.url), 'utf8');
const server = await serve(GAME, { marks: true }), browser = await launch(), page = await browser.page({ width, height, before: `crypto.getRandomValues = a => a.fill(${Number(seed)});` });
const value = js => page.eval(js), place = () => value(`document.getElementById('game')?.dataset.screen ?? ''`), has = css => value(`(() => { const e = document.querySelector(${JSON.stringify(css)}); return !!e && !e.disabled; })()`), saved = () => value(`(async () => { const { load } = await import(new URL('sys/game.js', location.href).href), text = localStorage.getItem('${KEY}'); return text && load(text); })()`) /* the save is written in a short form */;
const click = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 4000); if (!await page.click(`document.querySelector(${JSON.stringify(css)})`)) throw new Error(`nothing to press: ${css} on ${await place()}`); };
const faults = () => page.problems.filter(p => !/AudioContext encountered an error from the audio device/.test(p));
const notes = new Map(), layout = new Map(), latin = new Set(), keys = new Set(), done = [], began = Date.now(); let now = LANG, met = false, looks = 0, voyages = 0, battles = 0, pictures = 0, same = '', stuck = 0;
const note = (what, where) => { if (!notes.has(what)) notes.set(what, where); };
async function look(where, picture = false) {
  const { bad, texts } = await value('look()'); looks++;
  if (await value('document.documentElement.lang') !== TAG(now)) note(`the page says it is ${await value('document.documentElement.lang')}, not ${now}`, where);
  for (const key of Object.keys(texts)) { if (key === '-') continue; keys.add(key); if (own[now][key] === undefined) note(`English on the screen: ${key}${en[key] === undefined ? ' (no such key)' : ''}`, where); }
  for (const [key, what, text] of bad) (['in code', 'slot', 'no text'].includes(what) ? notes : layout).set(`${what}: ${key} :: ${text.slice(0, 70)}`, where);
  if (!['vi', 'fr'].includes(now)) for (const w of await value(`(document.body.innerText.replace(/[\\u200c\\u200d\\u2060\\ufeff]/g, '').match(/\\p{Script=Latin}{3,}(?: \\p{Script=Latin}{2,})*/gu) ?? [])`)) latin.add(`${now}: ${w}`);
  if (picture && OUT) writeFileSync(path.join(OUT, `${LANG}-${who}-${String(++pictures).padStart(3, '0')}-${where.replace(/[^\w-]/g, '_')}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
}
/** Opens the page as the site does. state = what look() asks the game for: the names of the ships. */
async function open(lang) {
  now = lang; await page.goto(`${server.url}?lang=${lang}`); if (!await page.until(`document.querySelector('.choices button')`, 20_000)) throw new Error(`no title in ${lang}: ${faults()}`);
  await value(`(async () => { ${LOOK}; window.readSave = (await import(new URL('sys/game.js', location.href).href)).load; window.cc ??= { app: { get state() { const text = localStorage.getItem('${KEY}'); return text && readSave(text); } } }; 0; })()`); await sleep(400); await look(`title ${lang}`, true);
}
const FIGHT = `(() => { const on = e => e && e.offsetParent && e.getAttribute('aria-disabled') !== 'true' && !e.disabled, coach = document.querySelector('.cb-coach:not([hidden]) button'); if (on(coach)) return coach.click();
  const help = [...document.querySelectorAll('.cb button')].find(b => on(b) && b.dataset.help === 'true'); if (help) return help.click();
  const [repair, board] = document.querySelectorAll('.cb-order'); if (on(board)) return board.click();
  if (!document.querySelector('.cb-plate[data-state=plan]')) { const round = document.querySelector('.cb-shot'); if (round && round.getAttribute('aria-checked') !== 'true') round.click(); const hull = parseInt(document.querySelector('.cb').innerText.match(/(\\d+)\\s*%/)?.[1] ?? '100'); if (hull < 60 && on(repair)) repair.click(); } })()`;
const what = s => JSON.stringify([s?.day, s?.coins, s?.hold, s?.ships?.length]);
async function changes(when) { // in the middle of a voyage
  const before = await saved(); await open(OTHER); await click('[data-do=go]');
  if (!await page.until(`!['title', ''].includes(document.getElementById('game').dataset.screen)`, 20_000)) throw new Error('the voyage does not go on in the other language');
  await sleep(900); await look(`in ${OTHER}, ${await place()}`, true); const there = await place(), mid = await saved();
  await open(LANG); await click('[data-do=go]'); await page.until(`!['title', ''].includes(document.getElementById('game').dataset.screen)`, 20_000); await sleep(600); await look(`back in ${LANG}, ${await place()}`, true);
  if (what(before) !== what(mid) || what(mid) !== what(await saved())) note(`the save changed with the language: ${what(before)} ${what(mid)} ${what(await saved())}`, 'at sea'); done.push(`${LANG} > ${OTHER} > ${LANG} ${when} (went on at: ${there})`);
}
let ended = false, stopped = '';
try {
  await open(LANG); await click('[data-do=fresh]'); await sleep(400); await click(`[data-do=pick][data-id=${who}]`); await sleep(300); await look('choice', true); await click('[data-do=sail]');
  if (!await page.until(`document.getElementById('game').dataset.screen !== 'title'`, 20_000)) throw new Error('the voyage does not begin');
  for (const end = Date.now() + 25 * 60_000; Date.now() < end && !faults().length;) {
    const where = await place(); if (!['voyage', 'battle'].includes(where)) { await sleep(350); const text = await value(`document.querySelector('.screen').innerText`); stuck = text === same ? stuck + 1 : 0; same = text; if (stuck > 14) throw new Error(`stuck on ${where}`); await look(where, stuck === 0); }
    if (where === 'end') { ended = true; await click('[data-do=on]'); await sleep(700); await look(`after the end: ${await place()}`, true); break; }
    if (where === 'tale' || where === 'story' || where === 'lin') { if (await has('[data-do=ask]')) { await click('[data-do=ask]'); await sleep(300); await look('choice in a story', true); await click('[data-do=pick]'); } await click('[data-do=on]'); }
    else if (where === 'title') await click('[data-do=go]');
    else if (where === 'port') {
      const [key, go, arg] = (await value(`document.querySelector('.s-port').dataset.next`)).split(' '), sheet = await value(`document.querySelector('.s-port').dataset.sheet ?? ''`);
      if (!done.some(d => /reload/.test(d)) && voyages) { const before = await saved(); await page.cdp('Page.reload'); await sleep(1500); if (!await page.until(`document.querySelector('.choices button')`, 20_000)) throw new Error('no title after the reload'); await value(`(async () => { ${LOOK}; window.readSave = (await import(new URL('sys/game.js', location.href).href)).load; window.cc ??= { app: { get state() { const text = localStorage.getItem('${KEY}'); return text && readSave(text); } } }; 0; })()`); await look('title after a reload', true); if (what(before) !== what(await saved())) note('the save changed with the reload', 'port'); done.push('reload in port'); await click('[data-do=go]'); await sleep(900); await look('port after a reload', true); continue; }
      if (!sheet) { await click('.next'); continue; }
      if (go !== sheet) { await click('[data-k=close]'); continue; }
      if (sheet === 'governor') {
        if (key === 'step.jobs' && await has('.offer:has(.pennant)')) { await click('.offer:has(.pennant)'); await sleep(300); await look('a job'); await click('[data-act=take]'); }
        else for (const css of ['[data-act=report][data-key][data-k=main]', '.options [data-key]:not(:disabled)', '.pays2 .red', ...(key === 'next.job' ? ['[data-act=hand]'] : []), '[data-k=main]', '[data-act=quick]', '[data-k=close]']) if (await has(css)) { await click(css); break; }
      } else if (sheet === 'tavern') { await click(`[data-act=who][data-id=${arg}]`).catch(() => {}); if (await has('[data-act=hire]')) await click('[data-act=hire]'); else if (await has('[data-act=round]')) await click('[data-act=round]'); await sleep(1100); }
      else if (sheet === 'shipyard') { if (await has('.sale') && await has('[data-act=buy].red')) { await click('[data-act=buy].red'); await click('[data-act=yes]'); } else await click(await has('.jobs .red') ? '.jobs .red' : `[data-act=${key.startsWith('next.repair') && await has('[data-act=repairAll]') ? 'repairAll' : ['guns', 'hull', 'hold'].includes(arg) ? arg : 'repair'}]`); }
      else if (sheet === 'market') { if (await has('[data-act=by][data-n=most][aria-checked=false]')) await click('[data-act=by][data-n=most]'); await click(await has('.good .btn.red:not(:disabled)') ? '.good .btn.red:not(:disabled)' : `[data-act=${/sell/i.test(key) ? 'sell' : 'buy'}][data-good=${arg}]`); }
      else if (sheet === 'warehouse') await click(await has(`[data-act=in][data-good=${arg}]`) ? `[data-act=in][data-good=${arg}]` : await has('.sheet .red') ? '.sheet .red' : '[data-act=key]'); else await click('[data-k=close]');
    } else if (where === 'map') { if (await value(`!!document.querySelector('.voyage').dataset.pick`)) { await click('[data-do=sail]'); voyages++; await sleep(700); } else await value(`(document.querySelector('.offers .pennant')?.closest('button') ?? document.querySelector('.offers button')).click()`); }
    else if (where === 'voyage') { await look('voyage'); if (voyages === 2 && !done.some(d => /at sea/.test(d))) { await changes('at sea'); continue; } if (await has('[data-do=fast]')) await value(`document.querySelector('[data-do=fast]')?.click()`); await sleep(300); }
    else if (where === 'meeting' && (met = true) && !done.some(d => /meeting/.test(d))) { await changes('before a meeting'); }
    else if (where === 'meeting') { const poor = Object.keys((await value('look()')).texts).some(k => /^odds\.(poor|verypoor|bad|low)/i.test(k)); await click(poor && await has('[data-do=pay]') ? '[data-do=pay]' : '[data-do=fight]'); }
    else if (where === 'battle') { battles++; const from = Date.now(); for (let i = 0; await place() === 'battle' && Date.now() - from < 240_000; i++) { if (i % 6 === 2) await look('battle', i === 14).catch(() => {}); await value(FIGHT).catch(() => {}); await sleep(300); } }
    else if (where === 'result') { await click('[data-do=on]'); } else await sleep(100);
  }
  if (ended) { if (await place() !== 'port') { await click('[data-do=on]').catch(() => {}); await sleep(600); } if (await has('[data-do=menu]')) { await click('[data-do=menu]'); await sleep(400); await look('settings', true); if (await has('[data-do=how]')) { await click('[data-do=how]'); await sleep(300); await look('how it works', true); } } }
} catch (error) { stopped = error.message; await look('stopped', true).catch(() => {}); }
const s = await saved().catch(() => null), good = ended && !stopped && !faults().length && !notes.size && done.length === (met ? 3 : 2);
console.log(`${good ? 'PASS' : 'FAIL'} ${LANG} ${who} ${width}x${height}: ${ended ? 'end of chapter 1' : `stopped at ${await place().catch(() => '?')}`} ${stopped}, day ${s?.day}, ${s?.coins} coins, ${voyages} voyages, ${met ? '' : 'nobody met at sea, '}${battles} battles, ${looks} looks, ${keys.size} different texts, ${done.join('; ')}, ${Math.round((Date.now() - began) / 1000)} s`);
for (const [n, w] of notes) console.log(`!! ${n} [${w}]`); for (const f of faults()) console.log(`!! ${f.slice(0, 300)}`); for (const [n, w] of layout) console.log(`layout ${n} [${w}]`); if (latin.size) console.log(`Latin letters, to be read: ${[...latin].join(' | ')}`);
await browser.close(); server.close(); process.exit(good ? 0 : 1);
