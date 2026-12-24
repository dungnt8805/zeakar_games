// Owned by QA. Shared paths and small readers for the Haggle Harbor checks.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const PUBLIC = path.join(ROOT, 'public');
/** HH_GAME = another copy of the game folder, to show that a check fails on an older build. Gates refuse it. */
export const GAME = process.env.HH_GAME ? path.resolve(process.env.HH_GAME) : path.join(ROOT, 'public/playable/haggle-harbor');
export const DOCS = path.join(ROOT, 'docs/games/haggle-harbor');

export const read = file => readFileSync(file, 'utf8');
export const doc = file => read(path.join(DOCS, file));
export const load = file => import(pathToFileURL(path.join(GAME, file)).href);

/** Every file below a folder, relative, with forward slashes. */
export const walk = dir => readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
	.map(e => path.relative(dir, path.join(e.parentPath, e.name)).replaceAll('\\', '/')).sort();

export const gameFiles = () => walk(GAME);
/** Source without comments, for searches that must not trip over prose. Strings stay. */
export const code = file => read(path.join(GAME, file)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
/** Bytes of these game files as the site sends them: gzip level 6, each file on its own. */
export const packed = files => files.reduce((n, f) => n + gzipSync(readFileSync(path.join(GAME, f)), { level: 6 }).length, 0);
export const SHARE_KB = [0, 60, 17, 17, 40, 25, 18, 18, 21, 42, 39];
