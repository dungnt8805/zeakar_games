// Loads wiki/data/<wiki> into Cloudflare D1 (db/schema-d1.sql). Only rows that changed are written: the seed reads
// each table's keys and hashes from D1 first, so a run after a small edit costs a handful of writes. D1 Free allows
// 100,000 written rows a day; --max-writes stops early, and the next run carries on where this one stopped.
//
//   node scripts/seed-d1.ts --local                 # wrangler dev's local database
//   node scripts/seed-d1.ts --remote [gta6 ...]     # production
//   node scripts/seed-d1.ts --remote --max-writes 50000 --dry-run
//
// After a remote seed that wrote anything, cached pages are purged through the app's /api/revalidate, using
// REVALIDATE_TOKEN and WIKI_ORIGIN from the environment or .env.local.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

/** A text entry of texts/<lang>/<type>.json or _types.json (docs/DATA.md). */
type TextJson = { name: string; title?: string; description?: string | null; summary?: string | null; h1?: string | null; fields?: Record<string, string>; body?: unknown[]; intro?: unknown[] };

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '..');
const DB = process.env.WIKI_D1 ?? 'lamian-wiki-data';
const args = process.argv.slice(2);
const target = args.includes('--remote') ? '--remote' : args.includes('--local') ? '--local' : null;
if (!target) throw new Error('usage: node scripts/seed-d1.ts --local|--remote [wiki ...] [--max-writes N] [--dry-run]');
const dryRun = args.includes('--dry-run');
const maxWrites = args.includes('--max-writes') ? Number(args[args.indexOf('--max-writes') + 1]) : 95_000;
const flagValues = new Set(args.includes('--max-writes') ? [args[args.indexOf('--max-writes') + 1]] : []);
const dataDir = join(root, 'data');
const wikis = args.filter(a => !a.startsWith('--') && !flagValues.has(a));
const selected = wikis.length ? wikis : readdirSync(dataDir).filter(d => existsSync(join(dataDir, d, 'wiki.json')));
const workDir = join(root, '.cache', 'seed-d1');
// D1 rejects statements over 100 KB; long values are written in pieces (insert, then `col = col || piece`).
const PIECE_BYTES = 60_000;
const FILE_BYTES = 3_000_000;

type Value = string | number | null;
type Row = Record<string, Value>;
type Table = { name: string; key: string[]; hashed: boolean };
const TABLES: Table[] = [
	{ name: 'wikis', key: ['id'], hashed: true },
	{ name: 'entity_types', key: ['wiki', 'type'], hashed: true },
	{ name: 'entities', key: ['wiki', 'type', 'slug'], hashed: true },
	{ name: 'entity_texts', key: ['wiki', 'type', 'slug', 'lang'], hashed: true },
	{ name: 'type_texts', key: ['wiki', 'type', 'lang'], hashed: true },
	{ name: 'term_sets', key: ['wiki', 'lang'], hashed: true },
	{ name: 'entity_refs', key: ['wiki', 'target_type', 'target_slug', 'field', 'source_type', 'source_slug', 'pos'], hashed: false },
];

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const fileOf = (type: string) => type.replaceAll('/', '~') + '.json';
const json = (v: unknown) => JSON.stringify(v ?? null);
type Field = { key: string; kind: string; of?: Field[] };

/** Every row the data wants, per table. */
function desiredRows(wiki: string): Record<string, Row[]> {
	const dir = join(dataDir, wiki);
	const meta = read(join(dir, 'wiki.json'));
	const types: Record<string, { path: string; fields: Field[] }> = { page: { path: '', fields: [] }, ...meta.types };
	const rows: Record<string, Row[]> = Object.fromEntries(TABLES.map(t => [t.name, []]));
	rows.wikis.push({ id: wiki, name: meta.name, langs: json(meta.langs), home: json(meta.home ?? {}) });
	const known = new Set<string>();
	const entities: [string, { slug: string; image?: string | null; sort?: number; attrs?: Record<string, unknown> }][] = [];
	for (const [type, schema] of Object.entries(types)) {
		const path = join(dir, 'entities', fileOf(type));
		const list = existsSync(path) ? read(path) : [];
		// The entity count rides along in the schema, so pages never count rows (the sidebar shows it on every page).
		rows.entity_types.push({ wiki, type, path: schema.path, schema: json({ ...schema, count: list.length }) });
		for (const e of list) {
			rows.entities.push({ wiki, type, slug: e.slug, image: e.image ?? null, sort: e.sort ?? 0, attrs: json(e.attrs ?? {}) });
			known.add(`${type}/${e.slug}`);
			entities.push([type, e]);
		}
	}
	for (const [type, e] of entities) {
		const collect = (field: Field, value: unknown, key: string, at: { n: number }) => {
			if (field.kind === 'ref' || field.kind === 'refs') {
				for (const ref of [value].flat()) {
					if (typeof ref !== 'string' || !known.has(ref)) continue;
					const i = ref.lastIndexOf('/');
					rows.entity_refs.push({ wiki, target_type: ref.slice(0, i), target_slug: ref.slice(i + 1), field: key, source_type: type, source_slug: e.slug, pos: at.n++ });
				}
			} else if (field.kind === 'list' && Array.isArray(value)) {
				for (const row of value) for (const sub of field.of ?? []) if (row?.[sub.key] !== undefined) collect(sub, row[sub.key], `${key}.${sub.key}`, at);
			}
		};
		for (const field of types[type].fields) if (e.attrs?.[field.key] !== undefined) collect(field, e.attrs[field.key], field.key, { n: 0 });
	}
	for (const lang of meta.langs as string[]) {
		const tdir = join(dir, 'texts', lang);
		for (const type of Object.keys(types)) {
			const path = join(tdir, fileOf(type));
			if (!existsSync(path)) continue;
			for (const [slug, t] of Object.entries(read(path) as Record<string, TextJson>)) {
				if (!known.has(`${type}/${slug}`)) continue;
				rows.entity_texts.push({
					wiki, type, slug, lang, name: t.name, title: t.title ?? t.name, description: t.description ?? null,
					summary: t.summary ?? null, fields: json(t.fields ?? {}), body: json(t.body ?? []),
				});
			}
		}
		if (existsSync(join(tdir, '_types.json'))) {
			for (const [type, t] of Object.entries(read(join(tdir, '_types.json')) as Record<string, TextJson>)) {
				if (!types[type]) continue;
				rows.type_texts.push({ wiki, type, lang, name: t.name, title: t.title ?? t.name, description: t.description ?? null, h1: t.h1 ?? null, intro: json(t.intro ?? []) });
			}
		}
		const termsPath = join(dir, 'terms', `${lang}.json`);
		if (existsSync(termsPath)) rows.term_sets.push({ wiki, lang, terms: readFileSync(termsPath, 'utf8').trim() === '' ? '{}' : json(read(termsPath)) });
	}
	for (const t of TABLES) {
		if (!t.hashed) continue;
		for (const row of rows[t.name]) row.hash = createHash('sha1').update(json(row)).digest('base64url').slice(0, 16);
	}
	return rows;
}

async function d1(command: string) {
	const { stdout } = await run('npx', ['wrangler', 'd1', 'execute', DB, target!, '--json', '--command', command], { cwd: root, maxBuffer: 1 << 30 });
	return (JSON.parse(stdout)[0]?.results ?? []) as Row[];
}

const sqlValue = (v: Value) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`);
const keyOf = (t: Table, row: Row) => t.key.map(k => String(row[k])).join('\u0000');

/** Splits a string into pieces of at most PIECE_BYTES UTF-8 bytes, on character boundaries. */
function pieces(text: string): string[] {
	const out: string[] = [];
	let piece = '';
	let bytes = 0;
	for (const ch of text) {
		const size = Buffer.byteLength(ch);
		if (bytes + size > PIECE_BYTES) { out.push(piece); piece = ''; bytes = 0; }
		piece += ch;
		bytes += size;
	}
	out.push(piece);
	return out;
}

function upsert(t: Table, row: Row): string[] {
	const cols = Object.keys(row);
	const long = cols.filter(c => typeof row[c] === 'string' && Buffer.byteLength(row[c] as string) > PIECE_BYTES);
	const first = { ...row };
	for (const c of long) first[c] = '';
	const update = cols.filter(c => !t.key.includes(c)).map(c => `${c} = excluded.${c}`).join(', ');
	const statements = [`INSERT INTO ${t.name} (${cols.join(', ')}) VALUES (${cols.map(c => sqlValue(first[c])).join(', ')}) ON CONFLICT (${t.key.join(', ')}) DO ${update ? `UPDATE SET ${update}` : 'NOTHING'};`];
	const where = t.key.map(k => `${k} = ${sqlValue(row[k])}`).join(' AND ');
	for (const c of long) for (const piece of pieces(row[c] as string)) statements.push(`UPDATE ${t.name} SET ${c} = ${c} || ${sqlValue(piece)} WHERE ${where};`);
	return statements;
}

const remove = (t: Table, row: Row) => `DELETE FROM ${t.name} WHERE ${t.key.map(k => `${k} = ${sqlValue(row[k])}`).join(' AND ')};`;

// ---------------------------------------------------------------------------------------------------------------

await run('npx', ['wrangler', 'd1', 'execute', DB, target, '--file', join(root, 'db', 'schema-d1.sql')], { cwd: root });
const statements: string[] = [];
let writes = 0;
let pending = 0;
for (const wiki of selected) {
	const want = desiredRows(wiki);
	for (const t of TABLES) {
		const have = await d1(`SELECT ${[...t.key, ...(t.hashed ? ['hash'] : [])].join(', ')} FROM ${t.name} WHERE ${t.name === 'wikis' ? 'id' : 'wiki'} = ${sqlValue(wiki)}`);
		const haveHash = new Map(have.map(r => [keyOf(t, r), r.hash ?? '']));
		const wantKeys = new Set<string>();
		let changed = 0;
		for (const row of want[t.name]) {
			const key = keyOf(t, row);
			wantKeys.add(key);
			if (haveHash.has(key) && (!t.hashed || haveHash.get(key) === row.hash)) continue;
			changed++;
			if (writes >= maxWrites) { pending++; continue; }
			const sql = upsert(t, row);
			statements.push(...sql);
			writes += sql.length;
		}
		let removed = 0;
		for (const r of have) {
			if (wantKeys.has(keyOf(t, r))) continue;
			removed++;
			if (writes >= maxWrites) { pending++; continue; }
			statements.push(remove(t, r));
			writes++;
		}
		console.log(`${wiki} ${t.name}: ${want[t.name].length} rows, ${changed} new or changed, ${removed} removed`);
	}
}
console.log(`${statements.length} statements (~${writes} row writes)${pending ? `, ${pending} rows left for the next run (--max-writes ${maxWrites})` : ''}`);
if (dryRun || !statements.length) process.exit(0);

rmSync(workDir, { recursive: true, force: true });
mkdirSync(workDir, { recursive: true });
const files: string[] = [];
let chunk: string[] = [];
let size = 0;
const flush = () => {
	if (!chunk.length) return;
	const file = join(workDir, `batch-${String(files.length + 1).padStart(3, '0')}.sql`);
	writeFileSync(file, chunk.join('\n') + '\n');
	files.push(file);
	chunk = [];
	size = 0;
};
for (const s of statements) {
	if (size + s.length > FILE_BYTES) flush();
	chunk.push(s);
	size += s.length + 1;
}
flush();
for (const [i, file] of files.entries()) {
	await run('npx', ['wrangler', 'd1', 'execute', DB, target, '--file', file, '--yes'], { cwd: root, maxBuffer: 1 << 26 });
	console.log(`  batch ${i + 1}/${files.length} done`);
}
console.log('Done.');

if (target === '--remote') {
	const local = existsSync(join(root, '.env.local')) ? readFileSync(join(root, '.env.local'), 'utf8') : '';
	const setting = (name: string) => process.env[name] ?? local.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim();
	const token = setting('REVALIDATE_TOKEN');
	const origin = setting('WIKI_ORIGIN') ?? 'https://lamian.dev';
	if (!token) {
		console.log('REVALIDATE_TOKEN is not set: cached pages update when they expire (7 days) or on the next deploy.');
	} else {
		const res = await fetch(`${origin}/api/revalidate/`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
		console.log(res.ok ? `Purged cached pages on ${origin}.` : `Purging cached pages failed: ${res.status} ${await res.text()}`);
	}
}
