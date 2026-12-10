import type { Block } from '../blocks';

// The reads the pages need, implemented for D1 (store/d1.ts) and Postgres (store/pg.ts). See lib/store/index.ts.

export type Field = {
	key: string;
	kind: string;
	to?: string;
	of?: Field[];
	unit?: string;
	scale?: number;
	format?: 'date' | 'year';
	hidden?: boolean;
	/** On a `terms` field: a text field whose ';'-separated parts annotate each value, in order (docs/DATA.md). */
	notes?: string;
};
export type TypeSchema = {
	type: string;
	path: string;
	card?: string[];
	filters?: string[];
	sort?: string;
	group?: string;
	lists?: { type: string; field: string };
	/** Category pictures are white pictograms, shown on a dark tile. */
	icons?: boolean;
	fields: Field[];
};
export type WikiMeta = { id: string; name: string; langs: string[]; home: { featured?: string[]; cards?: 'photo' | 'cutout' }; types: Record<string, TypeSchema> };
export type Text = { name: string; title: string; description: string | null; summary: string | null; fields: Record<string, string>; body: Block[] };
export type Card = { type: string; slug: string; image: string | null; sort: number; attrs: Record<string, unknown>; name: string };
export type Entity = { type: string; slug: string; image: string | null; attrs: Record<string, unknown>; text: Text; lang: string; langs: string[] };
export type TypeText = { name: string; title: string; description: string | null; h1: string | null; intro: Block[] };
export type Hub = { text: TypeText; lang: string; langs: string[]; cards: Card[] };
export type Backlinks = { type: string; field: string; cards: Card[] }[];
export type Nav = { counts: Record<string, number>; pages: Card[] };
export type IndexEntry = { type: string; slug: string; name: string };
export type Urls = { entities: { type: string; slug: string; langs: string[] }[]; hubs: { type: string; langs: string[] }[] };

export interface Store {
	getWiki(id: string): Promise<WikiMeta | null>;
	/** Labels for a language, falling back to English per key. */
	getTerms(wiki: string, lang: string): Promise<Record<string, string>>;
	/** The entity with its text in `lang`, or in English when that language has none. */
	getEntity(wiki: string, type: string, slug: string, lang: string): Promise<Entity | null>;
	/** Card data for "type/slug" refs, in the order given; unknown refs are skipped. */
	getCards(wiki: string, lang: string, refs: string[]): Promise<Card[]>;
	getHub(wiki: string, type: string, lang: string): Promise<Hub | null>;
	/** Entities that point at this one, grouped by their type and field ("animals hunted with this weapon"). */
	getBacklinks(wiki: string, type: string, slug: string, lang: string): Promise<Backlinks>;
	/** Other entities of the same type, preferring ones whose `key` attr shares `value` (or its first item). */
	getRelated(wiki: string, type: string, slug: string, key: string | null, value: unknown, lang: string, limit: number): Promise<Card[]>;
	/** Entities of `type` whose `field` refs the entity `target` ("type/slug"): the members of a category. */
	getListed(wiki: string, type: string, field: string, target: string, lang: string): Promise<Card[]>;
	/** Every entity and hub with the languages it has text in, for the sitemaps. */
	getUrls(wiki: string): Promise<Urls>;
	/** What the wiki sidebar lists: entity counts per type, and the standalone pages with their names. */
	getNav(wiki: string, lang: string): Promise<Nav>;
	/** Every entity's name in `lang` (English when missing), for the sidebar search. */
	getIndex(wiki: string, lang: string): Promise<IndexEntry[]>;
}

/** Turns the type rows of a wiki into its meta object. */
export function wikiMeta(row: { id: string; name: string; langs: string[]; home: WikiMeta['home'] }, types: { type: string; path: string; schema: Omit<TypeSchema, 'type' | 'path'> }[]): WikiMeta {
	const byType: Record<string, TypeSchema> = {};
	for (const t of types) byType[t.type] = { ...t.schema, fields: t.schema.fields ?? [], type: t.type, path: t.path };
	return { id: row.id, name: row.name, langs: row.langs, home: row.home ?? {}, types: byType };
}

/** Picks a text row in `lang`, falling back to English. */
export function pickLang<T extends { lang: string }>(rows: T[], lang: string): T | undefined {
	return rows.find(r => r.lang === lang) ?? rows.find(r => r.lang === 'en');
}

export function groupBacklinks(rows: (Card & { field: string })[]): Backlinks {
	const groups = new Map<string, { type: string; field: string; cards: Card[] }>();
	for (const { field, ...card } of rows) {
		const key = `${card.type}\u0000${field}`;
		if (!groups.has(key)) groups.set(key, { type: card.type, field, cards: [] });
		const g = groups.get(key)!;
		if (!g.cards.some(c => c.slug === card.slug)) g.cards.push(card);
	}
	return [...groups.values()];
}
