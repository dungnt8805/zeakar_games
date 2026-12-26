// English must read exactly as before the switch: every view of the old and of the switched game, letter by letter (texts and descriptions). node scripts/crowns-cargo/lang/same.browser.mjs <rehearsal folder> [the game before the switch] [--pictures 1280,740,360,320: compares the pictures too, point by point] [--each 4: only every 4th view]
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { serve } from './server.mjs';
import { views } from './views.mjs';

const ROOT = path.resolve(process.argv[2]), NEW = path.join(ROOT, 'public/playable/crowns-cargo'), OLD = path.resolve((process.argv[3]?.startsWith('--') ? null : process.argv[3]) ?? path.join(import.meta.dirname, '../../../public/playable/crowns-cargo'));
const arg = n => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]; }, SIZES = { 1280: 720, 740: 360, 360: 640, 320: 568 }, widths = arg('pictures')?.split(',').map(Number) ?? [];
const LOOK = readFileSync(new URL('./look.page.js', import.meta.url), 'utf8'), list = (await views(ROOT)).filter(v => !v.battle && !v.voyage && !v.name.includes("-voyage-")) /* a ship on her way: the day runs */, browser = await launch(), bad = []; let n = 0;
try {
  const servers = await Promise.all([OLD, NEW].map(x => serve(x))), pages = await Promise.all(servers.map(async s => { const p = await browser.page({ width: 1280, height: 720 }); await p.goto(`${s.url}?debug=1&seed=5`); if (!await p.until('window.cc && window.started', 30_000)) throw new Error(p.problems.join()); await p.eval(`${LOOK}; cc.app.prefs.calm = true; 0`); return p; }));
  const READ = `(() => { const s = document.querySelector('.screen'); return (s.textContent + ' | ' + [...s.querySelectorAll('[aria-label], img[alt]')].map(e => e.getAttribute('aria-label') ?? e.alt).join(' | ')).replace(/\\s+/g, ' '); })()`;
  for (const v of list) { const [a, b] = await Promise.all(pages.map(async p => { await p.eval(`show(${JSON.stringify(v)})`); await sleep(40); return p.eval(READ); })); n++; if (a !== b) { let i = 0; while (a[i] === b[i]) i++; bad.push(`${v.name}: "${a.slice(Math.max(0, i - 30), i + 40)}" became "${b.slice(Math.max(0, i - 30), i + 40)}"`); } }
  if (widths.length) {
    const STILL = "document.head.insertAdjacentHTML('beforeend', '<style>*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }</style>'); 0", shot = async p => (await p.cdp('Page.captureScreenshot', { format: 'png' })).data, some = list.filter((_, i) => i % Number(arg('each') ?? 1) === 0); let m = 0;
    for (const p of pages) await p.eval(STILL);
    for (const width of widths) { for (const p of pages) await p.cdp('Emulation.setDeviceMetricsOverride', { width, height: SIZES[width], deviceScaleFactor: 1, mobile: false });
      for (const v of some) { m++; let same = false, two; for (let i = 0; i < 3 && !same; i++) { two = await Promise.all(pages.map(async p => { await p.eval(`show(${JSON.stringify(v)})`); await sleep(150 + i * 400); return shot(p); })); same = two[0] === two[1]; }
        if (!same) { bad.push(`picture ${width} ${v.name}`); if (arg('out')) two.forEach((x, i) => writeFileSync(path.join(arg('out'), `${width}-${v.name}-${i ? 'new' : 'old'}.png`), Buffer.from(x, 'base64'))); } } }
    console.log(`${m} pairs of pictures`);
  }
  for (const p of pages) bad.push(...p.problems); for (const s of servers) s.close();
} finally { await browser.close(); }
for (const x of bad.slice(0, 30)) console.log(x); console.log(`${n} views, ${bad.length} different`); process.exitCode = bad.length ? 1 : 0;
