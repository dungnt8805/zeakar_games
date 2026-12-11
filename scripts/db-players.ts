// Creates the player and Petit Planet tables (db/players.sql) in Postgres at DATABASE_URL. Idempotent.
//
//   npm run db:players
//   npm run db:players -- --import <dir>   # then load a D1 export of lamian-players (below)
//
// The export is one JSON file per table, <dir>/<table>.json, as written by the one-off command (needs a Cloudflare login;
// wrangler is no longer a dependency):
//
//   for t in players email_codes sessions saves scores pp_codes pp_code_votes pp_code_sources pp_planets \
//     pp_planet_crops pp_planet_goods pp_planet_reports; do
//     npx wrangler@4 d1 execute lamian-players --remote --json --command "SELECT * FROM $t" > d1-export/$t.json
//   done
//
// Rows are inserted in foreign-key order in one transaction; rows that already exist (same key) are left as they are.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postgres from 'postgres';

const root = resolve(import.meta.dirname, '..');
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/postgres', {
	max: 1,
	onnotice: () => {},
	prepare: process.env.DATABASE_PREPARE !== 'false',
});

await sql.unsafe(readFileSync(join(root, 'db', 'players.sql'), 'utf8'));
console.log('Player tables ready (db/players.sql).');

const args = process.argv.slice(2);
if (args.includes('--import')) {
	const dir = resolve(args[args.indexOf('--import') + 1] ?? '');
	const TABLES = ['players', 'email_codes', 'sessions', 'saves', 'scores', 'pp_codes', 'pp_code_votes', 'pp_code_sources', 'pp_planets', 'pp_planet_crops', 'pp_planet_goods', 'pp_planet_reports'];
	/** `wrangler d1 execute --json` prints [{ results: [...] }]. */
	const rowsOf = (table: string): Record<string, unknown>[] => {
		const file = join(dir, `${table}.json`);
		if (!existsSync(file)) throw new Error(`Missing ${file}`);
		const out = JSON.parse(readFileSync(file, 'utf8'));
		return (Array.isArray(out) ? out : [out]).flatMap((r: { results?: Record<string, unknown>[] }) => r.results ?? []);
	};
	await sql.begin(async tx => {
		for (const table of TABLES) {
			const rows = rowsOf(table);
			for (let i = 0; i < rows.length; i += 500) {
				await tx`insert into ${tx(table)} ${tx(rows.slice(i, i + 500))} on conflict do nothing`;
			}
			console.log(`${table}: ${rows.length} rows`);
		}
		// Identity columns continue after the imported ids.
		for (const table of ['scores', 'pp_code_sources']) {
			await tx.unsafe(`select setval(pg_get_serial_sequence('${table}', 'id'), greatest((select max(id) from ${table}), 1))`);
		}
	});
	console.log(`Imported the D1 export in ${dir}.`);
}
await sql.end();
