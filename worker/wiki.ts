/**
 * Mirrored wiki pages (Petit Planet, GTA 6) from D1: the page HTML (gzip, split into parts under D1's statement size
 * limit) goes into the shell page the build made for that wiki and locale. Pages built as files (live data, search
 * indexes) are served as they are. Rendered pages are edge-cached for ten minutes.
 */
import { SHELL, SHELL_PATH } from '../src/lib/wiki-shell';
import type { Env } from './index';
import { withMediaOrigin } from '../src/lib/media-origin.mjs';

/** URL prefixes each wiki has besides English (no prefix). */
const WIKI_LANGS: Record<string, string[]> = {
	'petit-planet': ['vi', 'zh', 'fr', 'th', 'ja', 'ko'],
	gta6: ['vi', 'zh', 'fr', 'th', 'ja', 'ko', 'de', 'es', 'es-mx', 'pt-br', 'it', 'pl', 'ru', 'zh-hant'],
};
const WIKI_URL = /^\/(?:([a-z]{2}(?:-[a-z]{2,4})?)\/)?(petit-planet|gta6)(?:\/(.*))?$/;

interface PageRow { part: number; title: string | null; description: string | null; image: string | null; body: ArrayBuffer | number[]; }

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export async function serveWiki(request: Request, env: Env, url: URL, ctx: ExecutionContext): Promise<Response | null> {
	const match = url.pathname.match(WIKI_URL);
	if (!match || (request.method !== 'GET' && request.method !== 'HEAD')) return null;
	const [, prefix, wiki, rest = ''] = match;
	if (prefix && !WIKI_LANGS[wiki].includes(prefix)) return null;
	const path = rest.replace(/\/+$/, '');
	if (path.split('/')[0] === SHELL_PATH) return new Response('Not found', { status: 404 });

	const asset = await env.ASSETS.fetch(request);
	if (asset.status !== 404 || !env.WIKI || !/^[a-z0-9/_.-]*$/i.test(path)) return asset;
	if (!url.pathname.endsWith('/')) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 301);

	const key = new Request(url.origin + url.pathname);
	const cached = await caches.default.match(key);
	if (cached) return cached;

	const lang = prefix ?? 'en';
	let page = await loadPage(env.WIKI, wiki, lang, path);
	const fallback = !page && lang !== 'en';
	if (fallback) page = await loadPage(env.WIKI, wiki, 'en', path);
	if (!page) return asset;
	const found = page;
	const shell = await env.ASSETS.fetch(new Request(`${url.origin}${prefix ? `/${prefix}` : ''}/${wiki}/${SHELL_PATH}/`));
	if (!shell.ok) return asset;

	const own = `/${wiki}/${path ? `${path}/` : ''}`;
	const html = (await shell.text())
		.replaceAll(`/${wiki}/${SHELL_PATH}/`, () => own)
		.replaceAll(SHELL.title, () => escapeHtml(found.title))
		.replaceAll(SHELL.description, () => escapeHtml(found.description))
		.replaceAll(`/media/${wiki}/${SHELL.image}`, () => (found.image ? `/media/${wiki}/${found.image}` : '/media/og-default.jpg'))
		.replace(SHELL.head, () => (fallback ? '<meta name="robots" content="noindex">' : ''))
		.replace(SHELL.content, () => found.html);
	const res = new Response(withMediaOrigin(html, env.MEDIA_ORIGIN), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } });
	ctx.waitUntil(caches.default.put(key, res.clone()));
	return request.method === 'HEAD' ? new Response(null, { headers: res.headers }) : res;
}

async function loadPage(db: D1Database, wiki: string, lang: string, path: string) {
	const { results } = await db.prepare('SELECT part, title, description, image, body FROM pages WHERE wiki = ? AND lang = ? AND path = ? ORDER BY part')
		.bind(wiki, lang, path).all<PageRow>();
	if (!results.length) return null;
	const parts = results.map(row => (row.body instanceof ArrayBuffer ? new Uint8Array(row.body) : Uint8Array.from(row.body)));
	const gzip = new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
	const head = results[0];
	return { title: head.title ?? '', description: head.description ?? '', image: head.image, html: await new Response(gzip).text() };
}
