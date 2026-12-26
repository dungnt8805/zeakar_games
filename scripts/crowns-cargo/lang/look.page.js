// Runs in the page of screens.browser.mjs. show(view) brings a prepared state; look() reads which text stands where and whether it fits.
window.press = css => { const e = document.querySelector(css); if (!e) throw new Error(`nothing to press: ${css}`); if (e.disabled) throw new Error(`off: ${css}`); e.click(); };
window.show = async v => {
  const app = cc.app; app.last = {}; document.getElementById('toast').hidden = true; for (const o of document.querySelectorAll('[data-overlay]')) o.querySelector('[data-do=close]')?.click();
  app.state = structuredClone(v.state); let said = '';
  try {
    app.resume(); if (v.open) press(`.sign[data-id=${v.open}]`); if (v.debt) press(`[data-act=debt][data-key=${v.debt}]`); if (v.ask) { app.go('tale'); press('[data-do=ask]'); }
    if (v.run) await (0, eval)(`(async () => { const app = cc.app; ${v.run} })()`);
  } catch (error) { said = error.message; }
  for (let i = 0; i < 40 && [...document.images].some(p => !p.complete); i++) await new Promise(done => setTimeout(done, 25));
  return said;
};
const ZERO = /[\u200b\u200c\u200d\u2060\ufeff]/g, bare = s => s.replace(ZERO, '');
/** The keys whose text lies in this string, and what lies outside of all. */
function read(text) {
  const keys = [], open = []; let outside = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\u200c') { const bits = text.slice(i + 1, i + 13); open.push(KEYS[parseInt(bits.replaceAll('\u2060', '0').replaceAll('\ufeff', '1'), 2)]); keys.push(open.at(-1)); i += 12; }
    else if (text[i] === '\u200d') open.pop();
    else if (!open.length) outside += text[i];
  }
  return { keys, outside };
}
const NAMES = () => [...new Set([...(cc.app.state?.ships ?? []).map(s => s.name).filter(Boolean)])];
/** Dates come from the browser in the language of the page; they are no text of ours. */
const DATES = () => { const l = document.documentElement.lang, out = []; for (const month of ['long', 'short']) for (let m = 0; m < 12; m++) out.push(...new Intl.DateTimeFormat(l === 'en' ? 'en-GB' : l === 'th' ? 'th-u-ca-gregory' : l, { month, day: 'numeric', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(1650, m, 9))).filter(p => /\p{L}/u.test(p.value)).map(p => p.value.trim())); return out.sort((a, b) => b.length - a.length); };
/** Words, names (window.WHOLE: ports and goods), and numbers with their unit, that lie on two lines. zh and ja may break between any two signs in running text: there only names, numbers and short labels (up to 12 signs) count. */
const lines = (n, from, to) => { const r = document.createRange(); r.setStart(n, from); r.setEnd(n, to); const rows = []; for (const q of r.getClientRects()) if (q.width > 1 && !rows.some(y => Math.abs(y - (q.top + q.bottom) / 2) < q.height * 0.5)) rows.push((q.top + q.bottom) / 2); return rows.length; };
function torn(n, e) {
  const at = [], lang = document.documentElement.lang.slice(0, 2), signs = ['zh', 'ja'].includes(lang); let s = ''; for (let i = 0; i < n.data.length; i++) if (!/[\u200b\u200c\u200d\u2060\ufeff\u00ad]/.test(n.data[i])) { at.push(i); s += n.data[i]; }
  const out = [], test = (from, to, what) => { if (to - from > 1 && lines(n, at[from], at[to - 1] + 1) > 1 && !out.some(x => x.from < to && from < x.to)) { let cut = from + 1; while (cut < to - 1 && lines(n, at[from], at[cut] + 1) < 2) cut++; out.push({ from, to, what, word: `${s.slice(from, cut)}/${s.slice(cut, to)}` }); } };
  for (const name of window.WHOLE ?? []) for (let i = s.indexOf(name); i >= 0; i = s.indexOf(name, i + 1)) if (signs || !/\s/.test(name)) test(i, i + name.length, 'name');
  for (const m of s.matchAll(/[+\u2212-]?\d[\d.,\u00a0\u202f]*\d|[+\u2212-]\d/g)) test(m.index, m.index + m[0].length, 'number');
  for (const m of s.matchAll(signs ? /\d(?:日|天|月|枚|隻|艘|门|門|人|年|桶|个|個|箱|%)/g : lang === 'ko' ? /\d(?:일|월|척|문|명|년|개|통|상자|냥|%)/g : /\d[ \u00a0\u202f]?(?:%|วัน|jours?|ngày)(?!\p{L}|\p{M})/gu)) test(m.index, m.index + m[0].length, 'unit');
  const short = e.closest('button, th, td, dt, dd, h1, h2, h3, small, em, .cols, .stat');
  if (!signs || short && s.trim().length <= 12) for (const w of new Intl.Segmenter(lang, { granularity: 'word' }).segment(s)) if (w.isWordLike) test(w.index, w.index + w.segment.length, 'word');
  return out;
}
window.look = () => {
  const bad = [], texts = {}, rects = [], pairs = [], dates = DATES(), strip = s => [...NAMES(), ...dates].reduce((x, name) => x.replaceAll(name, ''), s.replaceAll('\u00a0', ' ')), say = (key, what, text) => bad.push([key, what, bare(text).trim().replace(/\s+/g, ' ')]);
  const shown = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0 || x.hidden) return false; } return true; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement; if (!n.data.trim() || !e || e.closest('script, style, noscript')) continue;
    const { keys, outside } = e.closest('.cart h1') ? { keys: ['game.name'], outside: '' } : read(n.data) /* the name of the game stands in three pieces, the & has its own colour */, left = strip(outside), key = keys[0] ?? '-';
    if (/\p{L}{2,}/u.test(left.replace(/\b(px|ms)\b/g, ''))) say(key, 'in code', n.data);
    if (outside.trim() && new Set(keys).size > 1) pairs.push(`${keys.join(' + ')} :: ${bare(n.data).trim().replace(/\s+/g, ' ')}`);
    if (/\{\w+\}|undefined|NaN/.test(n.data)) say(key, 'slot', n.data);
    for (const k of keys) if (k.includes('.') && bare(n.data).trim() === k) say(k, 'no text', n.data);
    if (!shown(e)) continue;
    const range = document.createRange(); range.selectNodeContents(n); const all = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1); if (!all.length) continue;
    const seen = []; { let view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }; for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).overflowY !== 'visible') { const r = x.getBoundingClientRect(); view = { left: Math.max(view.left, r.left), top: Math.max(view.top, r.top), right: Math.min(view.right, r.right), bottom: Math.min(view.bottom, r.bottom) }; } for (const r of all) { const q = { left: Math.max(r.left, view.left), right: Math.min(r.right, view.right), top: Math.max(r.top, view.top), bottom: Math.min(r.bottom, view.bottom), height: r.height }; if (q.right - q.left > 1 && q.bottom - q.top > 1) seen.push(q); } }
    let tiny = false; for (let x = e; x && x !== document.body; x = x.parentElement) { const r = x.getBoundingClientRect(); if ((r.width < 5 || r.height < 5) && getComputedStyle(x).overflowX !== 'visible') tiny = true; } if (tiny) continue; // only for those who listen
    if (all.length > 1 && !e.closest('.cart h1')) for (const x of torn(n, e)) if (!(x.what === 'word' && x.word.includes('-'))) say(key, `torn ${x.what}`, `${x.word} :: ${n.data}`);
    const c = getComputedStyle(e), button = e.closest('button'), box = { left: Math.min(...all.map(r => r.left)), right: Math.max(...all.map(r => r.right)), top: Math.min(...all.map(r => r.top)), bottom: Math.max(...all.map(r => r.bottom)) };
    // cut: outside of the nearest thing that hides what sticks out; things that can be scrolled do not count upright
    const chart = e.closest('.chart, .cb-plates');
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const o = getComputedStyle(x), r = x.getBoundingClientRect(), clipX = o.overflowX !== 'visible', clipY = o.overflowY === 'hidden' || o.overflowY === 'clip';
      if (chart && !chart.contains(x)) break;
      if (clipX && (box.right > r.right + 1.5 || box.left < r.left - 1.5)) { say(key, 'cut', n.data); break; }
      if (clipY && x !== document.body && (box.bottom > r.bottom + 3 || box.top < r.top - 3) && !x.querySelector('[data-scroll]') ) { say(key, 'cut', n.data); break; }
      if (['auto', 'scroll'].includes(o.overflowY)) break;
    }
    if (!chart && (box.right > innerWidth + 1 || box.left < -1)) say(key, 'outside', n.data);
    if (button && !chart) { const r = button.getBoundingClientRect(); if (box.right > r.right + 1 || box.left < r.left - 1 || box.bottom > r.bottom + 2 || box.top < r.top - 2) say(key, 'button', n.data); }
    const mid = seen[0], top = mid && document.elementFromPoint((mid.left + mid.right) / 2, (mid.top + mid.bottom) / 2);
    if (top && (top === e || e.contains(top) || top.contains(e))) rects.push({ e, key, all: seen, text: n.data });
    // room: how many letters of this size fit into the block, with the lines it may have
    let block = e; while (block.parentElement && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    const b = getComputedStyle(block), wide = block.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight), letter = parseFloat(c.fontSize) * 0.5, lines = c.whiteSpace === 'nowrap' ? 1 : Math.max(1, Math.round((box.bottom - box.top) / (all[0].height || 1)));
    const kind = button ? (button.matches('.sign, .port, .next') ? 'sign' : 'button') : e.closest('.speech, #say, .voice, .log, .page > [data-scroll], .words .speech, .talk') ? 'spoken' : /^H\d$/.test(e.tagName) || e.closest('h1, h2, h3') ? 'heading' : e.closest('dt, th, small, .cols, .stat, em') ? 'label' : 'text';
    for (const k of keys) texts[k] ??= { kind, room: wide > 0 && ['button', 'sign', 'heading', 'label'].includes(kind) ? Math.floor(wide / letter) * lines : 0 };
  }
  // a whole button that sticks out sideways of the list or the panel that holds it
  for (const e of document.querySelectorAll('button')) {
    if (!shown(e) || e.closest('.chart, .cb-plates')) continue; const b = e.getBoundingClientRect(); if (b.width < 5) continue;
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).overflowX !== 'visible') { const r = x.getBoundingClientRect(), right = r.left + x.clientLeft + x.clientWidth; if (r.width > 5 && (b.right > right + 1.5 || b.left < r.left - 1.5)) say(read(e.textContent).keys[0] ?? '-', 'sticks out', e.textContent); break; }
  }
  // text over other text
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (a.e.contains(b.e) || b.e.contains(a.e) || a.e.closest('.cb-plates')) continue;
    if (a.all.some(p => b.all.some(q => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > Math.min(p.height, q.height) * 0.45))) say(`${a.key} / ${b.key}`, 'overlap', `${a.text} // ${b.text}`); }
  for (const e of document.querySelectorAll('[aria-label], img[alt]')) { const s = e.getAttribute('aria-label') ?? e.alt, { keys, outside } = read(s ?? ''); for (const k of keys) texts[k] ??= { kind: 'read aloud', room: 0 }; if (/\p{L}{2,}/u.test(strip(outside))) say(keys[0] ?? '-', 'in code', s); }
  if (document.documentElement.scrollWidth > innerWidth + 1) say('-', 'sideways', document.querySelector('.screen')?.className ?? '');
  return { bad, texts, pairs };
};
