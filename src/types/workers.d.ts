// The Cloudflare Workers types the server code uses. Declared here rather than with `wrangler types`, whose global
// runtime types would replace the DOM ones the browser code (src/site/client, src/site/lib) relies on.

interface D1Meta { changes: number; last_row_id: number; duration: number; [key: string]: unknown }
interface D1Result<T = Record<string, unknown>> { results: T[]; success: boolean; meta: D1Meta }
interface D1PreparedStatement {
	bind(...values: unknown[]): D1PreparedStatement;
	first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
	all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
	run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
	raw<T = unknown[]>(): Promise<T[]>;
}
interface D1Database {
	prepare(query: string): D1PreparedStatement;
	batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
	exec(query: string): Promise<unknown>;
}
interface RateLimit { limit(options: { key: string }): Promise<{ success: boolean }> }
interface ExecutionContext { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void }
interface ScheduledController { readonly scheduledTime: number; readonly cron: string; noRetry(): void }
interface ExportedHandler<Env = unknown> {
	fetch?(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response>;
	scheduled?(controller: ScheduledController, env: Env, ctx: ExecutionContext): void | Promise<void>;
}

declare module 'cloudflare:workers' {
	export const env: Record<string, unknown>;
}

declare module 'virtual:vinext-worker-entry' {
	const handler: ExportedHandler;
	export default handler;
}
