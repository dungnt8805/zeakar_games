// Which language opens: no ?lang= at all, a language that does not exist, and the seven that do; then one save that is opened in all seven, one after the other, with real clicks.
// node scripts/crowns-cargo/lang/open.browser.mjs <rehearsal folder>
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { LANGS, tablesOf } from './check.mjs';
import { english } from './counts.mjs';
import { serve } from './server.mjs';

const GAME = path.join(path.resolve(process.argv[2]), 'public/playable/crowns-cargo'), LOOK = readFileSync(new URL('./look.page.js', import.meta.url), 'utf8'), KEY = 'milaan.crownsCargo.save.ines', flat = t => Object.assign({}, ...Object.values(t));
const own = { en: flat(await english(GAME)) }; for (const l of LANGS) own[l] = flat(await tablesOf(GAME, l));
const server = await serve(GAME, { marks: true }), browser = await launch(), page = await browser.page({ width: 1280, height: 720 }), bad = []; let n = 0;
const ok = (good, name) => { n++; console.log(`${good ? 'PASS' : 'FAIL'} ${name}`); if (!good) bad.push(name); }, value = js => page.eval(js), clean = `(s => s.replace(/[\\u200b\\u200c\\u200d\\u2060\\ufeff]/g, '').replace(/\\s+/g, ' ').trim())`;
async function open(query) { server.seen.length = 0; await page.goto(`${server.url}${query}`); if (!await page.until(`document.querySelector('.choices button')`, 20_000)) throw new Error(`no title for ${query}`); await value(`(async () => { ${LOOK}; window.readSave = (await import(new URL('sys/game.js', location.href).href)).load; window.cc ??= { app: { get state() { const text = localStorage.getItem('${KEY}'); return text && readSave(text); } } }; 0; })()`); await sleep(400); }
/** Every text on the screen stands in the table of this language, nothing is written in code, no slot is open. */
async function reads(lang) { const { bad: wrong, texts } = await value('look()'), left = Object.keys(texts).filter(k => k !== '-' && own[lang][k] === undefined), odd = wrong.filter(([, what]) => ['in code', 'slot', 'no text'].includes(what)); if (left.length || odd.length) console.log('  ', left.join(' '), JSON.stringify(odd).slice(0, 300)); return !left.length && !odd.length && Object.keys(texts).length > 3; }
const tag = () => value('document.documentElement.lang'), click = async css => { await page.until(`!document.getElementById('game').dataset.quiet`, 4000); return page.click(`document.querySelector(${JSON.stringify(css)})`); }; // the game takes no press while a screen comes up
try {
  let first = null;
  if (!process.argv.includes('--save')) for (const query of ['', '?lang=en', '?lang=xx', '?lang=', '?lang=constructor', '?lang=VI', '?lang=zh-Hans', '?lang=pt&seed=3']) { await open(query); const text = await value(`${clean}(document.querySelector('.screen').innerText)`); first ??= text; const others = server.seen.filter(p => /\.(vi|zh|fr|th|ja|ko)\.js$|lang\.css$/.test(p)); ok(await tag() === 'en' && text === first && await reads('en') && !others.length, `"${query}" opens in English and loads no other language${others.length ? `: ${others}` : ''}`); }
  if (!process.argv.includes('--save')) for (const lang of LANGS) { await open(`?lang=${lang}`); ok(await tag() === (lang === 'zh' ? 'zh-Hans' : lang) && await reads(lang) && !server.seen.some(p => LANGS.some(l => l !== lang && p.endsWith(`.${l}.js`))), `?lang=${lang} opens in ${lang} and loads no third language`); }
  // one save in all seven
  await open('?lang=vi'); await click('[data-do=fresh]'); await sleep(400); await click('[data-do=pick][data-id=ines]'); await sleep(300); await click('[data-do=sail]'); await page.until(`document.getElementById('game').dataset.screen === 'story'`, 20_000); await sleep(500); await click('[data-do=on]'); await page.until(`document.getElementById('game').dataset.screen === 'port'`, 10_000); await sleep(500);
  const save = () => value(`localStorage.getItem('${KEY}')`), start = await save(); ok(!!start, 'a voyage begun in Vietnamese is saved');
  for (const lang of ['en', ...LANGS]) { await open(lang === 'en' ? '' : `?lang=${lang}`); const title = await reads(lang); await click('[data-do=go]'); const there = await page.until(`document.getElementById('game').dataset.screen === 'port'`, 20_000); await sleep(600); const port = await reads(lang); await click('.sign[data-id=market]'); await sleep(500); const market = await reads(lang), now = await save(); ok(title && there && port && market && now === start, `the same save in ${lang}: title, port and market are ${lang}, and the save has not changed${now === start ? '' : ' (IT HAS)'}${title && there && port && market ? '' : ` (title ${title}, there ${there}, port ${port}, market ${market}: ${await value("document.querySelector('.s-port')?.dataset.sheet + ' ' + document.getElementById('game').dataset.screen")})`}`); }
  ok(!page.problems.length, `no error of the page ${page.problems.join(' ').slice(0, 300)}`);
} finally { await browser.close(); server.close(); }
console.log(`${n - bad.length} of ${n}`); process.exitCode = bad.length ? 1 : 0;
