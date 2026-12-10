// Checks a running app against the Astro site's baseline (.cache/baseline.json, see baseline.ts): for every page,
// the SEO head, h1 and <html lang> must match and the visible text must be of similar length.
//
//   node scripts/migration/compare.ts http://localhost:8788 [path-prefix ...]   # e.g. /play/ /vi/play/
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as cheerio from 'cheerio';

const root = resolve(import.meta.dirname, '..', '..');
const [origin, ...prefixes] = process.argv.slice(2);
if (!origin) throw new Error('usage: node scripts/migration/compare.ts <origin> [path-prefix ...]');
type Page = { lang: string | null; title: string | null; description: string | null; canonical: string | null; robots: string | null; alternates: Record<string, string>; ogImage: string | null; h1: string | null; textLength: number };
const { pages } = JSON.parse(readFileSync(join(root, '.cache', 'baseline.json'), 'utf8')) as { pages: Record<string, Page> };
const LANG_PREFIX = /^\/(vi|zh|fr|th|ja|ko|de|es|es-mx|pt-br|it|pl|ru|zh-hant|en)(?=\/)/;
const urls = Object.keys(pages).filter(u => !prefixes.length || prefixes.some(p => u.startsWith(p) || u.replace(LANG_PREFIX, '').startsWith(p)));

const problems: string[] = [];
const sections = new Map<string, { ok: number; bad: number }>();
const section = (url: string) => url.replace(LANG_PREFIX, '').split('/')[1] || '(home)';
const norm = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim();

async function check(url: string) {
	const want = pages[url];
	const issues: string[] = [];
	let res: Response;
	try {
		res = await fetch(origin + url, { redirect: 'manual' });
	} catch (err) {
		issues.push(`fetch failed: ${(err as Error).message}`);
		return issues;
	}
	if (res.status !== 200) return [`status ${res.status}${res.headers.get('location') ? ` → ${res.headers.get('location')}` : ''}`];
	if (!(res.headers.get('content-type') ?? '').includes('html')) return [`content-type ${res.headers.get('content-type')}`];
	const $ = cheerio.load(await res.text());
	const meta = (sel: string) => $(sel).attr('content') ?? null;
	const got = {
		lang: $('html').attr('lang') ?? null,
		title: $('title').first().text() || null,
		description: meta('meta[name="description"]'),
		canonical: $('link[rel="canonical"]').attr('href') ?? null,
		robots: meta('meta[name="robots"]'),
		ogImage: meta('meta[property="og:image"]'),
		h1: $('h1').first().text().replace(/\s+/g, ' ').trim() || null,
	};
	for (const key of ['lang', 'title', 'description', 'canonical', 'robots', 'ogImage', 'h1'] as const) {
		if (norm(got[key]) !== norm(want[key])) issues.push(`${key}: want ${JSON.stringify(want[key])}, got ${JSON.stringify(got[key])}`);
	}
	const alts = Object.fromEntries($('link[rel="alternate"][hreflang]').map((_, el) => [[$(el).attr('hreflang'), $(el).attr('href')]]).get());
	const wantAlts = JSON.stringify(Object.entries(want.alternates).sort());
	const gotAlts = JSON.stringify(Object.entries(alts).sort());
	if (wantAlts !== gotAlts) issues.push(`alternates: want ${wantAlts}, got ${gotAlts}`);
	$('script, style, noscript, template').remove();
	const length = $('body').text().replace(/\s+/g, ' ').trim().length;
	if (want.textLength > 200 && (length < want.textLength * 0.8 || length > want.textLength * 1.25)) issues.push(`text length ${length}, Astro ${want.textLength}`);
	return issues;
}

let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
	while (next < urls.length) {
		const url = urls[next++];
		const issues = await check(url);
		const s = sections.get(section(url)) ?? { ok: 0, bad: 0 };
		if (issues.length) { s.bad++; problems.push(`${url}\n    ${issues.join('\n    ')}`); } else s.ok++;
		sections.set(section(url), s);
	}
}));
for (const [name, s] of [...sections].sort()) console.log(`${s.bad ? '✗' : '✓'} ${name}: ${s.ok} ok, ${s.bad} with differences`);
if (problems.length) console.log(`\n${problems.slice(0, 60).join('\n')}${problems.length > 60 ? `\n… and ${problems.length - 60} more` : ''}`);
console.log(`\n${urls.length} pages checked, ${problems.length} with differences.`);
process.exitCode = problems.length ? 1 : 0;
