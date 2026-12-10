// Local Postgres for development: a real Postgres 17 cluster from the embedded-postgres package, data in .pgdata/.
// Matches the default DATABASE_URL (postgres://postgres:postgres@127.0.0.1:5433/postgres). Ctrl-C stops it.
//
//   npm run db:dev
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const databaseDir = join(resolve(import.meta.dirname, '..'), '.pgdata');
const pg = new EmbeddedPostgres({
	databaseDir,
	user: 'postgres',
	password: 'postgres',
	port: Number(process.env.PGPORT ?? 5433),
	persistent: true,
	autoRehydrateSymlinks: true,
	postgresFlags: ['-c', 'max_connections=200'],
	onLog: () => {},
});

if (!existsSync(join(databaseDir, 'PG_VERSION'))) await pg.initialise();
await pg.start();
console.log(`Postgres ready on 127.0.0.1:${process.env.PGPORT ?? 5433} (data in .pgdata/)`);

const stop = async () => {
	await pg.stop();
	process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
