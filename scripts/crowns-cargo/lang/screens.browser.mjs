// Opens every screen of the rehearsed game in one language at three sizes and looks for text that is cut, lies over other text, was built in code or is not there.
// node scripts/crowns-cargo/lang/screens.browser.mjs <rehearsal folder> <lang> [--pseudo] [--size 1280,740,360,320 or any like 900x500] [--only parts of names, with commas] [--shots folder] [--shoot parts of names, with commas: pictures of these only] [--rooms file.json] [--known] [--no-torn | --torn]
// A second round follows by itself: the game as players get it, without the invisible keys (they glue words together), looking for words, names and numbers that lie on two lines. --no-torn leaves it out, --torn runs it alone.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { serve } from './server.mjs';
import { views } from './views.mjs';
import { tablesOf } from './check.mjs';

const arg = name => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; }, has = name => process.argv.includes(`--${name}`);
const ROOT = path.resolve(process.argv[2]), LANG = process.argv[3] ?? 'en', GAME = path.join(ROOT, 'public/playable/crowns-cargo'), SHOTS = arg('shots'), only = (arg('only') ?? '').split(','), shoot = (arg('shoot') ?? '').split(',');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const LOOK = readFileSync(new URL('./look.page.js', import.meta.url), 'utf8');
const SIZES = [[1280, 720], [740, 360], [360, 640], [320, 568], ...(arg('size') ?? '').split(',').filter(x => /^\d+x\d+$/.test(x)).map(x => x.split('x').map(Number))].filter(([w, h]) => !arg('size') || arg('size').split(',').some(x => x === String(w) || x === `${w}x${h}`));
const server = await serve(GAME, { pseudo: has('pseudo'), marks: !has('torn') }), list = (await views(ROOT)).filter(v => only.some(x => v.name.includes(x))), browser = await launch();
/** Names that must never lie on two lines. */
const whole = [...new Set(Object.values(await tablesOf(GAME, LANG)).flatMap(t => Object.entries(t).filter(([k]) => /^(port|good|low)\.[a-z]+$/i.test(k)).map(([, x]) => x)))].filter(x => x.length > 1).sort((a, b) => b.length - a.length);
const rooms = {}, found = new Map(), errors = [], joined = new Map(); let count = 0;
try {
  await Promise.all(SIZES.slice(0, 2).map(async (_, worker) => { // two pages in one browser
    for (const [width, height] of SIZES.filter((_, i) => (SIZES.length === 1 ? worker === 0 : i % 2 === worker))) {
      const page = await browser.page({ width, height });
      await page.goto(`${server.url}?debug=1&seed=5&lang=${LANG}`); if (!await page.until('window.cc && window.started', 30_000)) throw new Error(`no game: ${page.problems.join(' ')}`);
      await page.eval(`${LOOK}; document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { animation: none !important; transition: none !important; }</style>'); cc.app.prefs.calm = true; window.KEYS ??= []; window.WHOLE = ${JSON.stringify(whole)}; 0`);
      for (const v of list) {
        const before = page.problems.length;
        const said = await page.eval(`show(${JSON.stringify(v)})`).catch(error => error.message.split('\n')[0]);
        if (said) { if (!v.maybe) errors.push(`${width} ${v.name}: ${said}`); if (v.maybe) continue; }
        for (let i = 0; i < (v.battle ? 4 : 1); i++) {
          await sleep(v.battle ? 1500 : 60);
          const { bad, texts, pairs } = await page.eval(`look()`); count++; for (const p of pairs) { const [keys, text] = p.split(' :: '), id = keys.replace(/(\.\w+)*?\.(\w+)(?= \+|$)/g, m => m); joined.has(id) || joined.set(id, `${text} (${v.name})`); }
          for (const [key, what, text] of bad) { if (what.startsWith('torn') !== has('torn')) continue; const id = `${what} | ${key}${what.startsWith('torn') ? ` | ${text.split(' :: ')[0]}` : ''}`, f = found.get(id) ?? { what, key, text, sizes: new Set(), views: new Set() }; f.sizes.add(width); f.views.add(v.name); found.set(id, f); }
          for (const [key, x] of Object.entries(texts)) { const r = rooms[key] ??= { kind: x.kind, views: [], room: {} }; if (r.views.length < 3 && !r.views.includes(v.name)) r.views.push(v.name); if (x.room && !(r.room[width] <= x.room)) r.room[width] = x.room; if (x.kind === 'button') r.kind = 'button'; }
        }
        if (SHOTS && shoot.some(x => v.name.includes(x))) writeFileSync(path.join(SHOTS, `${LANG}-${width}-${v.name}.png`), Buffer.from((await page.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
        if (page.problems.length > before) errors.push(`${width} ${v.name}: ${page.problems.slice(before).join(' ')}`);
      }
      await page.close();
    }
  }));
} finally { await browser.close(); server.close(); }
/** What the English game has at the same place is no fault of a translation: known.json, written by an English run with --known. */
const KNOWN = new URL('./known.json', import.meta.url), known = LANG === 'en' ? [] : JSON.parse(readFileSync(KNOWN, 'utf8'));
const all = [...found.values()].filter(f => !known.includes(`${f.what} | ${f.key}`)).map(f => ({ what: f.what, key: f.key, text: f.text, sizes: [...f.sizes], views: [...f.views].slice(0, 4), n: f.views.size })).sort((a, b) => a.what.localeCompare(b.what) || b.n - a.n);
for (const f of all) console.log(`${f.what.padEnd(9)} ${f.key} [${f.sizes}] in ${f.n}: ${f.views[0]} :: ${f.text.slice(0, 90)}`);
for (const e of errors) console.log(`ERROR     ${e.slice(0, 260)}`);
if (has('known') && LANG === 'en') writeFileSync(KNOWN, `${JSON.stringify(all.map(f => `${f.what} | ${f.key}`), null, 1)}\n`);
/** Real texts that stood in all sizes without a finding: check.mjs believes the picture more than the number in rooms.json. */
if (LANG !== 'en' && !has('pseudo') && !has('torn') && !arg('size')) {
  const FITS = new URL('./fits.json', import.meta.url), fits = existsSync(FITS) ? JSON.parse(readFileSync(FITS, 'utf8')) : {}, bad = new Set(all.filter(f => f.what !== 'overlap').map(f => f.key)), own = Object.assign({}, ...Object.values(await tablesOf(GAME, LANG)));
  fits[LANG] ??= {}; for (const [key, r] of Object.entries(rooms)) { if (bad.has(key)) delete fits[LANG][key]; else if (own[key] && ['button', 'sign', 'heading', 'label'].includes(r.kind)) fits[LANG][key] = own[key]; }
  writeFileSync(FITS, `${JSON.stringify(fits, null, 1)}\n`);
}
if (arg('rooms')) writeFileSync(arg('rooms'), JSON.stringify({ rooms, found: all, joined: Object.fromEntries(joined) }, null, 1));
console.log(`${LANG}${has('pseudo') ? ' (made up)' : has('torn') ? ', torn words' : ''}: ${count} views, ${Object.keys(rooms).length} texts seen, ${all.length} findings, ${errors.length} errors`);
process.exitCode = all.length || errors.length ? 1 : 0;
if (LANG !== 'en' && !['torn', 'no-torn', 'pseudo'].some(has)) process.exitCode = spawnSync(process.execPath, [...process.argv.slice(1).filter(x => x !== '--known'), '--torn'], { stdio: 'inherit' }).status || process.exitCode;
