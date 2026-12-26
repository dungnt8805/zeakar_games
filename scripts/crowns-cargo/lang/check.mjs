// Reads the translations of one language against the English tables. node scripts/crowns-cargo/lang/check.mjs <lang | all> [--game <folder>] [--areas main,tales] [--all] (--all = also the notes that are only worth a look)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { english } from './counts.mjs';
import { APART, EXTRA, BY_SWITCH, LATIN, PEOPLE, SAME, TERMS } from './names.mjs';

export const LANGS = ['vi', 'zh', 'fr', 'th', 'ja', 'ko'];
const HERE = path.dirname(fileURLToPath(import.meta.url));
const slots = text => [...text.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join(' '), parts = text => text.split('|').length;
/** Width in halves of an em, about one Latin letter: a mark above or below takes no room, a sign of zh, ja, ko takes two. */
export const width = text => [...text.replace(/\{\w+\}/g, '0000')].reduce((n, c) => n + (/\p{M}/u.test(c) ? 0 : /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/.test(c) ? 2 : 1), 0);
const ENGLISH = /\b(the|and|of|with|your|you|we|our|is|are|was|were|for|from|that|this|not|but|have|has|will|she|he|her|his|they|it)\b/gi;
const SCRIPT = { zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, ko: /\p{Script=Hangul}/u, th: /\p{Script=Thai}/u };
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), hasWord = (text, word) => new RegExp(`(?<![\\p{L}])${escape(word)}(?![\\p{L}])`, 'u').test(text);

/** @param {Record<string, Record<string, string>>} en @param {Record<string, Record<string, string>>} own tables of the language, by area @returns {{errors: string[], notes: string[]}} */
export function check(lang, en, own, { rooms = {}, fits = {}, names = {}, areas = Object.keys(en) } = {}) {
  const errors = [], notes = [], all = Object.assign({}, ...Object.values(own)), base = Object.assign({}, ...Object.values(en));
  const terms = []; for (const [key, text] of Object.entries(base)) for (const { strict, match } of TERMS) if (match.test(key) && all[key]) terms.push({ en: text, own: all[key], strict, from: key });
  for (const name of EXTRA) if (names[name]) terms.push({ en: name, own: names[name], strict: true, from: 'names' });
  const latin = ['vi', 'fr'].includes(lang), allowed = new Set([...LATIN, ...EXTRA, ...terms.filter(t => t.strict).map(t => t.en)]);
  for (const area of areas) {
    const table = own[area]; if (!table) { errors.push(`${area}: no table`); continue; }
    for (const key of Object.keys(en[area])) if (!Object.hasOwn(table, key)) errors.push(`${area} ${key}: missing`);
    if (area === 'captains') for (const key of BY_SWITCH) if (!Object.hasOwn(table, key) && !Object.hasOwn(en[area], key)) errors.push(`${area} ${key}: missing (the first name on the buttons of the title; the switch adds the English)`);
    for (const [key, text] of Object.entries(table)) {
      const one = key.endsWith('@one') ? key.slice(0, -4) : key, from = en[area][one], say = why => errors.push(`${area} ${key}: ${why}`);
      if (from === undefined) { if (!BY_SWITCH.includes(one)) say('no such key in English'); continue; }
      if (typeof text !== 'string') { say('not a text'); continue; }
      if (area === 'marks') continue;
      if (SAME.includes(one)) { if (text !== from) say(`stays "${from}" in every language`); continue; }
      if (!text.trim() && from.trim()) { say('empty'); continue; }
      if (slots(text) !== slots(from)) say(`slots ${slots(text) || 'none'} instead of ${slots(from) || 'none'}`);
      if (parts(text) !== parts(from)) say(`${parts(text)} paragraphs instead of ${parts(from)}`);
      if (/\s{2}/.test(text) || text !== text.trim()) say('a space too many');
      if (/[<>]|&(?!\s)/.test(text)) say('a sign that a page would read as code'); // texts go into the page as they are
      // English left over
      const letters = /\p{L}{3}/u.test(from.replace(/\{\w+\}/g, '')), isName = allowed.has(from) || TERMS[0].match.test(one) || latin && PEOPLE.includes(one), bare = text.replace(/\{\w+\}/g, ' '); // {of} and {from} are no words
      if (letters && text === from && !isName) (from.length > 12 || !latin ? say : why => notes.push(`${area} ${key}: ${why}`))('the same as in English');
      else if ((bare.match(ENGLISH) ?? []).length >= (latin ? 3 : 1) && !(lang === 'fr' && !/\b(the|and|with|your|you|have|they)\b/i.test(bare))) say(`English left over: ${text.slice(0, 60)}`);
      if (!latin && letters && !SCRIPT[lang].test(text)) say('no letter of the language');
      if (!latin) { const rest = LATIN.reduce((s, x) => s.replaceAll(x, ''), text).replace(/\{\w+\}/g, '').match(/\p{Script=Latin}{3,}/gu); if (rest) notes.push(`${area} ${key}: Latin letters: ${[...new Set(rest)].join(' ')}`); }
      if (lang === 'fr' && /[^\s\u00a0\u202f][!?;:](\s|$)/u.test(text.replace(/\{\w+\}/g, 'x')) || lang === 'fr' && / [!?;:»]/.test(text)) say('a space that cannot break before ! ? ; : in French');
      if (['zh', 'ja'].includes(lang) && /[\u3040-\u9fff][,.!?:;]/u.test(text)) say('a narrow mark after a wide sign');
      if (/["']/.test(text)) say('a straight quotation mark');
      // room
      const r = rooms[one]; if (r && fits[key] !== text && ['button', 'sign', 'heading', 'label'].includes(r.kind) && r.room) { const most = Math.max(r.room, Math.ceil(width(from) * 1.1)); if (width(text) > most) (['button', 'sign'].includes(r.kind) ? say : why => notes.push(`${area} ${key}: ${why}`))(`too long for a ${r.kind}: ${width(text)}, room for ${most}`); }
      // glossary
      for (const t of terms) if (t.from !== one && !APART[one]?.includes(t.en) && hasWord(from, t.en) && !text.includes(t.own)) (t.strict ? say : why => notes.push(`${area} ${key}: ${why}`))(`"${t.en}" is "${t.own}" (${t.from})`);
    }
  }
  for (const name of EXTRA) if (!names[name] && Object.keys(names).length) errors.push(`names: ${name} is missing`);
  return { errors, notes };
}
/** The tables of a language that exist. */
export async function tablesOf(game, lang) {
  const out = {}; for (const file of readdirSync(path.join(game, 'i18n'))) { const area = file.match(new RegExp(`^(.+)\\.${lang}\\.js$`))?.[1]; if (area) out[area] = (await import(pathToFileURL(path.join(game, 'i18n', file)).href)).default; } return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = name => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; }, json = file => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);
  const game = path.resolve(arg('game') ?? path.resolve(HERE, '../../../public/playable/crowns-cargo')), en = await english(game), rooms = json(path.join(HERE, 'rooms.json')) ?? {}; let failed = 0;
  for (const lang of process.argv[2] === 'all' ? LANGS : [process.argv[2]]) {
    if (!LANGS.includes(lang)) throw new Error(`which language? ${LANGS.join(' ')}`);
    const names = json(path.join(HERE, `names.${lang}.json`)) ?? {}, { errors, notes } = check(lang, en, await tablesOf(game, lang), { rooms, fits: (json(path.join(HERE, 'fits.json')) ?? {})[lang], names, areas: arg('areas')?.split(',') });
    if (!Object.keys(names).length) errors.push(`names.${lang}.json is missing: see names.template.json`);
    for (const e of errors) console.log(`ERROR ${lang} ${e}`); if (process.argv.includes('--all')) for (const n of notes) console.log(`note  ${lang} ${n}`);
    console.log(`${lang}: ${errors.length} errors, ${notes.length} notes`); failed += errors.length;
  }
  process.exitCode = failed ? 1 : 0;
}
