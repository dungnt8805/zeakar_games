import { db } from './db';
import type { Env, RateLimit } from './api';

// The API's environment from process.env (README lists the variables), built once per server process.

/** At most `limit` calls per key in each `period` seconds, counted in this process (the site runs as one server). */
function rateLimit(limit: number, period: number): RateLimit {
	const windows = new Map<string, { start: number; count: number }>();
	return {
		async limit({ key }) {
			const now = Date.now();
			let w = windows.get(key);
			if (!w || now - w.start >= period * 1000) {
				if (windows.size > 10_000) windows.clear();
				windows.set(key, w = { start: now, count: 0 });
			}
			return { success: ++w.count <= limit };
		},
	};
}

let env: Env | undefined;
export function getEnv(): Env {
	const e = process.env;
	env ??= {
		DB: db,
		MEDIA_ORIGIN: e.MEDIA_ORIGIN ?? 'https://media.lamian.dev',
		AUTH_LIMIT: rateLimit(20, 60),
		MAILJET_API_KEY: e.MAILJET_API_KEY,
		MAILJET_SECRET_KEY: e.MAILJET_SECRET_KEY,
		MAIL_FROM_EMAIL: e.MAIL_FROM_EMAIL ?? 'no-reply@lamian.dev',
		MAIL_FROM_NAME: e.MAIL_FROM_NAME ?? 'Lamian',
		ADMIN_EMAILS: e.ADMIN_EMAILS,
		ANTHROPIC_API_KEY: e.ANTHROPIC_API_KEY,
	};
	return env;
}
