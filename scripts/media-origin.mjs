// Point the built site's wiki image and font URLs at the R2 media domain (see src/lib/media-origin.mjs).
// MEDIA_ORIGIN overrides the domain; MEDIA_ORIGIN= (empty) keeps site paths, e.g. for `astro preview` with local files.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { WIKI_MEDIA_ORIGIN, withMediaOrigin } from '../src/lib/media-origin.mjs';

const origin = process.env.MEDIA_ORIGIN ?? WIKI_MEDIA_ORIGIN;
const dist = resolve(import.meta.dirname, '../dist');
let changed = 0;
if (origin) {
	for (const entry of await readdir(dist, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile() || !/\.(html|css|js|json)$/.test(entry.name)) continue;
		const file = join(entry.parentPath, entry.name);
		if (file.startsWith(join(dist, 'media')) || file.startsWith(join(dist, 'fonts'))) continue;
		const text = await readFile(file, 'utf8');
		const next = withMediaOrigin(text, origin);
		if (next !== text) {
			await writeFile(file, next);
			changed++;
		}
	}
}
console.log(origin ? `Wiki media URLs point at ${origin} in ${changed} files.` : 'MEDIA_ORIGIN is empty: wiki media URLs keep site paths.');
