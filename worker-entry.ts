// The Worker's entry: vinext's request handler, plus the www redirect and the cron trigger (wrangler.jsonc).
import vinext from 'vinext/server/fetch-handler';
import type { Env } from './src/server/api';

export * from 'vinext/server/fetch-handler';

// The GTA 6 and Petit Planet wikis are switched off: their pages, search index, sitemaps and the Petit Planet API
// answer 404 here, before the app runs, so they read nothing from D1.
const WIKIS_OFF = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?(?:gta6|petit-planet)(?:\/|$)|^\/wiki-index\/|^\/sitemap\/(?:gta6|petit-planet)\.|^\/sitemap-(?:gta6|petit-planet)\.xml$|^\/api\/pp\//;

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext) {
		const url = new URL(request.url);
		if (WIKIS_OFF.test(url.pathname)) {
			return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
		}
		if (url.hostname === 'www.lamian.dev') {
			url.hostname = 'lamian.dev';
			return Response.redirect(url.href, 301);
		}
		// Static folders with an index.html (the playable games): the assets binding serves exact paths only.
		if (url.pathname.startsWith('/playable/') && !url.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(url.pathname)) {
			url.pathname += '/';
			return Response.redirect(url.href, 308);
		}
		if (url.pathname.startsWith('/playable/') && url.pathname.endsWith('/')) {
			const page = await env.ASSETS.fetch(new Request(new URL(`${url.pathname}index.html`, url), request));
			if (page.ok) return page;
		}
		return vinext.fetch!(request, env as never, ctx);
	},
	// The Petit Planet code bot is off along with the wikis.
	async scheduled() {},
} satisfies ExportedHandler<Env>;
