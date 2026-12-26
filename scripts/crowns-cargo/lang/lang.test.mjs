// The checker, the made-up translations and the texts of core/i18n.js. node --test scripts/crowns-cargo/lang/lang.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { check, width } from './check.mjs';
import { english } from './counts.mjs';
import { pseudo, pseudoTable } from './pseudo.mjs';

const GAME = fileURLToPath(new URL('../../../public/playable/crowns-cargo/', import.meta.url)), en = await english(GAME);
const one = (lang, from, to, more = {}) => check(lang, { main: from }, { main: to }, more).errors;

test('made-up translations keep slots and paragraphs and are 40% longer', () => {
  for (const lang of ['fr', 'th', 'zh', 'ja', 'ko']) for (const table of Object.values(en)) for (const [key, text] of Object.entries(table)) {
    const made = pseudo(text, lang), slots = x => (x.match(/\{\w+\}/g) ?? []).sort().join(); assert.equal(slots(made), slots(text), key); assert.equal(made.split('|').length, text.split('|').length, key);
    if (lang === 'fr' && text.length > 30 && /[a-z]{4}/.test(text)) { const bare = x => x.replace(/\{\w+\}/g, '').length, more = bare(made) / bare(text); assert.ok(more > 1.2 && more < 1.6, `${key}: ${more}`); }
  }
  assert.deepEqual(pseudoTable({ 'mark.gap': ' ' }, 'fr'), { 'mark.gap': ' ' });
});
test('the checker finds what is wrong', () => {
  const has = (list, what) => assert.ok(list.some(x => x.includes(what)), `${what} not in: ${list.join(' | ')}`);
  has(one('fr', { a: 'Hello' }, {}), 'missing'); has(one('fr', { a: 'Hello' }, { a: ' ' }), 'empty'); has(one('fr', { a: 'Hello' }, { a: 'Bonjour', b: 'x' }), 'no such key');
  has(one('fr', { a: 'For {n} coins' }, { a: 'Pour {m} pièces' }), 'slots'); has(one('fr', { a: 'One.|Two.' }, { a: 'Un. Deux.' }), 'paragraphs');
  has(one('vi', { a: 'The wind is with us today' }, { a: 'The wind is with us today' }), 'same as in English'); has(one('ja', { a: 'The wind is good' }, { a: '風 is good' }), 'English left over'); has(one('ko', { a: 'Wind here' }, { a: 'Vent ici' }), 'no letter of the language');
  has(one('fr', { a: 'Who?' }, { a: 'Qui ?' }), 'cannot break'); has(one('zh', { a: 'Wind.' }, { a: '有风.' }), 'narrow mark'); has(one('fr', { a: 'It’s so' }, { a: "C'est ça" }), 'straight');
  has(one('fr', { a: 'Sail' }, { a: 'Mettre à la voile maintenant' }, { rooms: { a: { kind: 'button', room: 12 } } }), 'too long');
  has(one('fr', { 'port.london': 'London', a: 'Sail to London' }, { 'port.london': 'Londres', a: 'Cap sur London' }), '"London" is "Londres"'); has(one('fr', { a: 'Ask Kalfas now' }, { a: 'Demandez à Calfas' }, { names: { Kalfas: 'Kalfas' } }), '"Kalfas"');
  assert.deepEqual(one('fr', { 'port.london': 'London', a: 'Sail to London! {n} coins.' }, { 'port.london': 'Londres', a: 'Cap sur Londres\u00a0! {n} pièces.', 'a@one': 'Cap sur Londres\u00a0! {n} pièce.' }), []);
  assert.deepEqual(one('th', { a: 'Fair wind' }, { a: 'ลมดี' }), []); assert.deepEqual(one('ja', { a: 'Fair wind.' }, { a: '順風だ。' }), []);
});
test('width: marks take no room, wide signs two', () => { assert.equal(width('ลมดี'), 3); assert.equal(width('風だ'), 4); assert.equal(width('été {n}'), 8); assert.equal(width('e\u0301'), 1); });
test('numbers, dates and the form for one in every language', async () => {
  const { readFileSync } = await import('node:fs'), world = new URL('../../../public/playable/crowns-cargo/data/world.js', import.meta.url).href;
  const source = readFileSync(new URL('./game/core/i18n.js', import.meta.url), 'utf8').replace("'../data/world.js'", `'${world}'`), { createText } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const { START } = await import(world), at = (locale, table = {}) => createText(table, locale), day = 230;
  const { LANGS } = await import(`data:text/javascript;base64,${Buffer.from(readFileSync(new URL('./game/core/lang.js', import.meta.url), 'utf8').replace(/import \{ COUNTS \}[^\n]*/, 'const COUNTS = {};').replace(/export function dress[\s\S]*$/, '')).toString('base64')}`);
  for (const [id, { locale }] of Object.entries(LANGS)) { const x = at(locale), year = String(START.year + (new Date(Date.UTC(START.year, START.month, START.date + day)).getUTCFullYear() - START.year)); assert.ok(x.full(day).includes(year), `${id}: ${x.full(day)}`); assert.doesNotMatch(x.full(day), /ค\.ศ|พ\.ศ|慶安|21\d\d/, id); assert.match(x.num(48250), /^48\D?250$/, id); }
  const eng = at('en-GB'); assert.equal(eng.full(day), `${eng.date(day)} ${eng.year(day)}`, 'English as before');
  const fr = at('fr-FR', { owed: '{n} pièces', 'owed@one': '{n} pièce', 'd.one': '{n} jour', 'd.other': '{n} jours' }); assert.equal(fr.t('owed', { n: 1 }), '1 pièce'); assert.equal(fr.t('owed', { n: '7' }), '7 pièces'); assert.equal(fr.t('owed', { n: fr.num(1500) }), `${fr.num(1500)} pièces`); assert.equal(fr.count('d', 0), '0\u00a0jour'); assert.match(fr.count('d', 1e6), /jours$/);
  assert.equal(at('vi-VN', { 'd.other': '{n} ngày' }).count('d', 1), '1\u00a0ngày');
  // what must not lie on two lines: numbers with their unit, dates, and the names where words have no spaces; English stays free of all signs
  const zh = at('zh-Hans-CN', { 'port.goa': '果阿', a: '去果阿，{n}天' }), th = at('th-TH', { 'port.goa': 'กัว', a: 'ไปกัว' }), bare = s => s.replaceAll('\u2060', '');
  assert.equal(zh.t('a', { n: 5 }), '去果\u2060阿，5\u2060天'); assert.equal(bare(zh.date(day)), '12月30日'); assert.match(zh.date(day), /^1\u20602\u2060/); assert.equal(th.t('a'), 'ไป\u200bกั\u2060ว'); assert.equal(at('th-TH', { 'port.goa': 'กัว', b: 'กำไรที่{p}' }).t('b', { p: th.t('port.goa') }), 'กำไร\u200bที่\u200bกั\u2060ว'); assert.match(at('vi-VN').date(day), /^\d+\u00a0tháng\u00a0\d+$/);
  assert.equal(at('th-TH', { 'low.tea': 'ชา', c: 'มีลูกชาย' }).t('c'), 'มี\u200bลูกชาย');
  const en = at('en-GB', { 'port.goa': 'Goa', a: 'To Goa in {n} days' }); assert.equal(en.t('a', { n: 5 }), 'To Goa in 5 days'); assert.doesNotMatch(en.date(day) + en.short(day), /[\u00a0\u2060]/);
});

test('the list "changed since" names every new, changed, moved and removed key', async () => {
  const { changes } = await import('./changed.mjs');
  assert.deepEqual(changes({ a: { x: '1', y: '2', z: '3', w: '4' }, b: {} }, { a: { x: '1', y: '5', n: '6' }, b: { w: '4' } }).map(c => `${c.what} ${c.area} ${c.key}`).sort(), ['changed a y', 'moved b w', 'new a n', 'removed a z']);
});

test('the checker: slots are no English, the ship Penny is no sailor, the name of the game stays', async () => {
  const { check } = await import('./check.mjs'), en = { main: { 'game.name': 'Crowns & Cargo', 'foe.penny': 'Crooked Penny', 'a.count': 'Taken: {n}/{of}', 'a.left': 'The hold of the ship' }, folk: { martis: 'Catalina Martis' } };
  const say = (lang, table, folk) => check(lang, en, { main: table, folk }, { names: { Penny: '彭妮' } }).errors.filter(e => !e.startsWith('names'));
  assert.deepEqual(say('zh', { 'game.name': 'Crowns & Cargo', 'foe.penny': '歪便士', 'a.count': '已接：{n}/{of}', 'a.left': '船舱' }, { martis: '马丁斯' }), []);
  assert.deepEqual(say('zh', { 'game.name': '王冠与货舱', 'foe.penny': '歪便士', 'a.count': '已接：{n}/{of}', 'a.left': '船舱 of the' }, { martis: 'Catalina Martis' }).map(e => e.split(':')[0]).filter((e, i, all) => all.indexOf(e) === i), ['main game.name', 'main a.left', 'folk martis']);
  assert.deepEqual(say('vi', { 'game.name': 'Crowns & Cargo', 'foe.penny': 'Đồng Xu Cong', 'a.count': 'Đã nhận: {n}/{of}', 'a.left': 'Khoang tàu' }, { martis: 'Catalina Martis' }), []);
});

test('missing keys and leftovers of a translation are found', async () => {
  const { gaps } = await import('./changed.mjs');
  assert.deepEqual(gaps({ a: { x: '1', y: '2' } }, { a: { x: 'eins', 'x@one': 'ein', old: 'alt', 'ines.first': 'Inês' } }).map(c => `${c.what} ${c.key}`), ['missing y', 'gone old']);
});

test('round: a translation that has not moved since its English changed must be done again', async () => {
  const { round } = await import('./round.mjs'), { createHash } = await import('node:crypto'), p = t => createHash('sha256').update(t).digest('hex').slice(0, 10);
  const states = [{ en: { a: 'A1', b: 'B1', c: 'C1' }, own: { a: p('a'), b: p('old b') } }];
  assert.deepEqual(round({ t: { a: 'A1', b: 'B1', g: 'G' } }, { t: { a: 'A2', b: 'B2', c: 'C1', d: 'D' } }, { t: { a: 'a', b: 'new b', c: 'c', g: 'g' } }, states).map(c => `${c.what} ${c.key}`).sort(), ['check b', 'check c', 'gone g', 'missing d', 'redo a']);
});
