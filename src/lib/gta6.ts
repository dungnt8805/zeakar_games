/** GTA 6 wiki pages mirrored by `scripts/sync-wiki.py gta6` (gzip JSON per locale, read at build time). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { EXTRA_LOCALES, LOCALES, type ChromeLocale, localizedPath } from '../i18n/ui';
import HEADERS from '../data/gta6/headers.json';

export interface WikiPage {
	title: string;
	description: string;
	image: string | null;
	h1: string;
	html: string;
}

/** Every language the GTA 6 wiki is served in; vi and th are translated from English by the sync step. */
export const GTA6_LOCALES: readonly ChromeLocale[] = [...LOCALES, ...EXTRA_LOCALES];

const DATA_DIR = join(process.cwd(), 'src/data/gta6');
const cache = new Map<ChromeLocale, Record<string, WikiPage>>();

export function g6Pages(lang: ChromeLocale): Record<string, WikiPage> {
	let pages = cache.get(lang);
	if (!pages) {
		try {
			pages = JSON.parse(gunzipSync(readFileSync(join(DATA_DIR, `pages.${lang}.json.gz`))).toString('utf8')) as Record<string, WikiPage>;
		} catch {
			pages = {};
		}
		cache.set(lang, pages);
	}
	return pages;
}

export const g6Path = (lang: ChromeLocale, path = '') => localizedPath(lang, path ? `/gta6/${path}/` : '/gta6/');

/** The wiki's top bar for a locale; locales without their own (until translated) get the English one with localized links. */
export function g6Header(lang: ChromeLocale) {
	const headers = HEADERS as Record<string, string>;
	if (headers[lang]) return headers[lang];
	return (headers.en ?? '').replace(/href="\/gta6\//g, `href="${localizedPath(lang, '/gta6/')}`);
}
