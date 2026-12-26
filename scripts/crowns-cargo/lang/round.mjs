// One list per language of what is new, changed, gone or missing since the translators got the English. Repeatable: run it again after every change of the English.
//   node scripts/crowns-cargo/lang/round.mjs <name of the lists, e.g. round3> [--game <folder>]     writes docs/games/crowns-cargo/translation/<name>.<lang>.md
//   node scripts/crowns-cargo/lang/round.mjs --remember [--game <folder>]                               only remembers the texts of now
// Every run remembers the English texts and a fingerprint of every translation (since/states/). A translation that is still the same although its English has changed since such a state is older than its English: "redo". Where nobody can know, the list says "check".
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, tablesOf } from './check.mjs';
import { changes, gaps } from './changed.mjs';
import { english, tables } from './counts.mjs';

const print = text => createHash('sha256').update(text).digest('hex').slice(0, 10), flat = t => Object.assign({}, ...Object.values(t));
/** @param {object} base English of the beginning @param {object} now English @param {object} own tables of the language @param {{en: object, own: object}[]} states oldest first; own = fingerprints of this language by key */
export function round(base, now, own, states) {
  const have = flat(own), live = flat(now), first = flat(base), out = [];
  /** The newest English that is not today's, from which this very translation was already there. */
  const older = key => { for (const s of states.toReversed()) if (s.en[key] !== undefined && s.en[key] !== live[key] && have[key] !== undefined && s.own[key] === print(have[key])) return s.en[key]; };
  const seen = new Set(), add = (what, c, from) => { seen.add(`${c.area} ${c.key}`); out.push({ what, area: c.area, key: c.key, from, to: c.to, own: c.own ?? own[c.area]?.[c.key] ?? (c.old && own[c.old]?.[c.key]), old: c.old }); };
  for (const [area, table] of Object.entries(now)) for (const [key, to] of Object.entries(table)) if (own[area]?.[key] !== undefined && older(key) !== undefined) add('redo', { area, key, to }, older(key));
  for (const c of changes(base, now)) {
    if (seen.has(`${c.area} ${c.key}`) || c.what === 'removed') continue;
    if (own[c.area]?.[c.key] === undefined) add(c.old && own[c.old]?.[c.key] !== undefined ? 'move' : 'missing', c, c.from); else if (c.what !== 'moved' || c.from !== c.to) add('check', c, c.from ?? states.map(s => s.en[c.key]).findLast(x => x !== undefined && x !== c.to));
  }
  for (const c of gaps(now, own)) if (!seen.has(`${c.area} ${c.key}`)) add(c.what, c, first[c.key]);
  return out;
}
const asked = process.argv.slice(2), usage = !asked.length || asked.includes('--help') || (asked[0].startsWith('-') && asked[0] !== '--remember') || !/^(--remember|[\w-]+)$/.test(asked[0]);
if (process.argv[1] === fileURLToPath(import.meta.url) && usage) console.log(`For the coordinator: writes one list per language of what is new, changed, gone or missing. Translators want check.mjs <lang> instead.
  node scripts/crowns-cargo/lang/round.mjs <name, e.g. round3> [--game <folder>]   writes docs/games/crowns-cargo/translation/<name>.<lang>.md
  node scripts/crowns-cargo/lang/round.mjs --remember [--game <folder>]            only remembers the texts of now
Nothing was written.`);
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const HERE = path.dirname(fileURLToPath(import.meta.url)), STATES = path.join(HERE, 'since/states'), i = process.argv.indexOf('--game'), live = path.resolve(HERE, '../../../public/playable/crowns-cargo'), game = i < 0 ? live : path.resolve(process.argv[i + 1]);
  mkdirSync(STATES, { recursive: true });
  const load = () => readdirSync(STATES).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(readFileSync(path.join(STATES, f), 'utf8'))), now = await english(game), own = {}; delete now.marks; for (const lang of LANGS) own[lang] = await tablesOf(game, lang);
  const state = { en: flat(now), own: Object.fromEntries(LANGS.map(l => [l, Object.fromEntries(Object.entries(flat(own[l])).map(([k, x]) => [k, print(x)]))])) }, states = load();
  if (JSON.stringify(state) !== JSON.stringify(states.at(-1))) { const at = arg => arg ?? new Date().toISOString().replace(/[:.]/g, '-'); writeFileSync(path.join(STATES, `${at(process.env.AT)}.json`), JSON.stringify(state)); }
  if (!process.argv.includes('--remember')) {
    const name = asked[0], base = await tables(path.join(HERE, 'base-en')), cell = x => (x === undefined || x === false ? '-' : x.replaceAll('|', '\\|').replaceAll('\n', ' '));
    const SAY = { redo: 'older than the English: do it again', check: 'English new or changed, a translation is there: check it', missing: 'missing: translate', move: 'move from its old table', gone: 'gone from the English: delete' };
    for (const lang of LANGS) {
      const list = round(base, now, own[lang], states.map(s => ({ en: s.en, own: s.own[lang] ?? {} }))), kinds = Object.keys(SAY), file = path.resolve(HERE, `../../../docs/games/crowns-cargo/translation/${name}.${lang}.md`);
      const text = kinds.filter(k => list.some(c => c.what === k)).map(k => `## ${SAY[k][0].toUpperCase()}${SAY[k].slice(1)} (${list.filter(c => c.what === k).length})\n\n| Table | Key | Old English | New English | Translation now |\n|---|---|---|---|---|\n${list.filter(c => c.what === k).map(c => `| ${c.area}${c.old ? ` (was in ${c.old})` : ''} | \`${c.key}\` | ${cell(c.from)} | ${cell(c.to)} | ${cell(c.own)} |`).join('\n')}\n`).join('\n');
      writeFileSync(file, `# ${name}: ${lang}\n\nMade by \`node scripts/crowns-cargo/lang/round.mjs ${name}\`: do not edit by hand. The tables are \`public/playable/crowns-cargo/i18n/<table>.${lang}.js\`. Afterwards: \`node scripts/crowns-cargo/lang/check.mjs ${lang}\`.\n\n${text || 'Nothing to do.\n'}`);
      console.log(`${lang}: ${kinds.map(k => `${list.filter(c => c.what === k).length} ${k}`).join(', ')}`);
    }
  }
}
