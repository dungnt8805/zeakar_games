import type { Metadata } from 'next';
import { HTML_LANG, LOCALES, localizedPath, type ChromeLocale } from './i18n/ui';

// The <head> Layout.astro produced, as a Next Metadata object (see docs/MIGRATION.md).

export const SITE = 'https://lamian.dev';
const OG_LOCALE: Record<ChromeLocale, string> = {
	en: 'en_US', vi: 'vi_VN', zh: 'zh_CN', fr: 'fr_FR', th: 'th_TH', ja: 'ja_JP', ko: 'ko_KR',
	de: 'de_DE', es: 'es_ES', 'es-mx': 'es_MX', 'pt-br': 'pt_BR', it: 'it_IT', pl: 'pl_PL', ru: 'ru_RU', 'zh-hant': 'zh_TW',
};
export const DEFAULT_TITLE = 'Milaan (Lamian Games) | Google Play Mobile Game Developer';
export const DEFAULT_DESCRIPTION = 'Milaan (Lamian Games) - Mobile game developer on Google Play.';

export interface SiteMeta {
	lang: ChromeLocale;
	/** The page's path without its language prefix, with a trailing slash ("/" for the home page). */
	path: string;
	title?: string;
	description?: string;
	/** Site-relative or absolute; defaults to the studio card. */
	image?: string;
	type?: 'website' | 'article';
	/** Languages this page exists in, for hreflang (default: the site's seven). */
	locales?: readonly ChromeLocale[];
	robots?: Metadata['robots'];
}

export function siteMetadata({ lang, path, title = DEFAULT_TITLE, description = DEFAULT_DESCRIPTION, image = '/media/og-default.jpg', type = 'website', locales = LOCALES, robots }: SiteMeta): Metadata {
	const canonical = new URL(localizedPath(lang, path), SITE).href;
	const languages: Record<string, string> = {};
	for (const locale of locales) languages[HTML_LANG[locale]] = new URL(localizedPath(locale, path), SITE).href;
	languages['x-default'] = new URL(path, SITE).href;
	return {
		metadataBase: new URL(SITE),
		title,
		description,
		alternates: { canonical, languages },
		openGraph: {
			type,
			siteName: 'Milaan Games',
			url: canonical,
			title,
			description,
			images: [new URL(image, SITE).href],
			locale: OG_LOCALE[lang],
			alternateLocale: locales.filter(l => l !== lang).map(l => OG_LOCALE[l]),
		},
		twitter: { card: 'summary_large_image' },
		robots,
	};
}
