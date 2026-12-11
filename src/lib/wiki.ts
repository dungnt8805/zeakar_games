import { cache } from 'react';
import { getStore } from './store';
import type { Card, Store, WikiMeta } from './store/types';

// Reads for the wiki pages, deduplicated per request (generateMetadata and the page share them). Whole pages are
// cached by ISR (`revalidate` in the page), so the database is only read when a page is (re)rendered.

export type { Card, Entity, Field, IndexEntry, ListPage, TypeSchema, TypeTextRow, Urls, WikiMeta } from './store/types';
/**
 * A hub or an entity, with the list page it shows (1 unless the path ends in /page/<n>/). `redirect` marks an
 * explicit /page/1/, which the page sends to its base URL with a 308.
 */
export type Route =
	| { kind: 'hub'; type: string; page: number; redirect?: true }
	| { kind: 'entity'; types: string[]; slug: string; page: number; redirect?: true };

const call = <K extends keyof Store>(name: K) =>
	cache(async (...args: Parameters<Store[K]>) => {
		const store = await getStore();
		return (store[name] as (...a: Parameters<Store[K]>) => ReturnType<Store[K]>)(...args) as Awaited<ReturnType<Store[K]>>;
	});

export const getWiki = call('getWiki');
export const getWikiHead = call('getWikiHead');
export const getTerms = call('getTerms');
export const getEntity = call('getEntity');
export const getTypeText = call('getTypeText');
export const getListPage = call('getListPage');
export const getListAll = call('getListAll');
export const getBacklinks = call('getBacklinks');
export const getRelated = call('getRelated');
export const getUrls = call('getUrls');
export const getNav = call('getNav');
export const getIndex = call('getIndex');
export const getCards = (wiki: string, lang: string, refs: string[]): Promise<Card[]> => cardsCached(wiki, lang, refs.join('\n'));
// React's cache() keys on argument identity, so refs are passed as one string.
const cardsCached = cache(async (wiki: string, lang: string, refs: string) => (await getStore()).getCards(wiki, lang, refs ? refs.split('\n') : []));

/**
 * Which hub or entity a wiki-relative path names. Type paths may contain '/', so the longest one wins; category
 * types share their listed type's path, so an entity path can name several candidate types (tried in order).
 * A trailing page/<n> (n without leading zeros) pages a hub or a category entity's list; anything else falls
 * through to the plain lookup, which finds nothing.
 */
export function resolvePath(meta: WikiMeta, path: string[]): Route {
	const joined = path.join('/');
	const paged = joined.match(/^(.*)\/page\/([1-9][0-9]*)$/);
	if (paged) {
		const page = Number(paged[2]);
		const base = plain(meta, paged[1]);
		const extra = page === 1 ? { redirect: true as const } : {};
		if (base.kind === 'hub') return { ...base, page, ...extra };
		const lists = base.types.filter(t => meta.types[t]?.lists);
		if (lists.length) return { kind: 'entity', types: lists, slug: base.slug, page, ...extra };
	}
	return plain(meta, joined);
}

function plain(meta: WikiMeta, joined: string): Route {
	if (!joined) return { kind: 'entity', types: ['page'], slug: 'home', page: 1 };
	const types = Object.values(meta.types).filter(t => t.path);
	const hub = types.filter(t => t.path === joined).sort((a, b) => Number(!!a.lists) - Number(!!b.lists))[0];
	if (hub) return { kind: 'hub', type: hub.type, page: 1 };
	const parents = types.filter(t => joined.startsWith(t.path + '/') && !joined.slice(t.path.length + 1).includes('/'));
	const longest = Math.max(0, ...parents.map(t => t.path.length));
	const candidates = parents.filter(t => t.path.length === longest).map(t => t.type);
	return { kind: 'entity', types: [...candidates, 'page'], slug: candidates.length ? joined.slice(longest + 1) : joined, page: 1 };
}
