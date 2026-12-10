import type { Env } from '@/server/api';

// The player and Petit Planet API (src/server/api.ts), with the Worker's bindings from cloudflare:workers.
async function handle(request: Request) {
	const [{ env }, { handleApi }] = await Promise.all([
		import(/* webpackIgnore: true */ /* @vite-ignore */ 'cloudflare:workers'),
		import('@/server/api'),
	]);
	return handleApi(request, env as unknown as Env);
}

export const dynamic = 'force-dynamic';
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
