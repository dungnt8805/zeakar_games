import { cache } from 'react';
import { getStore } from './store';
import type { Card, Store, WikiMeta } from './store/types';

// Reads for the wiki pages, deduplicated per request (generateMetadata and the page share them). Whole pages are
// cached by ISR (`revalidate` in the page), so the database is only read when a page is (re)rendered.

export type { Card, Entity, Field, TypeSchema, WikiMeta } from './store/types';
export type Route = { kind: 'hub'; type: string } | { kind: 'entity'; types: string[]; slug: string };

const call = <K extends keyof Store>(name: K) =>
	cache(async (...args: Parameters<Store[K]>) => {
		const store = await getStore();
		return (store[name] as (...a: Parameters<Store[K]>) => ReturnType<Store[K]>)(...args) as Awaited<ReturnType<Store[K]>>;
	});

export const getWiki = call('getWiki');
export const getTerms = call('getTerms');
export const getEntity = call('getEntity');
export const getHub = call('getHub');
export const getBacklinks = call('getBacklinks');
export const getListed = call('getListed');
export const getUrls = call('getUrls');
export const getNav = call('getNav');
export const getIndex = call('getIndex');
export const getRelated = (wiki: string, type: string, slug: string, key: string | null, value: unknown, lang: string, limit = 12) =>
	relatedCached(wiki, type, slug, key, value, lang, limit);
const relatedCached = call('getRelated');
export const getCards = (wiki: string, lang: string, refs: string[]): Promise<Card[]> => cardsCached(wiki, lang, refs.join('\n'));
// React's cache() keys on argument identity, so refs are passed as one string.
const cardsCached = cache(async (wiki: string, lang: string, refs: string) => (await getStore()).getCards(wiki, lang, refs ? refs.split('\n') : []));

/**
 * Which hub or entity a wiki-relative path names. Type paths may contain '/', so the longest one wins; category
 * types share their listed type's path, so an entity path can name several candidate types (tried in order).
 */
export function resolvePath(meta: WikiMeta, path: string[]): Route {
	const joined = path.join('/');
	if (!joined) return { kind: 'entity', types: ['page'], slug: 'home' };
	const types = Object.values(meta.types).filter(t => t.path);
	const hub = types.filter(t => t.path === joined).sort((a, b) => Number(!!a.lists) - Number(!!b.lists))[0];
	if (hub) return { kind: 'hub', type: hub.type };
	const parents = types.filter(t => joined.startsWith(t.path + '/') && !joined.slice(t.path.length + 1).includes('/'));
	const longest = Math.max(0, ...parents.map(t => t.path.length));
	const candidates = parents.filter(t => t.path.length === longest).map(t => t.type);
	return { kind: 'entity', types: [...candidates, 'page'], slug: candidates.length ? joined.slice(longest + 1) : joined };
}
