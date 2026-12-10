import postgres from 'postgres';
import type { Card, Store } from './types';
import { groupBacklinks, pickLang, wikiMeta } from './types';

// Reads from Postgres (db/schema.sql, loaded by scripts/seed.ts). Used when DB_DRIVER=pg; DATABASE_URL points at the
// server (on Cloudflare, a Hyperdrive connection string).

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

const CARD = (db: postgres.Sql, lang: string) => db`
	e.type, e.slug, e.image, e.sort, e.attrs,
	coalesce((select name from entity_texts where entity_id = e.id and lang = ${lang}), (select name from entity_texts where entity_id = e.id and lang = 'en')) as name`;

export const pgStore: Store = {
	async getWiki(id) {
		const db = sql();
		const [row] = await db<Row[]>`select id, name, langs, home from wikis where id = ${id}`;
		if (!row) return null;
		const types = await db<Row[]>`select type, path, schema from entity_types where wiki = ${id}`;
		return wikiMeta({ id: row.id, name: row.name, langs: row.langs, home: row.home }, types.map(t => ({ type: t.type, path: t.path, schema: t.schema })));
	},

	async getTerms(wiki, lang) {
		const rows = await sql()<Row[]>`select lang, key, text from terms where wiki = ${wiki} and lang in ('en', ${lang})`;
		const terms: Record<string, string> = {};
		for (const r of rows) if (r.lang === 'en') terms[r.key] = r.text;
		for (const r of rows) if (r.lang !== 'en') terms[r.key] = r.text;
		return terms;
	},

	async getEntity(wiki, type, slug, lang) {
		const db = sql();
		const [e] = await db<Row[]>`select id, type, slug, image, attrs from entities where wiki = ${wiki} and type = ${type} and slug = ${slug}`;
		if (!e) return null;
		const texts = await db<Row[]>`select lang, name, title, description, summary, fields, body from entity_texts where entity_id = ${e.id}`;
		const text = pickLang([...texts] as { lang: string }[], lang) as Row | undefined;
		if (!text) return null;
		return {
			type: e.type, slug: e.slug, image: e.image, attrs: e.attrs,
			text: { name: text.name, title: text.title, description: text.description, summary: text.summary, fields: text.fields ?? {}, body: text.body ?? [] },
			lang: text.lang, langs: texts.map(t => t.lang as string),
		};
	},

	async getCards(wiki, lang, refs) {
		const keys = [...new Set(refs.filter(r => r && !r.endsWith('/')))];
		if (!keys.length) return [];
		const db = sql();
		const rows = await db<Card[]>`select ${CARD(db, lang)} from entities e where e.wiki = ${wiki} and (e.type || '/' || e.slug) = any(${keys})`;
		const byRef = new Map(rows.map(r => [`${r.type}/${r.slug}`, r]));
		return keys.flatMap(k => byRef.get(k) ?? []);
	},

	async getHub(wiki, type, lang) {
		const db = sql();
		const texts = await db<Row[]>`select lang, name, title, description, h1, intro from type_texts where wiki = ${wiki} and type = ${type}`;
		const text = pickLang([...texts] as { lang: string }[], lang) as Row | undefined;
		if (!text) return null;
		const cards = await db<Card[]>`select ${CARD(db, lang)} from entities e where e.wiki = ${wiki} and e.type = ${type} order by e.sort, e.slug`;
		return {
			text: { name: text.name, title: text.title, description: text.description, h1: text.h1, intro: text.intro ?? [] },
			lang: text.lang,
			langs: texts.map(t => t.lang as string),
			cards: [...cards],
		};
	},

	async getBacklinks(wiki, type, slug, lang) {
		const db = sql();
		const rows = await db<(Card & { field: string })[]>`select r.field, ${CARD(db, lang)} from entity_refs r
			join entities e on e.id = r.entity_id join entities t on t.id = r.target_id
			where t.wiki = ${wiki} and t.type = ${type} and t.slug = ${slug} order by e.type, r.field, e.sort, e.slug limit 400`;
		return groupBacklinks([...rows]);
	},

	async getRelated(wiki, type, slug, key, value, lang, limit) {
		const db = sql();
		const first = Array.isArray(value) ? value[0] : value;
		const shared = key && first !== undefined && first !== null
			? db`(e.attrs -> ${key}) @> ${db.json(Array.isArray(value) ? [first] : first)} desc,`
			: db``;
		const rows = await db<Card[]>`select ${CARD(db, lang)} from entities e
			where e.wiki = ${wiki} and e.type = ${type} and e.slug <> ${slug}
			order by ${shared} e.sort, e.slug limit ${limit}`;
		return [...rows];
	},

	async getListed(wiki, type, field, target, lang) {
		const db = sql();
		const i = target.lastIndexOf('/');
		const rows = await db<Card[]>`select ${CARD(db, lang)} from entity_refs r
			join entities e on e.id = r.entity_id join entities t on t.id = r.target_id
			where t.wiki = ${wiki} and t.type = ${target.slice(0, i)} and t.slug = ${target.slice(i + 1)} and r.field = ${field} and e.type = ${type}
			order by e.sort, e.slug`;
		return [...rows];
	},

	async getNav(wiki, lang) {
		const db = sql();
		// Entity counts are written into each type's schema by the seed (scripts/seed.ts).
		const counts = await db<{ type: string; n: number }[]>`select type, (schema->>'count')::int as n from entity_types where wiki = ${wiki} and schema ? 'count'`;
		const pages = await db<Card[]>`select ${CARD(db, lang)} from entities e where e.wiki = ${wiki} and e.type = 'page' order by e.sort, e.slug`;
		return { counts: Object.fromEntries(counts.map(r => [r.type, r.n])), pages: [...pages] };
	},

	async getIndex(wiki, lang) {
		const rows = await sql()<{ type: string; slug: string; name: string }[]>`select distinct on (e.id) e.type, e.slug, t.name
			from entities e join entity_texts t on t.entity_id = e.id
			where e.wiki = ${wiki} and t.lang in ('en', ${lang}) order by e.id, (t.lang = ${lang}) desc`;
		return [...rows];
	},

	async getUrls(wiki) {
		const db = sql();
		const entities = await db<{ type: string; slug: string; langs: string[] }[]>`select e.type, e.slug, array_agg(t.lang) as langs
			from entities e join entity_texts t on t.entity_id = e.id where e.wiki = ${wiki} group by e.type, e.slug`;
		const hubs = await db<{ type: string; langs: string[] }[]>`select type, array_agg(lang) as langs from type_texts where wiki = ${wiki} group by type`;
		return { entities: [...entities], hubs: [...hubs] };
	},
};
