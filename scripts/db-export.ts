// Writes the whole database at DATABASE_URL as one SQL file that loads into another Postgres (empty or not), in one
// transaction:
//
//   npm run db:dev                     # in another terminal; then
//   npm run db:seed && npm run db:players && npm run db:export      # → release/lamian-db.sql
//   npm run db:export -- path/to/out.sql
//   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f release/lamian-db.sql
//
// The file holds db/schema.sql and db/players.sql (both idempotent), then every wiki row, replacing the wikis already
// there, then every player and Petit Planet row; player rows already in the target (same key) are kept. Rows are read
// as JSON by Postgres itself and loaded back with json_populate_recordset, so jsonb, arrays and bigints round-trip.
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import postgres from 'postgres';

const root = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? join(root, 'release', 'lamian-db.sql'));
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/postgres', {
	max: 1,
	onnotice: () => {},
	prepare: process.env.DATABASE_PREPARE !== 'false',
});

/** Wiki tables in foreign-key order (db/schema.sql); the import replaces their rows. */
const WIKI = ['wikis', 'entity_types', 'entities', 'entity_refs', 'entity_texts', 'type_texts', 'term_sets', 'list_pages', 'search_index', 'url_index'];
/** Player and Petit Planet tables in foreign-key order (db/players.sql, as in scripts/db-players.ts); the import adds to them. */
const PLAYERS = ['players', 'email_codes', 'sessions', 'saves', 'scores', 'pp_codes', 'pp_code_votes', 'pp_code_sources', 'pp_planets', 'pp_planet_crops', 'pp_planet_goods', 'pp_planet_reports'];
/** Tables whose generated ids must continue after the loaded ones. */
const SEQUENCES = ['entities', 'scores', 'pp_code_sources'];
/** Rows per insert statement, at most; a statement also closes once its JSON passes CHUNK_BYTES. */
const CHUNK_ROWS = 1000;
const CHUNK_BYTES = 4 << 20;

mkdirSync(dirname(out), { recursive: true });
const file = createWriteStream(out);
const write = (text: string) => new Promise<void>(ok => (file.write(text) ? ok() : file.once('drain', ok)));

/** A dollar-quoted literal whose tag does not occur in the text. */
function quote(text: string) {
	let tag = 'j';
	while (text.includes(`$${tag}$`)) tag += 'j';
	return `$${tag}$${text}$${tag}$`;
}

async function dump(table: string, conflict: string) {
	const flush = (rows: string[]) => write(`insert into ${table} select * from json_populate_recordset(null::${table}, ${quote(`[${rows.join(',')}]`)})${conflict};\n`);
	let rows: string[] = [];
	let bytes = 0;
	let count = 0;
	// Rows sorted (by their JSON), so the same data always gives the same file.
	const cursor = sql.unsafe(`select row_to_json(t)::text as j from ${table} t order by 1`).cursor(CHUNK_ROWS);
	for await (const batch of cursor) {
		for (const { j } of batch as { j: string }[]) {
			rows.push(j);
			bytes += j.length;
			count++;
			if (rows.length >= CHUNK_ROWS || bytes >= CHUNK_BYTES) {
				await flush(rows);
				rows = [];
				bytes = 0;
			}
		}
	}
	if (rows.length) await flush(rows);
	console.log(`${table}: ${count} rows`);
}

const present = new Set((await sql<{ name: string }[]>`select table_name as name from information_schema.tables where table_schema = 'public'`).map(r => r.name));
const missing = [...WIKI, ...PLAYERS].filter(t => !present.has(t));
if (missing.length) throw new Error(`Missing tables at DATABASE_URL: ${missing.join(', ')} (run npm run db:seed and npm run db:players first)`);

await write(`-- lamian.dev database: schema, wikis, players and Petit Planet (scripts/db-export.ts).\n`);
await write(`set client_encoding = 'UTF8';\nset standard_conforming_strings = on;\nbegin;\n\n`);
await write(`-- db/schema.sql\n${readFileSync(join(root, 'db', 'schema.sql'), 'utf8')}\n`);
await write(`-- db/players.sql\n${readFileSync(join(root, 'db', 'players.sql'), 'utf8')}\n`);
await write(`-- The wikis: replaced.\ntruncate ${WIKI.join(', ')};\n`);
for (const table of WIKI) await dump(table, '');
await write(`\n-- Players and Petit Planet: rows already there are kept.\n`);
for (const table of PLAYERS) await dump(table, ' on conflict do nothing');
for (const table of SEQUENCES) {
	await write(`select setval(pg_get_serial_sequence('${table}', 'id'), greatest((select max(id) from ${table}), 1));\n`);
}
await write(`\ncommit;\nanalyze;\n`);
await new Promise<void>(ok => file.end(ok));
await sql.end();
console.log(`Wrote ${out}.`);
