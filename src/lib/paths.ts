import type { WikiMeta } from './wiki';

export const DEFAULT_LANG = 'en';
export const WIKIS = ['gta6', 'petit-planet'];
// Every language any wiki has; each wiki's own list is wikis.langs.
export const LANGS = ['en', 'de', 'es', 'es-mx', 'fr', 'it', 'ja', 'ko', 'pl', 'pt-br', 'ru', 'th', 'vi', 'zh', 'zh-hant'];
export const HTML_LANG: Record<string, string> = { 'es-mx': 'es-MX', 'pt-br': 'pt-BR', zh: 'zh-Hans', 'zh-hant': 'zh-Hant' };

export const SITE_ORIGIN = process.env.SITE_ORIGIN ?? 'https://lamian.dev';
const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN ?? 'https://media.lamian.dev';

export const mediaUrl = (path: string | null | undefined) => (!path ? null : /^https?:\/\//.test(path) ? path : MEDIA_ORIGIN + path);

/** Site path of a wiki-relative path, e.g. ('vi', 'gta6', 'animals/x') → /vi/gta6/animals/x/. */
export function wikiPath(lang: string, wiki: string, rel: string) {
	return `${lang === DEFAULT_LANG ? '' : `/${lang}`}/${wiki}/${rel ? `${rel.replace(/\/$/, '')}/` : ''}`;
}

/** Site path of a "type/slug" ref ("type/" is the hub, "page/home" the wiki home). */
export function refPath(meta: WikiMeta, lang: string, ref: string) {
	const i = ref.lastIndexOf('/');
	const type = ref.slice(0, i);
	const slug = ref.slice(i + 1);
	if (type === 'page') return wikiPath(lang, meta.id, slug === 'home' ? '' : slug);
	const base = meta.types[type]?.path ?? type;
	return wikiPath(lang, meta.id, slug ? `${base}/${slug}` : base);
}
