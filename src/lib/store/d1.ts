import type { Card, Store } from './types';
import { groupBacklinks, pickLang, wikiMeta } from './types';

// Reads from Cloudflare D1 (db/schema-d1.sql). Every lookup is a primary-key prefix, so D1 bills only the rows a
// page actually shows. JSON columns are TEXT and parsed here.

type D1Value = string | number | null;
type D1Row = Record<string, D1Value>;
type D1 = { prepare(sql: string): { bind(...values: unknown[]): { all<T = D1Row>(): Promise<{ results: T[] }> } } };

let binding: Promise<D1> | undefined;
async function db(): Promise<D1> {
	// Resolved by workerd at runtime; the import is left out of Node builds (Postgres driver).
	binding ??= import(/* webpackIgnore: true */ /* @vite-ignore */ 'cloudflare:workers').then(m => {
		const d1 = (m.env as Record<string, unknown>).WIKI_DB as D1 | undefined;
		if (!d1) throw new Error('D1 binding WIKI_DB is missing (wrangler.jsonc)');
		return d1;
	});
	return binding;
}

async function all<T = D1Row>(sql: string, ...values: unknown[]): Promise<T[]> {
	return (await (await db()).prepare(sql).bind(...values).all<T>()).results;
}

const parse = <T>(text: unknown, fallback: T): T => (typeof text === 'string' && text ? JSON.parse(text) : fallback);

// Card name in the reader's language, else English (both are primary-key lookups).
const CARD = (alias: string) => `${alias}.type, ${alias}.slug, ${alias}.image, ${alias}.sort, ${alias}.attrs,
	coalesce((SELECT name FROM entity_texts t WHERE t.wiki = ${alias}.wiki AND t.type = ${alias}.type AND t.slug = ${alias}.slug AND t.lang = ?),
	         (SELECT name FROM entity_texts t WHERE t.wiki = ${alias}.wiki AND t.type = ${alias}.type AND t.slug = ${alias}.slug AND t.lang = 'en')) AS name`;

const card = (r: D1Row): Card => ({
	type: r.type as string, slug: r.slug as string, image: r.image as string | null, sort: Number(r.sort ?? 0),
	attrs: parse(r.attrs, {}), name: (r.name as string) ?? (r.slug as string),
});

export const d1Store: Store = {
	async getWiki(id) {
		const [row] = await all(`SELECT id, name, langs, home FROM wikis WHERE id = ?`, id);
		if (!row) return null;
		const types = await all(`SELECT type, path, schema FROM entity_types WHERE wiki = ?`, id);
		return wikiMeta(
			{ id: row.id as string, name: row.name as string, langs: parse(row.langs, []), home: parse(row.home, {}) },
			types.map(t => ({ type: t.type as string, path: t.path as string, schema: parse(t.schema, { fields: [] }) })),
		);
	},

	async getTerms(wiki, lang) {
		const rows = await all(`SELECT lang, terms FROM term_sets WHERE wiki = ? AND lang IN ('en', ?)`, wiki, lang);
		const en = rows.find(r => r.lang === 'en');
		const own = rows.find(r => r.lang === lang && lang !== 'en');
		return { ...parse(en?.terms, {}), ...parse(own?.terms, {}) };
	},

	async getEntity(wiki, type, slug, lang) {
		const [e] = await all(`SELECT type, slug, image, attrs FROM entities WHERE wiki = ? AND type = ? AND slug = ?`, wiki, type, slug);
		if (!e) return null;
		const texts = await all<{ lang: string } & D1Row>(
			`SELECT lang, name, title, description, summary, fields, body FROM entity_texts WHERE wiki = ? AND type = ? AND slug = ?`, wiki, type, slug);
		const text = pickLang(texts, lang);
		if (!text) return null;
		return {
			type: e.type as string, slug: e.slug as string, image: e.image as string | null, attrs: parse(e.attrs, {}),
			text: {
				name: text.name as string, title: text.title as string, description: text.description as string | null,
				summary: text.summary as string | null, fields: parse(text.fields, {}), body: parse(text.body, []),
			},
			lang: text.lang, langs: texts.map(t => t.lang),
		};
	},

	async getCards(wiki, lang, refs) {
		const keys = [...new Set(refs.filter(r => r && !r.endsWith('/')))];
		if (!keys.length) return [];
		const pairs = JSON.stringify(keys.map(k => [k.slice(0, k.lastIndexOf('/')), k.slice(k.lastIndexOf('/') + 1)]));
		const rows = await all(`SELECT ${CARD('e')} FROM entities e
			WHERE e.wiki = ? AND (e.type, e.slug) IN (SELECT value ->> 0, value ->> 1 FROM json_each(?))`, lang, wiki, pairs);
		const byRef = new Map(rows.map(r => [`${r.type}/${r.slug}`, card(r)]));
		return keys.flatMap(k => byRef.get(k) ?? []);
	},

	async getHub(wiki, type, lang) {
		const texts = await all<{ lang: string } & D1Row>(`SELECT lang, name, title, description, h1, intro FROM type_texts WHERE wiki = ? AND type = ?`, wiki, type);
		const text = pickLang(texts, lang);
		if (!text) return null;
		const cards = await all(`SELECT ${CARD('e')} FROM entities e WHERE e.wiki = ? AND e.type = ? ORDER BY e.sort, e.slug`, lang, wiki, type);
		return {
			text: { name: text.name as string, title: text.title as string, description: text.description as string | null, h1: text.h1 as string | null, intro: parse(text.intro, []) },
			lang: text.lang,
			langs: texts.map(t => t.lang),
			cards: cards.map(card),
		};
	},

	async getBacklinks(wiki, type, slug, lang) {
		const rows = await all(`SELECT r.field, ${CARD('e')} FROM entity_refs r
			JOIN entities e ON e.wiki = r.wiki AND e.type = r.source_type AND e.slug = r.source_slug
			WHERE r.wiki = ? AND r.target_type = ? AND r.target_slug = ? ORDER BY e.type, r.field, e.sort, e.slug LIMIT 400`, lang, wiki, type, slug);
		return groupBacklinks(rows.map(r => ({ ...card(r), field: r.field as string })));
	},

	async getRelated(wiki, type, slug, key, value, lang, limit) {
		const first = Array.isArray(value) ? value[0] : value;
		const shared = key && first !== undefined && first !== null
			? `EXISTS (SELECT 1 FROM json_each(e.attrs, '$.' || ?) WHERE json_each.value = ?) DESC,`
			: '';
		const params = shared ? [wiki, type, slug, key, first, limit] : [wiki, type, slug, limit];
		// Choose the slugs first: names (two lookups per card) are then read for these few cards only.
		const picked = await all(`SELECT e.slug FROM entities e WHERE e.wiki = ? AND e.type = ? AND e.slug <> ?
			ORDER BY ${shared} e.sort, e.slug LIMIT ?`, ...params);
		return d1Store.getCards(wiki, lang, picked.map(r => `${type}/${r.slug}`));
	},

	async getListed(wiki, type, field, target, lang) {
		const i = target.lastIndexOf('/');
		const rows = await all(`SELECT ${CARD('e')} FROM entity_refs r
			JOIN entities e ON e.wiki = r.wiki AND e.type = r.source_type AND e.slug = r.source_slug
			WHERE r.wiki = ? AND r.target_type = ? AND r.target_slug = ? AND r.field = ? AND r.source_type = ?
			ORDER BY e.sort, e.slug`, lang, wiki, target.slice(0, i), target.slice(i + 1), field, type);
		return rows.map(card);
	},

	async getNav(wiki, lang) {
		// Entity counts are written into each type's schema by the seed (scripts/seed-d1.ts), so this reads ~20 rows.
		const counts = await all(`SELECT type, json_extract(schema, '$.count') AS n FROM entity_types WHERE wiki = ?`, wiki);
		const pages = await all(`SELECT ${CARD('e')} FROM entities e WHERE e.wiki = ? AND e.type = 'page' ORDER BY e.sort, e.slug`, lang, wiki);
		return { counts: Object.fromEntries(counts.filter(r => r.n !== null).map(r => [r.type as string, Number(r.n)])), pages: pages.map(card) };
	},

	async getIndex(wiki, lang) {
		const rows = await all(`SELECT type, slug, lang, name FROM entity_texts WHERE wiki = ? AND lang IN ('en', ?)`, wiki, lang);
		const byKey = new Map<string, { type: string; slug: string; name: string }>();
		for (const r of rows) {
			const key = `${r.type}/${r.slug}`;
			if (r.lang === lang || !byKey.has(key)) byKey.set(key, { type: r.type as string, slug: r.slug as string, name: r.name as string });
		}
		return [...byKey.values()];
	},

	async getUrls(wiki) {
		const entities = await all(`SELECT type, slug, json_group_array(lang) AS langs FROM entity_texts WHERE wiki = ? GROUP BY type, slug`, wiki);
		const hubs = await all(`SELECT type, json_group_array(lang) AS langs FROM type_texts WHERE wiki = ? GROUP BY type`, wiki);
		return {
			entities: entities.map(r => ({ type: r.type as string, slug: r.slug as string, langs: parse(r.langs, []) })),
			hubs: hubs.map(r => ({ type: r.type as string, langs: parse(r.langs, []) })),
		};
	},
};
