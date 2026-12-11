// What the seed (scripts/seed.ts) derives from data/<wiki> beyond the stored rows, so that pages never count or sort a
// type's entities: each entity's languages, related entities and category member count, every hub and category list split
// into display-ordered pages per language, and the sidebar search index. Pure functions over the JSON files
// (docs/DATA.md); the order rules are pinned in src/lib/store/types.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Cards per list page (= HUB_PAGE_SIZE in src/lib/paths.ts). */
export const PAGE_SIZE = 48;
/** Related cards per entity page. */
export const RELATED = 12;

type Schema = { path: string; sort?: string; group?: string; filters?: string[]; lists?: { type: string; field: string }; fields?: unknown[] };
type EntityJson = { slug: string; image?: string | null; sort?: number; attrs?: Record<string, unknown> };
type Named = { name?: string };

export type ListPageRow = {
	list: string;
	/** The type of the listed entities (the type itself for a hub, `lists.type` for a category). */
	type: string;
	lang: string;
	page: number;
	pages: number;
	total: number;
	cont: string | null;
	facets: Record<string, string[]>;
	slugs: string[];
};
/** A search entry: [type, slug ('' = the type's hub), name in the language, English name when it differs]. */
export type IndexItem = [string, string, string, string | null];
export type Derived = {
	langs: string[];
	/** Per type: entity count and the languages that have its hub text (wiki.langs order). */
	types: Record<string, { count: number; langs: string[] }>;
	/** Per "type/slug": languages with text (wiki.langs order), related slugs, category member count. */
	entities: Map<string, { langs: string[]; related: string[]; members: number | null }>;
	lists: ListPageRow[];
	index: Record<string, IndexItem[]>;
};

const BCP47: Record<string, string> = { zh: 'zh-Hans', 'zh-hant': 'zh-Hant', 'es-mx': 'es-MX', 'pt-br': 'pt-BR' };
export const bcp47 = (lang: string) => BCP47[lang] ?? lang;

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const fileOf = (type: string) => type.replaceAll('/', '~') + '.json';
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const bySortSlug = (a: EntityJson, b: EntityJson) => (a.sort ?? 0) - (b.sort ?? 0) || cmp(a.slug, b.slug);
/** The value an entity groups under: the first value of the attr, '' for none. */
const groupOf = (e: EntityJson, key: string | undefined) => (key ? String([e.attrs?.[key]].flat()[0] ?? '') : '');
const refsOf = (value: unknown) => [value].flat().filter((v): v is string => typeof v === 'string');

export function deriveWiki(dataDir: string, wiki: string): Derived {
	const dir = join(dataDir, wiki);
	const meta = read(join(dir, 'wiki.json'));
	const langs: string[] = meta.langs;
	const types: Record<string, Schema> = { page: { path: '', fields: [] }, ...meta.types };

	const entities: Record<string, EntityJson[]> = {};
	for (const type of Object.keys(types)) {
		const path = join(dir, 'entities', fileOf(type));
		entities[type] = (existsSync(path) ? (read(path) as EntityJson[]) : []).slice().sort(bySortSlug);
	}
	// texts[lang][type][slug] = name; typeTexts[lang][type] = hub name.
	const texts: Record<string, Record<string, Record<string, string>>> = {};
	const typeTexts: Record<string, Record<string, string>> = {};
	for (const lang of langs) {
		texts[lang] = {};
		for (const type of Object.keys(types)) {
			const path = join(dir, 'texts', lang, fileOf(type));
			const rows: Record<string, Named> = existsSync(path) ? read(path) : {};
			texts[lang][type] = Object.fromEntries(Object.entries(rows).map(([slug, t]) => [slug, t?.name ?? '']));
		}
		const path = join(dir, 'texts', lang, '_types.json');
		const rows: Record<string, Named> = existsSync(path) ? read(path) : {};
		typeTexts[lang] = Object.fromEntries(Object.entries(rows).filter(([type]) => types[type]).map(([type, t]) => [type, t?.name ?? '']));
	}
	const hasText = (lang: string, type: string, slug: string) => Object.hasOwn(texts[lang][type], slug);
	const nameIn = (lang: string, type: string, slug: string) =>
		(hasText(lang, type, slug) && texts[lang][type][slug]) || (hasText('en', type, slug) && texts.en[type][slug]) || slug;

	// Category members: entities of lists.type whose lists.field refs "<catType>/<slug>".
	const members = new Map<string, EntityJson[]>();
	for (const [catType, schema] of Object.entries(types)) {
		if (!schema.lists) continue;
		const keys = new Set(entities[catType].map(e => `${catType}/${e.slug}`));
		for (const key of keys) members.set(key, []);
		for (const e of entities[schema.lists.type] ?? []) {
			for (const ref of new Set(refsOf(e.attrs?.[schema.lists.field]))) if (keys.has(ref)) members.get(ref)!.push(e);
		}
	}

	const out: Derived = { langs, types: {}, entities: new Map(), lists: [], index: {} };
	for (const [type, schema] of Object.entries(types)) {
		out.types[type] = { count: entities[type].length, langs: langs.filter(l => Object.hasOwn(typeTexts[l], type)) };
		const relatedKey = schema.group ?? schema.filters?.[0];
		for (const e of entities[type]) {
			const key = `${type}/${e.slug}`;
			let related: string[] = [];
			if (type !== 'page' && !schema.lists) {
				const first = relatedKey ? [e.attrs?.[relatedKey]].flat()[0] : undefined;
				const shares = (o: EntityJson) => first !== undefined && first !== null && [o.attrs?.[relatedKey!]].flat().includes(first);
				const others = entities[type].filter(o => o.slug !== e.slug);
				related = [...others.filter(shares), ...others.filter(o => !shares(o))].slice(0, RELATED).map(o => o.slug);
			}
			out.entities.set(key, {
				langs: langs.filter(l => hasText(l, type, e.slug)),
				related,
				members: schema.lists ? members.get(key)!.length : null,
			});
		}
	}

	// Lists: one per hub (every type but 'page') and one per category entity, paged per language.
	const lists: { list: string; type: string; schema: Schema; items: EntityJson[] }[] = [];
	for (const [type, schema] of Object.entries(types)) {
		if (type === 'page') continue;
		lists.push({ list: `${type}/`, type, schema, items: entities[type] });
		if (!schema.lists) continue;
		const listed = types[schema.lists.type];
		if (!listed) continue;
		for (const e of entities[type]) lists.push({ list: `${type}/${e.slug}`, type: schema.lists.type, schema: listed, items: members.get(`${type}/${e.slug}`)! });
	}
	for (const { list, type, schema, items } of lists) {
		const facets: Record<string, string[]> = {};
		for (const key of new Set([...(schema.filters ?? []), ...(schema.group ? [schema.group] : [])])) {
			const values = new Set<string>();
			// Falsy values (`false` flags, empty strings) count as unset, as in buildHubItems' item values: a
			// boolean flag then offers only its `true` value and is dropped as a single-option filter.
			for (const e of items) for (const v of [e.attrs?.[key]].flat()) if (v) values.add(String(v));
			facets[key] = [...values].sort();
		}
		for (const lang of langs) {
			const ordered = displayOrder(items, schema, lang, slug => nameIn(lang, type, slug));
			const pages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
			for (let page = 1; page <= pages; page++) {
				const slice = ordered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
				const head = slice[0] ? groupOf(slice[0], schema.group) : '';
				const prev = page > 1 ? groupOf(ordered[(page - 1) * PAGE_SIZE - 1], schema.group) : '';
				out.lists.push({
					list, type, lang, page, pages, total: ordered.length, cont: head && head === prev ? head : null, facets,
					slugs: slice.map(e => e.slug),
				});
			}
		}
	}

	// Search index: every hub (non-empty path, not a category, with hub text) and every entity with text.
	for (const lang of langs) {
		const items: IndexItem[] = [];
		const push = (type: string, slug: string, own: string | undefined, en: string | undefined) => {
			const name = own || en;
			if (name) items.push([type, slug, name, en && en !== name ? en : null]);
		};
		for (const [type, schema] of Object.entries(types)) {
			if (schema.path && !schema.lists) push(type, '', typeTexts[lang][type], typeTexts.en?.[type]);
			for (const e of entities[type]) push(type, e.slug, texts[lang][type][e.slug], texts.en?.[type]?.[e.slug]);
		}
		out.index[lang] = items;
	}
	return out;
}

/**
 * A list in display order for one language: by schema.sort ('name' by default: the localized name under that
 * language's collator; 'sort': (sort, slug); else that numeric attr, highest first), then gathered by schema.group in
 * order of first appearance, ungrouped last.
 */
export function displayOrder(items: EntityJson[], schema: Pick<Schema, 'sort' | 'group'>, lang: string, name: (slug: string) => string): EntityJson[] {
	const sort = schema.sort ?? 'name';
	const ordered = items.slice().sort(bySortSlug);
	if (sort === 'name') {
		const collator = new Intl.Collator(bcp47(lang));
		const names = new Map(ordered.map(e => [e.slug, name(e.slug)]));
		ordered.sort((a, b) => collator.compare(names.get(a.slug)!, names.get(b.slug)!) || cmp(a.slug, b.slug));
	} else if (sort !== 'sort') {
		const num = (e: EntityJson) => Number(e.attrs?.[sort] ?? 0) || 0;
		ordered.sort((a, b) => num(b) - num(a) || bySortSlug(a, b));
	}
	if (!schema.group) return ordered;
	const groups = new Map<string, EntityJson[]>();
	const none: EntityJson[] = [];
	for (const e of ordered) {
		const g = groupOf(e, schema.group);
		if (!g) none.push(e);
		else if (groups.has(g)) groups.get(g)!.push(e);
		else groups.set(g, [e]);
	}
	return [...[...groups.values()].flat(), ...none];
}
