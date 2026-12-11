import type { Store } from './types';

/**
 * The database the wiki reads: Postgres (db/schema.sql, loaded by scripts/seed.ts) at DATABASE_URL. Loaded lazily, so
 * only the wiki routes pull in the driver.
 */
let store: Promise<Store> | undefined;
export function getStore(): Promise<Store> {
	store ??= import('./pg').then(m => m.pgStore);
	return store;
}
