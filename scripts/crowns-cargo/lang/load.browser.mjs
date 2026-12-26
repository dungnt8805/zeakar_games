// Which tables are loaded, and when; what happens when one is missing, has a gap, or nothing arrives. node scripts/crowns-cargo/lang/load.browser.mjs <rehearsal folder>
import path from 'node:path';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
import { serve } from './server.mjs';

const GAME = path.join(path.resolve(process.argv[2]), 'public/playable/crowns-cargo'), LANGS = ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko'], browser = await launch(); let checks = 0, failed = 0;
const check = (name, ok, more = '') => { checks++; if (!ok) { failed++; console.log(`FAILED ${name} ${more}`); } };
const words = s => s.seen.filter(x => x.startsWith('/i18n/') && !x.endsWith('counts.js')).map(x => x.slice(6, -3));
try {
  for (const lang of [...LANGS, 'xx']) {
    const s = await serve(GAME, { pseudo: true }), id = lang === 'xx' ? 'en' : lang, p = await browser.page({ width: 1280, height: 720 });
    await p.goto(`${s.url}?lang=${lang}`); check(`${lang}: starts`, await p.until(`document.querySelector('.s-title button') && window.started`, 15_000), p.problems.join());
    const early = words(s); check(`${lang}: tables of the title`, early.length === (id === 'en' ? 5 : 5) && early.every(x => (id === 'en' ? /(^|\.)en$/ : new RegExp(`\\.${id}$`)).test(x)), early.join(' '));
    check(`${lang}: the page names its language`, await p.eval('document.documentElement.lang') === (id === 'zh' ? 'zh-Hans' : id));
    check(`${lang}: its style sheet`, s.seen.includes('/css/lang.css') === (id !== 'en'));
    await p.eval(`document.querySelector('[data-do=fresh]').click()`); await sleep(600); await p.eval(`document.querySelector('[data-do=sail]').click()`); await p.until(`document.getElementById('game').dataset.screen !== 'title'`, 10_000); await sleep(200);
    const late = words(s).slice(early.length); check(`${lang}: the rest when somebody sets sail`, late.length >= 8 && !late.some(x => /hale|dewit|bellini/.test(x)) && late.every(x => (id === 'en' ? /\.en$/ : new RegExp(`\\.${id}$`)).test(x)), late.join(' '));
    check(`${lang}: no errors`, !p.problems.length, p.problems.join(' | ')); await p.close(); s.close();
  }
  { // a missing table and a gap: English fills them
    const s = await serve(GAME, { pseudo: true, break: /captains\.fr\.js/ }), p = await browser.page({ width: 360, height: 640 });
    await p.goto(`${s.url}?lang=fr`); await p.until(`document.querySelector('.s-title button')`, 15_000); await p.eval(`document.querySelector('[data-do=fresh]').click()`); await sleep(300);
    const text = await p.eval(`document.querySelector('.choose').innerText`); check('a missing table: English in its place', /father/.test(text) && !/choose\./.test(text), text.slice(0, 200)); check('and only that one', words(s).filter(x => /(^|\.)en$/.test(x)).join() === 'captains.en', words(s).join()); await p.close(); s.close();
  }
  for (const lang of [...LANGS, 'xx']) for (const [what, broken] of [['the start', /main\.js$/], ['every table', /i18n\/(?!counts)/], ['a rule', /sys\/market\.js/], ['a style sheet', /css\/base\.css/]]) {
    const s = await serve(GAME, { pseudo: true, break: broken }), p = await browser.page({ width: 360, height: 640 }); await p.goto(`${s.url}?lang=${lang}`);
    const text = await p.until(`document.querySelector('.boot button') && document.querySelector('#game').innerText`, 8000); const own = { vi: 'Thử lại', zh: '重试', fr: 'Réessayer', th: 'ลองอีกครั้ง', ja: 'もう一度', ko: '다시 시도' }[lang] ?? 'Try again';
    check(`${lang}: the card without ${what}`, text?.includes(own), String(text)); await p.close(); s.close();
  }
} finally { await browser.close(); }
console.log(`${checks - failed} of ${checks} checks passed`); process.exitCode = failed ? 1 : 0;
