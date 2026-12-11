// Loads data/<wiki> into Postgres (DATABASE_URL, db/schema.sql), the only store of the wikis. Idempotent: entity ids
// stay stable, and rows whose source is gone are deleted. See docs/DATA.md.
//
//   npm run db:seed                         # every wiki in data/
//   npm run db:seed -- gta6                 # one wiki
//   npm run db:seed -- --revalidate         # then purge the site's cached wiki pages (see below)
//
// --revalidate calls the app's /api/revalidate with REVALIDATE_TOKEN at WIKI_ORIGIN (from the environment or
// .env.local; default https://lamian.dev), so pages re-render from the new rows.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postgres from 'postgres';
import { deriveWiki } from './wiki-derive.ts';

/** A text entry of texts/<lang>/<type>.json or _types.json (docs/DATA.md). */
type TextJson = { name: string; title?: string; description?: string | null; summary?: string | null; h1?: string | null; fields?: Record<string, string>; body?: unknown[]; intro?: unknown[] };

const root = resolve(import.meta.dirname, '..');
const dataDir = process.env.WIKI_DATA ?? join(root, 'data');
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/postgres', {
	max: 1,
	onnotice: () => {},
	transform: { undefined: null },
	prepare: process.env.DATABASE_PREPARE !== 'false',
});
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const fileOf = (type: string) => type.replaceAll('/', '~') + '.json';
const chunks = <T>(rows: T[], size = 500) => Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, i * size + size));

type Field = { key: string; kind: string; of?: Field[] };

await sql.unsafe(readFileSync(join(root, 'db', 'schema.sql'), 'utf8'));

const args = process.argv.slice(2);
const named = args.filter(a => !a.startsWith('--'));
const wikis = named.length ? named : readdirSync(dataDir).filter(d => existsSync(join(dataDir, d, 'wiki.json')));
for (const wiki of wikis) {
	const dir = join(dataDir, wiki);
	const meta = read(join(dir, 'wiki.json'));
	const types: Record<string, { path: string; fields: Field[] }> = { page: { path: '', fields: [] }, ...meta.types };
	const started = Date.now();
	const derived = deriveWiki(dataDir, wiki);

	await sql.begin(async tx => {
		const version = started.toString(36);
		await tx`insert into wikis ${tx({ id: wiki, name: meta.name, langs: meta.langs, home: meta.home ?? {}, version })}
			on conflict (id) do update set name = excluded.name, langs = excluded.langs, home = excluded.home, version = excluded.version`;

		await tx`delete from entity_types where wiki = ${wiki} and type <> all(${Object.keys(types)})`;
		for (const [type, schema] of Object.entries(types)) {
			// The entity count and the hub's languages ride along in the schema, so pages never count rows.
			const { count, langs } = derived.types[type];
			await tx`insert into entity_types ${tx({ wiki, type, path: schema.path, schema: tx.json({ ...schema, count, langs } as never) })}
				on conflict (wiki, type) do update set path = excluded.path, schema = excluded.schema`;
		}

		// Entities: upsert, then drop the ones no longer in the data.
		const ids = new Map<string, bigint | string>();
		const keep: string[] = [];
		for (const type of Object.keys(types)) {
			const path = join(dir, 'entities', fileOf(type));
			const list: { slug: string; image: string | null; sort?: number; attrs?: object }[] = existsSync(path) ? read(path) : [];
			for (const part of chunks(list)) {
				const rows = part.map(e => {
					const d = derived.entities.get(`${type}/${e.slug}`)!;
					return {
						wiki, type, slug: e.slug, image: e.image ?? null, sort: e.sort ?? 0, attrs: tx.json((e.attrs ?? {}) as never),
						langs: tx.json(d.langs), related: tx.json(d.related),
					};
				});
				const out = await tx`insert into entities ${tx(rows)}
					on conflict (wiki, type, slug) do update set image = excluded.image, sort = excluded.sort, attrs = excluded.attrs,
						langs = excluded.langs, related = excluded.related
					returning id, type, slug`;
				for (const r of out) { ids.set(`${r.type}/${r.slug}`, r.id); keep.push(String(r.id)); }
			}
		}
		await tx`delete from entities where wiki = ${wiki} and id <> all(${keep}::bigint[])`;

		// Refs: rebuilt from attrs.
		const refs: { entity_id: bigint | string; field: string; pos: number; target_id: bigint | string }[] = [];
		const collect = (id: bigint | string, field: Field, value: unknown, at: { n: number }) => {
			if (field.kind === 'ref' || field.kind === 'refs') {
				for (const ref of [value].flat()) {
					const target = ids.get(String(ref));
					if (target) refs.push({ entity_id: id, field: field.key, pos: at.n++, target_id: target });
				}
			} else if (field.kind === 'list' && Array.isArray(value)) {
				for (const row of value) for (const sub of field.of ?? []) if (row?.[sub.key] !== undefined) collect(id, { ...sub, key: `${field.key}.${sub.key}` }, row[sub.key], at);
			}
		};
		for (const type of Object.keys(types)) {
			const path = join(dir, 'entities', fileOf(type));
			if (!existsSync(path)) continue;
			for (const e of read(path)) {
				const id = ids.get(`${type}/${e.slug}`)!;
				for (const field of types[type].fields) {
					if (e.attrs?.[field.key] !== undefined) collect(id, field, e.attrs[field.key], { n: 0 });
				}
			}
		}
		await tx`delete from entity_refs where entity_id in (select id from entities where wiki = ${wiki})`;
		// A list's sub-fields share its position counter, so (entity, field, pos) stays unique.
		for (const part of chunks(refs, 2000)) await tx`insert into entity_refs ${tx(part)} on conflict do nothing`;

		// Texts, type texts and terms: replaced wholesale for this wiki.
		await tx`delete from entity_texts where entity_id in (select id from entities where wiki = ${wiki})`;
		await tx`delete from type_texts where wiki = ${wiki}`;
		await tx`delete from term_sets where wiki = ${wiki}`;
		let textRows = 0;
		for (const lang of meta.langs as string[]) {
			const tdir = join(dir, 'texts', lang);
			for (const type of Object.keys(types)) {
				const path = join(tdir, fileOf(type));
				if (!existsSync(path)) continue;
				const rows = Object.entries(read(path) as Record<string, TextJson>)
					.filter(([slug]) => ids.has(`${type}/${slug}`))
					.map(([slug, t]) => ({
						entity_id: ids.get(`${type}/${slug}`)!, lang, name: t.name, title: t.title ?? t.name, description: t.description ?? null,
						summary: t.summary ?? null, fields: tx.json(t.fields ?? {}), body: tx.json(t.body ?? []),
					}));
				for (const part of chunks(rows, 300)) await tx`insert into entity_texts ${tx(part)}`;
				textRows += rows.length;
			}
			if (existsSync(join(tdir, '_types.json'))) {
				const rows = Object.entries(read(join(tdir, '_types.json')) as Record<string, TextJson>)
					.filter(([type]) => types[type])
					.map(([type, t]) => ({ wiki, type, lang, name: t.name, title: t.title ?? t.name, description: t.description ?? null, h1: t.h1 ?? null, intro: tx.json(t.intro ?? []) }));
				if (rows.length) await tx`insert into type_texts ${tx(rows)}`;
			}
			const termsPath = join(dir, 'terms', `${lang}.json`);
			if (existsSync(termsPath)) {
				const terms = readFileSync(termsPath, 'utf8').trim() ? read(termsPath) : {};
				await tx`insert into term_sets ${tx({ wiki, lang, terms: tx.json(terms) })}`;
			}
		}
		// List pages and the search index (scripts/wiki-derive.ts): replaced wholesale.
		await tx`delete from list_pages where wiki = ${wiki}`;
		const pages = derived.lists.map(p => ({
			wiki, list: p.list, lang: p.lang, page: p.page, pages: p.pages, total: p.total, cont: p.cont, facets: tx.json(p.facets), type: p.type, slugs: tx.json(p.slugs),
		}));
		for (const part of chunks(pages, 500)) await tx`insert into list_pages ${tx(part)}`;
		await tx`delete from search_index where wiki = ${wiki}`;
		const index = Object.entries(derived.index).map(([lang, items]) => ({ wiki, lang, items: tx.json(items as never) }));
		if (index.length) await tx`insert into search_index ${tx(index)}`;
		// The sitemap URLs: every entity and hub with text in some language, in (type, slug) order.
		const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
		const urls = {
			entities: [...derived.entities].filter(([, d]) => d.langs.length).sort(([a], [b]) => cmp(a, b)).map(([key, d]) => {
				const at = key.lastIndexOf('/');
				const url = { type: key.slice(0, at), slug: key.slice(at + 1), langs: d.langs };
				return d.members === null ? url : { ...url, members: d.members };
			}),
			hubs: Object.entries(derived.types).filter(([, t]) => t.langs.length).sort(([a], [b]) => cmp(a, b)).map(([type, t]) => ({ type, langs: t.langs })),
		};
		await tx`insert into url_index ${tx({ wiki, urls: tx.json(urls as never) })} on conflict (wiki) do update set urls = excluded.urls`;

		console.log(`${wiki}: ${ids.size} entities, ${refs.length} refs, ${textRows} texts, ${pages.length} list pages in ${((Date.now() - started) / 1000).toFixed(1)}s`);
	});
}
// Fresh planner statistics after a bulk rewrite, so lookups take the indexes from the first request.
await sql`analyze wikis, entity_types, entities, entity_refs, entity_texts, type_texts, term_sets, list_pages, search_index, url_index`;
await sql.end();

if (args.includes('--revalidate')) {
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
