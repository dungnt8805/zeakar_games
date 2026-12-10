import type { Store } from './types';

/**
 * The database the wiki reads: Cloudflare D1 (default, binding WIKI_DB) or Postgres with DB_DRIVER=pg and
 * DATABASE_URL. Both hold the same data (scripts/seed-d1.ts, scripts/seed.ts), so switching is a config change.
 */
let store: Promise<Store> | undefined;
export function getStore(): Promise<Store> {
	store ??= process.env.DB_DRIVER === 'pg'
		? import('./pg').then(m => m.pgStore)
		: import('./d1').then(m => m.d1Store);
	return store;
}
