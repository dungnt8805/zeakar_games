// The Worker's entry: vinext's request handler, plus the www redirect and the cron trigger (wrangler.jsonc).
import vinext from 'vinext/server/fetch-handler';
import { runScheduled, type Env } from './src/server/api';

export * from 'vinext/server/fetch-handler';

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext) {
		const url = new URL(request.url);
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
	async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
		ctx.waitUntil(runScheduled(env));
	},
} satisfies ExportedHandler<Env>;
