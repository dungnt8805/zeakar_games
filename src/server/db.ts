import postgres from 'postgres';

// The player and Petit Planet tables (db/players.sql) in Postgres at DATABASE_URL, behind the small prepared-statement
// interface the API was written against on D1: prepare(sql).bind(...).first/all/run, and batch() in one transaction.
// Statements use `?` (or `?1` for a repeated parameter) placeholders. Epoch-millisecond columns are bigint, read back
// as numbers.

export interface DbResult<T> { results: T[]; meta: { changes: number } }
export interface Statement {
	bind(...values: unknown[]): Statement;
	first<T = Record<string, unknown>>(): Promise<T | null>;
	all<T = Record<string, unknown>>(): Promise<DbResult<T>>;
	run(): Promise<DbResult<never>>;
}
export interface Db {
	prepare(query: string): Statement;
	batch(statements: Statement[]): Promise<void>;
}

let pool: postgres.Sql | undefined;
const sql = () =>
	(pool ??= postgres(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/postgres', {
		max: 5,
		idle_timeout: 30,
		prepare: process.env.DATABASE_PREPARE !== 'false',
		// bigint (epoch ms, COUNT(*)) as a JS number: every value fits in 2^53.
		types: { bigint: { to: 20, from: [20], serialize: (n: number) => String(n), parse: (s: string) => Number(s) } },
		onnotice: () => {},
	}));

/** `?` placeholders in order, or `?N` for parameter N, as Postgres `$N`. */
function placeholders(query: string) {
	let next = 0;
	return query.replace(/\?(\d+)?/g, (_, n: string | undefined) => `$${n ?? ++next}`);
}

type Runner = postgres.Sql | postgres.TransactionSql;

class PgStatement implements Statement {
	constructor(readonly query: string, readonly values: unknown[] = []) {}
	bind(...values: unknown[]) {
		return new PgStatement(this.query, values);
	}
	exec(db: Runner = sql()) {
		return db.unsafe(placeholders(this.query), this.values as postgres.ParameterOrJSON<never>[]);
	}
	async first<T>() {
		return ((await this.exec())[0] as T | undefined) ?? null;
	}
	async all<T>() {
		const rows = await this.exec();
		return { results: [...rows] as T[], meta: { changes: rows.count } };
	}
	async run() {
		return { results: [], meta: { changes: (await this.exec()).count } };
	}
}

export const db: Db = {
	prepare: query => new PgStatement(query),
	async batch(statements) {
		await sql().begin(async tx => {
			for (const s of statements) await (s as PgStatement).exec(tx);
		});
	},
};
