import { DEFAULT_LANG, SITE_ORIGIN, hreflang, pagedPath, wikiPath } from './paths';
import type { WikiMeta } from './wiki';

// Search-engine metadata shared by the wiki pages (generateMetadata, JSON-LD) and the sitemaps, so both give the same
// canonical and hreflang set for a page.

/**
 * Canonical path and hreflang alternates of page `page` of a wiki-relative path: page n in every language that has
 * the text, plus x-default → the English page n. Site paths; metadataBase makes them absolute in the page head.
 */
export function wikiAlternates(meta: WikiMeta, rel: string, lang: string, langs: string[], page = 1): { canonical: string; languages: Record<string, string> } {
	const languages: Record<string, string> = {};
	for (const l of meta.langs) if (langs.includes(l)) languages[hreflang(l)] = pagedPath(wikiPath(l, meta.id, rel), page);
	languages['x-default'] = pagedPath(wikiPath(DEFAULT_LANG, meta.id, rel), page);
	return { canonical: pagedPath(wikiPath(lang, meta.id, rel), page), languages };
}

const OG_LOCALE: Record<string, string> = {
	en: 'en_US', de: 'de_DE', es: 'es_ES', 'es-mx': 'es_MX', fr: 'fr_FR', it: 'it_IT', ja: 'ja_JP', ko: 'ko_KR',
	pl: 'pl_PL', 'pt-br': 'pt_BR', ru: 'ru_RU', th: 'th_TH', vi: 'vi_VN', zh: 'zh_CN', 'zh-hant': 'zh_TW',
};

/** Open Graph locale of a language (vi → vi_VN). */
export function ogLocale(lang: string): string {
	return OG_LOCALE[lang] ?? lang.replace('-', '_');
}

const abs = (path: string) => SITE_ORIGIN + path;

/** schema.org BreadcrumbList of site paths, first item first. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: abs(item.path) })),
	};
}

/** schema.org ItemList of the cards on a list page; positions continue across pages, starting at `from`. */
export function itemListJsonLd(items: { name: string; path: string }[], from: number) {
	return {
		'@context': 'https://schema.org',
		'@type': 'ItemList',
		itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: from + i, name: item.name, url: abs(item.path) })),
	};
}
