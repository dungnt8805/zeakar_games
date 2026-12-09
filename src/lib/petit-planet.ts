/** Petit Planet wiki pages mirrored by scripts/sync-petit-planet.py (gzip JSON per locale, read at build time). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { type Locale, localizedPath } from '../i18n/ui';
import HEADERS from '../data/petit-planet/headers.json';

export interface PPPage {
	title: string;
	description: string;
	/** Social image under /media/petit-planet/, if the page has one. */
	image: string | null;
	h1: string;
	html: string;
}

const DATA_DIR = join(process.cwd(), 'src/data/petit-planet');
const cache = new Map<Locale, Record<string, PPPage>>();

export function ppPages(lang: Locale): Record<string, PPPage> {
	let pages = cache.get(lang);
	if (!pages) {
		try {
			pages = JSON.parse(gunzipSync(readFileSync(join(DATA_DIR, `pages.${lang}.json.gz`))).toString('utf8')) as Record<string, PPPage>;
		} catch {
			pages = {};
		}
		cache.set(lang, pages);
	}
	return pages;
}

/** Wiki path ('' for the wiki home, e.g. 'fish/anchovy') to the site URL for a locale. */
export const ppPath = (lang: Locale, path = '') => localizedPath(lang, path ? `/petit-planet/${path}/` : '/petit-planet/');

/** The wiki's top bar for a locale (already stripped of its language picker and active states by the sync step). */
export const ppHeader = (lang: Locale) => (HEADERS as Record<string, string>)[lang] ?? (HEADERS as Record<string, string>).en ?? '';

/** Pages with live (D1) parts, built as files; every other wiki page is served from D1 through the shell. */
export const PP_LIVE_PAGES = ['codes', 'greenmarket', 'glenns-goods'];

/** Split a page at the markers the sync step leaves where live (D1) content goes. */
export function ppSegments(html: string) {
	return html.split(/<!--pp:(codes|market)-->/);
}
