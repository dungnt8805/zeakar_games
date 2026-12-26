// How many keys a translation of each table needs: core/lang.js sees by this whether one has a gap. node scripts/crowns-cargo/lang/counts.mjs <game folder after the switch> [--write]
import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Two English tables bring a second one with them; a translation keeps them apart. */
export const INSIDE = { battle: 'battle-asia', 'tale.dewit': 'tale.dewit.turn' };
const load = async (folder, file) => (await import(pathToFileURL(path.join(folder, file)).href)).default;
/** @returns {Promise<Record<string, Record<string, string>>>} the English tables by area, each with its own keys only */
export const english = game => tables(path.join(game, 'i18n'));
/** The same from any folder that holds the English tables. */
export async function tables(folder) {
  const all = {};
  for (const file of readdirSync(folder).filter(f => f === 'en.js' || f.endsWith('.en.js')).sort()) all[file === 'en.js' ? 'main' : file.replace(/\.en\.js$/, '')] = { ...await load(folder, file) };
  for (const [area, inner] of Object.entries(INSIDE)) for (const key of Object.keys(all[inner])) delete all[area][key];
  return all;
}
export const countsText = tables => `// Made by scripts/crowns-cargo/lang/counts.mjs: the number of keys of every table.\nexport const COUNTS = ${JSON.stringify(Object.fromEntries(Object.entries(tables).map(([area, t]) => [area, Object.keys(t).length])), null, 2)};\n`;
if (process.argv[1]?.endsWith('counts.mjs')) {
  const game = path.resolve(process.argv[2]), text = countsText(await english(game));
  if (process.argv.includes('--write')) writeFileSync(path.join(game, 'i18n/counts.js'), text);
  console.log(text);
}
