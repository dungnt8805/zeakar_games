// What changed in the English texts since the translators got them, key by key.
//   node scripts/crowns-cargo/lang/changed.mjs base-en --lang <lang | all> --sheet                         writes docs/games/crowns-cargo/translation/changed.<lang>.md: old English, new English, translation as it stands
//   node scripts/crowns-cargo/lang/changed.mjs <mark> [--lang fr] [--areas main,tales] [--game <folder>]   the same as a list; <mark> = base-en (the fixed copy of the translators) or a name of --mark
//   node scripts/crowns-cargo/lang/changed.mjs --mark <name> [--game <folder>]                             remembers the English texts of now in since/<name>.json
//   node scripts/crowns-cargo/lang/changed.mjs                                                             lists the marks
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { english, tables } from './counts.mjs';
import { BY_SWITCH } from './names.mjs';
import { LANGS, tablesOf } from './check.mjs';

/** @returns {{what: 'new' | 'changed' | 'moved' | 'removed', area: string, key: string, from?: string, to?: string, old?: string}[]} */
export function changes(before, now) {
  const out = [], home = Object.fromEntries(Object.entries(now).flatMap(([area, t]) => Object.keys(t).map(key => [key, area]))), had = new Set(Object.values(before).flatMap(t => Object.keys(t)));
  for (const [area, table] of Object.entries(before)) for (const [key, from] of Object.entries(table)) {
    const to = now[area]?.[key]; if (to === from) continue;
    if (to !== undefined) out.push({ what: 'changed', area, key, from, to });
    else if (home[key]) out.push({ what: 'moved', area: home[key], key, old: area, from, to: now[home[key]][key] });
    else out.push({ what: 'removed', area, key, from });
  }
  for (const [area, table] of Object.entries(now)) for (const [key, to] of Object.entries(table)) if (!had.has(key)) out.push({ what: 'new', area, key, to });
  return out;
}
/** What a translation still lacks, or still has though English has it no more: whatever the mark says. @returns {{what: 'missing' | 'gone', area: string, key: string, to?: string, own?: string}[]} */
export function gaps(now, own) {
  const out = [];
  for (const [area, table] of Object.entries(now)) for (const [key, to] of Object.entries(table)) if (own[area]?.[key] === undefined) out.push({ what: 'missing', area, key, to });
  for (const [area, table] of Object.entries(own)) for (const [key, text] of Object.entries(table)) { const one = key.replace(/@one$/, ''); if (now[area]?.[one] === undefined && !BY_SWITCH.includes(one) && area !== 'marks') out.push({ what: 'gone', area, key, own: text }); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const HERE = path.dirname(fileURLToPath(import.meta.url)), SINCE = path.join(HERE, 'since'), arg = name => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; };
  const game = path.resolve(arg('game') ?? path.join(HERE, '../../../public/playable/crowns-cargo')), make = arg('mark'), mark = process.argv[2], file = name => path.join(SINCE, `${name}.json`);
  if (make) {
    if (existsSync(file(make))) throw new Error(`the mark ${make} exists: choose another name`);
    mkdirSync(SINCE, { recursive: true }); writeFileSync(file(make), `${JSON.stringify(await english(game), null, 1)}\n`); console.log(`remembered as ${make}`);
  } else if (!mark || mark.startsWith('--')) console.log(existsSync(SINCE) ? readdirSync(SINCE).map(f => f.replace('.json', '')).join('\n') : 'no marks');
  else {
    const now = await english(game), lang = arg('lang'), own = lang && lang !== 'all' ? await tablesOf(game, lang) : {}, areas = arg('areas')?.split(','), before = mark === 'base-en' ? await tables(path.join(HERE, 'base-en')) : JSON.parse(readFileSync(file(mark), 'utf8'));
    if (!before.marks) delete now.marks; // done for all languages
    let list = changes(before, now).filter(c => !areas || areas.includes(c.area));
    if (!existsSync(path.join(game, 'core/lang.js'))) list = list.filter(c => !(c.what === 'removed' && (c.area === 'marks' || c.area === 'captains' && c.key.endsWith('.first')))); // these come with the switch
    if (process.argv.includes('--sheet')) {
      if (!lang) throw new Error('--sheet needs --lang <lang | all>');
      const cell = text => (text === undefined ? '-' : text.replaceAll('|', '\\|').replaceAll('\n', ' ')), DO = { new: 'translate and add', changed: 'look at it again', moved: 'move to this table', removed: 'delete', missing: 'translate and add', gone: 'delete' };
      for (const one of lang === 'all' ? LANGS : [lang]) {
        const has = await tablesOf(game, one), known = new Set(list.map(c => `${c.area} ${c.key}`)), all = [...list.filter(c => c.what !== 'removed' || has[c.area]?.[c.key] !== undefined), ...gaps(now, has).filter(c => !known.has(`${c.area} ${c.key}`) && (!areas || areas.includes(c.area)))], out = path.resolve(HERE, `../../../docs/games/crowns-cargo/translation/changed.${one}.md`), rows = all.map(c => `| ${c.area}${c.old ? ` (was ${c.old})` : ''} | \`${c.key}\` | ${c.what}: ${c.what === 'new' && has[c.area]?.[c.key] !== undefined ? 'is there, check it' : DO[c.what]} | ${cell(c.from)} | ${cell(c.to)} | ${cell(c.own ?? has[c.old ?? c.area]?.[c.key] ?? has[c.area]?.[c.key])} |`);
        writeFileSync(out, `# What changed in English since ${mark}: ${one}\n\nMade by \`node scripts/crowns-cargo/lang/changed.mjs ${mark} --lang ${one} --sheet\`. ${all.length} keys. Afterwards: \`node scripts/crowns-cargo/lang/check.mjs ${one}\`.\n\n| Table | Key | To do | Old English | New English | Translation now |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`); console.log(`${out}: ${['new', 'changed', 'moved', 'removed', 'missing', 'gone'].map(w => `${all.filter(c => c.what === w).length} ${w}`).join(', ')}`);
      }
    } else for (const c of list) { console.log(`${c.what.toUpperCase()} ${c.area} ${c.key}${c.old ? ` (was in ${c.old})` : ''}`); if (c.from !== undefined) console.log(`  was: ${c.from}`); if (c.to !== undefined && c.to !== c.from) console.log(`  now: ${c.to}`); const has = own[c.old ?? c.area]?.[c.key]; if (has !== undefined) console.log(`  ${lang}:  ${has}`); }
    console.log(`${list.length} keys since ${mark}: ${['new', 'changed', 'moved', 'removed'].map(w => `${list.filter(c => c.what === w).length} ${w}`).join(', ')}`);
  }
}
