import type { Block } from '../blocks';

// The reads the pages need, implemented for Postgres in store/pg.ts. See lib/store/index.ts.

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
	/** Number of entities of this type, written by the seed. */
	count?: number;
};
/** `version` changes on every seed (db/schema.sql wikis). */
export type WikiMeta = { id: string; name: string; langs: string[]; version: string; home: { featured?: string[]; cards?: 'photo' | 'cutout' }; types: Record<string, TypeSchema> };
export type Text = { name: string; title: string; description: string | null; summary: string | null; fields: Record<string, string>; body: Block[] };
export type Card = { type: string; slug: string; image: string | null; sort: number; attrs: Record<string, unknown>; name: string };
export type Entity = { type: string; slug: string; image: string | null; attrs: Record<string, unknown>; text: Text; lang: string; langs: string[] };
export type TypeText = { name: string; title: string; description: string | null; h1: string | null; intro: Block[] };
/** A hub's text in the page language (or English, then `lang` is 'en'), and every language that has it. */
export type TypeTextRow = { text: TypeText; lang: string; langs: string[] };
/**
 * One page of a hub or category list, precomputed by the seed (scripts/wiki-derive.ts). `cont` is the group the
 * page's first card continues from the previous page (null when it starts a group or the list is not grouped);
 * `facets` holds the filter and group values of the whole list, not just this page.
 */
export type ListPage = { page: number; pages: number; total: number; cont: string | null; facets: Record<string, string[]>; cards: Card[] };
/** Entities that point at one entity, per source type and field: the first 12 cards and how many there are in all. */
export type Backlinks = { type: string; field: string; total: number; cards: Card[] }[];
export type Nav = { counts: Record<string, number>; pages: Card[] };
/** A sidebar search entry. `slug === ''` is the hub of `type`; `en` is the English name, set only when it differs. */
export type IndexEntry = { type: string; slug: string; name: string; en?: string };
/** Every entity and hub with the languages it has text in; `members` is a category's member count. */
export type Urls = { entities: { type: string; slug: string; langs: string[]; members?: number }[]; hubs: { type: string; langs: string[] }[] };
export type WikiHead = { id: string; name: string; langs: string[] };

/*
 * Lists. Every type except 'page' has a hub list "<type>/" (category types too), and every entity of a type with
 * `lists` has a category list "<catType>/<slug>" of the entities of lists.type whose lists.field refs it. The seed
 * stores each list per language in display order, in pages of 48 (HUB_PAGE_SIZE):
 * - schema.sort (a category list uses the listed type's schema), 'name' by default: 'name' compares the name in the
 *   language (English, then the slug, when missing) with that language's Intl.Collator, ties by slug; 'sort' is
 *   (sort, slug); any other value is that numeric attr, highest first (missing = 0), then (sort, slug).
 * - schema.group: the group of an entity is the first value of that attr ('' = none); groups follow in order of
 *   first appearance, each keeping its order, and ungrouped entities come last.
 * Related entities (getRelated) are of the same type, the ones sharing the first value of schema.group (or of the
 * first filter) first, then by (sort, slug), at most 12; none for pages and categories.
 */
export interface Store {
	getWiki(id: string): Promise<WikiMeta | null>;
	/** Name and languages only (one row), for links to another wiki. */
	getWikiHead(id: string): Promise<WikiHead | null>;
	/** Labels for a language, falling back to English per key. */
	getTerms(wiki: string, lang: string): Promise<Record<string, string>>;
	/** The entity with its text in `lang`, or in English when that language has none. */
	getEntity(wiki: string, type: string, slug: string, lang: string): Promise<Entity | null>;
	/** Card data for "type/slug" refs, in the order given; unknown refs are skipped. */
	getCards(wiki: string, lang: string, refs: string[]): Promise<Card[]>;
	/** A type's hub text in `lang`, falling back to English; null when it has neither. */
	getTypeText(wiki: string, type: string, lang: string): Promise<TypeTextRow | null>;
	/** Page `page` of a list (see Lists above), its cards cut to the first `limit`; null for an unknown list or page. */
	getListPage(wiki: string, list: string, lang: string, page: number, limit?: number): Promise<ListPage | null>;
	/** A whole list in display order (for the client-side search and filters). */
	getListAll(wiki: string, list: string, lang: string): Promise<Card[]>;
	/** Entities that point at this one, grouped by their type and field ("animals hunted with this weapon"). */
	getBacklinks(wiki: string, type: string, slug: string, lang: string): Promise<Backlinks>;
	/** Up to 12 other entities of the same type (see Lists above). */
	getRelated(wiki: string, type: string, slug: string, lang: string): Promise<Card[]>;
	/** Every entity and hub with the languages it has text in, for the sitemaps. */
	getUrls(wiki: string): Promise<Urls>;
	/** What the wiki sidebar lists: entity counts per type, and the standalone pages with their names. */
	getNav(wiki: string, lang: string): Promise<Nav>;
	/** Every hub and entity name in `lang` (English when missing), for the sidebar search. */
	getIndex(wiki: string, lang: string): Promise<IndexEntry[]>;
}

/** Turns the type rows of a wiki into its meta object. */
export function wikiMeta(row: { id: string; name: string; langs: string[]; version: string; home: WikiMeta['home'] }, types: { type: string; path: string; schema: Omit<TypeSchema, 'type' | 'path'> }[]): WikiMeta {
	const byType: Record<string, TypeSchema> = {};
	for (const t of types) {
		// `langs` is the hub's languages, seeded for getTypeText and getUrls; it is not part of the schema.
		const schema: Omit<TypeSchema, 'type' | 'path'> & { langs?: string[] } = { ...t.schema };
		delete schema.langs;
		byType[t.type] = { ...schema, fields: schema.fields ?? [], type: t.type, path: t.path };
	}
	return { id: row.id, name: row.name, langs: row.langs, version: row.version, home: row.home ?? {}, types: byType };
}

/** Picks a text row in `lang`, falling back to English. */
export function pickLang<T extends { lang: string }>(rows: T[], lang: string): T | undefined {
	return rows.find(r => r.lang === lang) ?? rows.find(r => r.lang === 'en');
}

/** Groups backlink rows (already bounded and ordered by the query) by source type and field. */
export function groupBacklinks(rows: (Card & { field: string; total: number })[]): Backlinks {
	const groups = new Map<string, Backlinks[number]>();
	for (const { field, total, ...card } of rows) {
		const key = `${card.type}\u0000${field}`;
		if (!groups.has(key)) groups.set(key, { type: card.type, field, total: Number(total), cards: [] });
		const g = groups.get(key)!;
		if (!g.cards.some(c => c.slug === card.slug)) g.cards.push(card);
	}
	return [...groups.values()];
}
