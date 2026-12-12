import type { WikiMeta } from './wiki';

export const DEFAULT_LANG = 'en';
export const WIKIS = ['gta6', 'petit-planet', 'ananta', 'nexus-anima'];
// Every language any wiki has; each wiki's own list is wikis.langs.
export const LANGS = ['en', 'de', 'es', 'es-mx', 'fr', 'it', 'ja', 'ko', 'pl', 'pt-br', 'ru', 'th', 'vi', 'zh', 'zh-hant'];
export const HTML_LANG: Record<string, string> = { 'es-mx': 'es-MX', 'pt-br': 'pt-BR', zh: 'zh-Hans', 'zh-hant': 'zh-Hant' };

/** The hreflang code of a language (zh → zh-Hans); page heads and sitemaps both use it. */
export const hreflang = (lang: string) => HTML_LANG[lang] ?? lang;

/** Cards per hub or category page. scripts/wiki-derive.ts mirrors it when it seeds the list pages. */
export const HUB_PAGE_SIZE = 48;

/** Site path of page `page` of a list whose page 1 is at `base` (ending in '/'): page 1 keeps the base URL. */
export function pagedPath(base: string, page: number): string {
	return page <= 1 ? base : `${base}page/${page}/`;
}

export const SITE_ORIGIN = process.env.SITE_ORIGIN ?? 'https://lamian.dev';
const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN ?? 'https://media.lamian.dev';

export const mediaUrl = (path: string | null | undefined) => (!path ? null : /^https?:\/\//.test(path) ? path : MEDIA_ORIGIN + path);

/** Site path of a wiki-relative path, e.g. ('vi', 'gta6', 'animals/x') → /vi/gta6/animals/x/. */
export function wikiPath(lang: string, wiki: string, rel: string) {
	return `${lang === DEFAULT_LANG ? '' : `/${lang}`}/${wiki}/${rel ? `${rel.replace(/\/$/, '')}/` : ''}`;
}

/** Site path of a "type/slug" ref ("type/" is the hub, "page/home" the wiki home). */
export function refPath(meta: WikiMeta, lang: string, ref: string) {
	return wikiPath(lang, meta.id, refRel(meta, ref));
}

/** Wiki-relative path of a "type/slug" ref, as refPath builds it (the wiki home is ''). */
export function refRel(meta: WikiMeta, ref: string) {
	const i = ref.lastIndexOf('/');
	const type = ref.slice(0, i);
	const slug = ref.slice(i + 1);
	if (type === 'page') return slug === 'home' ? '' : slug;
	const base = meta.types[type]?.path ?? type;
	return slug ? `${base}/${slug}` : base;
}
