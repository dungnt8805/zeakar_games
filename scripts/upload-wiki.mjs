// Upload a mirrored wiki's pages (src/data/<wiki>/pages.<lang>.json.gz) to the lamian-wiki D1 database.
//
//   node scripts/upload-wiki.mjs petit-planet            # remote database (production)
//   node scripts/upload-wiki.mjs petit-planet --local    # wrangler dev's local database
//
// Only new and changed pages are written, and pages gone from the mirror are deleted; what was uploaded is recorded in
// .cache/<wiki>/d1-<target>.json (delete it to upload everything again). The Free plan allows 100,000 rows written a day.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { gunzipSync, gzipSync, constants } from 'node:zlib';

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '..');
const DATABASE = 'lamian-wiki';
const PART_BYTES = 45_000; // hex doubles it; D1 statements must stay under 100 KB
const FILE_BYTES = 4_000_000;
const wiki = process.argv[2];
const target = process.argv.includes('--local') ? 'local' : 'remote';
if (!/^[a-z0-9-]+$/.test(wiki ?? '')) throw new Error('usage: node scripts/upload-wiki.mjs <wiki> [--local]');

const dataDir = join(root, 'src/data', wiki);
const cacheDir = join(root, '.cache', wiki);
const manifestPath = join(cacheDir, `d1-${target}.json`);
const sql = text => `'${String(text ?? '').replaceAll("'", "''")}'`;

const manifest = JSON.parse(await readFile(manifestPath, 'utf8').catch(() => '{}'));
const seen = new Set();
const statements = [];
const changed = {};
for (const file of (await readdir(dataDir)).filter(name => /^pages\.[a-z-]+\.json\.gz$/.test(name)).sort()) {
	const lang = file.slice('pages.'.length, -'.json.gz'.length);
	const pages = JSON.parse(gunzipSync(await readFile(join(dataDir, file))).toString());
	for (const [path, page] of Object.entries(pages)) {
		const id = `${lang}/${path}`;
		seen.add(id);
		const hash = createHash('sha256').update(JSON.stringify([page.title, page.description, page.image, page.html])).digest('hex');
		if (manifest[id] === hash) continue;
		const body = gzipSync(page.html, { level: constants.Z_BEST_COMPRESSION });
		const where = `wiki = ${sql(wiki)} AND lang = ${sql(lang)} AND path = ${sql(path)}`;
		const rows = [`DELETE FROM pages WHERE ${where};`];
		for (let part = 0, at = 0; at < body.length; part++, at += PART_BYTES) {
			const meta = part === 0 ? [sql(page.title), sql(page.description), page.image ? sql(page.image) : 'NULL'] : ['NULL', 'NULL', 'NULL'];
			rows.push(`INSERT INTO pages (wiki, lang, path, part, title, description, image, body) VALUES (${sql(wiki)}, ${sql(lang)}, ${sql(path)}, ${part}, ${meta.join(', ')}, X'${body.subarray(at, at + PART_BYTES).toString('hex')}');`);
		}
		statements.push({ id, hash, text: rows.join('\n') });
	}
}
for (const id of Object.keys(manifest)) {
	if (seen.has(id)) continue;
	const [lang, ...rest] = id.split('/');
	statements.push({ id, hash: null, text: `DELETE FROM pages WHERE wiki = ${sql(wiki)} AND lang = ${sql(lang)} AND path = ${sql(rest.join('/'))};` });
}
console.log(`${statements.length} pages to write to ${target} ${DATABASE} (${wiki})`);

await mkdir(cacheDir, { recursive: true });
const batches = [];
let batch = [];
let size = 0;
for (const statement of statements) {
	if (size + statement.text.length > FILE_BYTES && batch.length) {
		batches.push(batch);
		batch = [];
		size = 0;
	}
	batch.push(statement);
	size += statement.text.length;
}
if (batch.length) batches.push(batch);

for (const [i, group] of batches.entries()) {
	const file = join(cacheDir, `d1-upload-${i}.sql`);
	await writeFile(file, group.map(s => s.text).join('\n'));
	await run('npx', ['wrangler', 'd1', 'execute', DATABASE, `--${target}`, '--file', file, '--yes'], { cwd: root, maxBuffer: 64 * 1024 * 1024 });
	await rm(file);
	for (const s of group) {
		if (s.hash) manifest[s.id] = s.hash;
		else delete manifest[s.id];
	}
	await writeFile(manifestPath, JSON.stringify(manifest));
	console.log(`  batch ${i + 1}/${batches.length} done`);
}
console.log('Done.');
