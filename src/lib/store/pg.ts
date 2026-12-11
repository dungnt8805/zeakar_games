import postgres from 'postgres';
import type { Card, Store, Urls } from './types';
import { groupBacklinks, pickLang, wikiMeta } from './types';

// Reads from Postgres (db/schema.sql, loaded by scripts/seed.ts) at DATABASE_URL. Every query is a key lookup or a
// key-prefix range (db/schema.sql lists the indexes), and lists, related cards, languages, counts, the search index and
// the sitemap URLs are precomputed by the seed (scripts/wiki-derive.ts). A page of a list is bounded; reads that do
// grow with the data are getListAll (a whole list: category links, /wiki-list JSON) and getBacklinks, which ranks every
// source of a target before keeping 12 per group.

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- rows are shaped by the SQL

let pool: postgres.Sql | undefined;
const sql = () =>
	(pool ??= postgres(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/postgres', {
		max: 5,
		idle_timeout: 30,
		// Transaction-mode poolers (PgBouncer, Supabase :6543) need DATABASE_PREPARE=false.
		prepare: process.env.DATABASE_PREPARE !== 'false',
		onnotice: () => {},
	}));

/** Backlink cards per (source type, field) group. */
const BACKLINKS = 12;

const CARD = (db: postgres.Sql, lang: string) => db`
	e.type, e.slug, e.image, e.sort, e.attrs,
	coalesce((select name from entity_texts where entity_id = e.id and lang = ${lang}), (select name from entity_texts where entity_id = e.id and lang = 'en')) as name`;

export const pgStore: Store = {
	async getWiki(id) {
		const db = sql();
		const [row] = await db<Row[]>`select id, name, langs, home, version from wikis where id = ${id}`;
		if (!row) return null;
		const types = await db<Row[]>`select type, path, schema from entity_types where wiki = ${id}`;
		return wikiMeta({ id: row.id, name: row.name, langs: row.langs, version: row.version, home: row.home }, types.map(t => ({ type: t.type, path: t.path, schema: t.schema })));
	},

	async getWikiHead(id) {
		const [row] = await sql()<Row[]>`select id, name, langs from wikis where id = ${id}`;
		return row ? { id: row.id, name: row.name, langs: row.langs } : null;
	},

	async getTerms(wiki, lang) {
		// Two rows: English, then the language's own labels over it.
		const rows = await sql()<Row[]>`select lang, terms from term_sets where wiki = ${wiki} and lang in ('en', ${lang})`;
		const en = rows.find(r => r.lang === 'en');
		const own = rows.find(r => r.lang === lang && lang !== 'en');
		return { ...(en?.terms ?? {}), ...(own?.terms ?? {}) } as Record<string, string>;
	},

	async getEntity(wiki, type, slug, lang) {
		const db = sql();
		const [e] = await db<Row[]>`select id, type, slug, image, attrs, langs from entities where wiki = ${wiki} and type = ${type} and slug = ${slug}`;
		if (!e) return null;
		const texts = await db<Row[]>`select lang, name, title, description, summary, fields, body from entity_texts where entity_id = ${e.id} and lang in (${lang}, 'en')`;
		const text = pickLang([...texts] as { lang: string }[], lang) as Row | undefined;
		if (!text) return null;
		return {
			type: e.type, slug: e.slug, image: e.image, attrs: e.attrs,
			text: { name: text.name, title: text.title, description: text.description, summary: text.summary, fields: text.fields ?? {}, body: text.body ?? [] },
			lang: text.lang, langs: e.langs ?? [],
		};
	},

	async getCards(wiki, lang, refs) {
		const keys = [...new Set(refs.filter(r => r && !r.endsWith('/')))];
		if (!keys.length) return [];
		const db = sql();
		const types = keys.map(k => k.slice(0, k.lastIndexOf('/')));
		const slugs = keys.map(k => k.slice(k.lastIndexOf('/') + 1));
		// Pairs keep the (wiki, type, slug) unique index usable; `type || '/' || slug = any(...)` scanned the wiki.
		const rows = await db<Card[]>`select ${CARD(db, lang)} from entities e
			where e.wiki = ${wiki} and (e.type, e.slug) in (select * from unnest(${types}::text[], ${slugs}::text[]))`;
		const byRef = new Map(rows.map(r => [`${r.type}/${r.slug}`, r]));
		return keys.flatMap(k => byRef.get(k) ?? []);
	},

	async getTypeText(wiki, type, lang) {
		const db = sql();
		const rows = await db<Row[]>`select t.lang, t.name, t.title, t.description, t.h1, t.intro, s.schema -> 'langs' as langs
			from type_texts t join entity_types s on s.wiki = t.wiki and s.type = t.type
			where t.wiki = ${wiki} and t.type = ${type} and t.lang in (${lang}, 'en')`;
		const row = pickLang([...rows] as { lang: string }[], lang) as Row | undefined;
		if (!row) return null;
		return {
			text: { name: row.name, title: row.title, description: row.description, h1: row.h1, intro: row.intro ?? [] },
			lang: row.lang,
			langs: row.langs ?? [],
		};
	},

	async getListPage(wiki, list, lang, page, limit) {
		if (!Number.isInteger(page) || page < 1) return null;
		const [row] = await sql()<Row[]>`select pages, total, cont, facets, type, slugs from list_pages
			where wiki = ${wiki} and list = ${list} and lang = ${lang} and page = ${page}`;
		if (!row) return null;
		const slugs = (row.slugs as string[]).slice(0, limit ?? undefined);
		return {
			page, pages: row.pages, total: row.total, cont: row.cont, facets: row.facets ?? {},
			cards: await pgStore.getCards(wiki, lang, slugs.map(s => `${row.type}/${s}`)),
		};
	},

	async getListAll(wiki, list, lang) {
		const rows = await sql()<Row[]>`select type, slugs from list_pages where wiki = ${wiki} and list = ${list} and lang = ${lang} order by page`;
		return pgStore.getCards(wiki, lang, rows.flatMap(r => (r.slugs as string[]).map(s => `${r.type}/${s}`)));
	},

	async getBacklinks(wiki, type, slug, lang) {
		const db = sql();
		// The distinct sources per (source type, field), ranked by (sort, slug): cards for the first 12 and the total.
		const rows = await db<(Card & { field: string; total: number })[]>`with src as (
				select distinct r.entity_id, r.field from entity_refs r join entities t on t.id = r.target_id
				where t.wiki = ${wiki} and t.type = ${type} and t.slug = ${slug}),
			ranked as (
				select src.field, e.id, e.type,
					row_number() over (partition by e.type, src.field order by e.sort, e.slug) as rn,
					count(*) over (partition by e.type, src.field) as total
				from src join entities e on e.id = src.entity_id)
			select ranked.field, ranked.total::int as total, ${CARD(db, lang)} from ranked join entities e on e.id = ranked.id
			where ranked.rn <= ${BACKLINKS} order by ranked.type, ranked.field, ranked.rn`;
		return groupBacklinks([...rows]);
	},

	async getRelated(wiki, type, slug, lang) {
		// Picked by the seed (scripts/wiki-derive.ts).
		const [row] = await sql()<Row[]>`select related from entities where wiki = ${wiki} and type = ${type} and slug = ${slug}`;
		return row ? pgStore.getCards(wiki, lang, (row.related as string[]).map(s => `${type}/${s}`)) : [];
	},

	async getNav(wiki, lang) {
		const db = sql();
		// Entity counts are written into each type's schema by the seed (scripts/seed.ts).
		const counts = await db<{ type: string; n: number }[]>`select type, (schema->>'count')::int as n from entity_types where wiki = ${wiki} and schema ? 'count'`;
		const pages = await db<Card[]>`select ${CARD(db, lang)} from entities e where e.wiki = ${wiki} and e.type = 'page' order by e.sort, e.slug`;
		return { counts: Object.fromEntries(counts.map(r => [r.type, r.n])), pages: [...pages] };
	},

	async getIndex(wiki, lang) {
		// One row (~150 KB): the language's own, else English.
		const [row] = await sql()<Row[]>`select items from search_index where wiki = ${wiki} and lang in (${lang}, 'en') order by lang = ${lang} desc limit 1`;
		return ((row?.items ?? []) as [string, string, string, string | null][]).map(([type, slug, name, en]) => (en ? { type, slug, name, en } : { type, slug, name }));
	},

	async getUrls(wiki) {
		// One row, built by the seed: the entities and hubs with text, their languages and category member counts.
		const [row] = await sql()<Row[]>`select urls from url_index where wiki = ${wiki}`;
		return (row?.urls as Urls | undefined) ?? { entities: [], hubs: [] };
	},
};
