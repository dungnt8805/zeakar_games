// Rebuilds every picture in ../art from this folder:  node bake-all.mjs <empty work folder>
// Renders PNG files in parallel, then encodes them to WebP with the browser that the project's test helper starts.
import { spawnSync, spawn } from 'node:child_process'; import { readdirSync, copyFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), work = process.argv[2]; if (!work) throw new Error('give a work folder');
const jobs = [['harbour.mjs', 'wide', 1920, 1080, 2, `${work}/port-wide.png`], ['harbour.mjs', 'tall', 1080, 960, 2, `${work}/port-tall.png`], ['battle.mjs', work], ['chart.mjs', 1.7, `${work}/chart.png`], ['ornaments.mjs', work, 176], ['carving.mjs', work], ['extras.mjs', work], ['portrait.mjs', 880, 1100, 2, `${work}/ines.png`], ['portrait.mjs', 240, 240, 3, `${work}/ines-medal.png`, 'hero', '.02,1.20,2.65']];
await Promise.all(jobs.map(j => new Promise((ok, no) => spawn(process.execPath, j.map((a, i) => i ? String(a) : path.join(here, a)), { stdio: 'inherit' }).once('exit', c => c ? no(new Error(j.join(' '))) : ok()))));
const art = path.join(here, '../art'), all = readdirSync(work).filter(f => f.endsWith('.png')).map(f => path.join(work, f)), big = all.filter(f => /port-|sea|chart\.png|paper/.test(f)), rest = all.filter(f => !big.includes(f));
for (const [q, list] of [[.86, big], [.90, rest]]) spawnSync(process.execPath, [path.join(here, 'towebp.mjs'), q, art, ...list], { stdio: 'inherit' });
copyFileSync(path.join(work, 'fleet.js'), path.join(art, 'fleet.js'));
