// Checks data/<wiki> against docs/DATA.md: schema, refs, labels and blocks.
//
//   npx tsx scripts/validate-data.ts gta6 [--lang en]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

/** A text entry of texts/<lang>/<type>.json or _types.json (docs/DATA.md). */
type TextJson = { name: string; title?: string; description?: string | null; summary?: string | null; h1?: string | null; fields?: Record<string, string>; body?: unknown[]; intro?: unknown[] };

const wiki = process.argv[2];
if (!wiki) throw new Error('usage: tsx scripts/validate-data.ts <wiki> [--lang <lang>]');
const onlyLang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : null;
const root = resolve(import.meta.dirname, '..');
const dir = join(root, 'data', wiki);
const site = resolve(root, '..', 'src', 'data', wiki);

type Field = { key: string; kind: string; to?: string; of?: Field[]; unit?: string };
type TypeSchema = { path: string; card?: string[]; filters?: string[]; sort?: string; group?: string; fields: Field[] };
type Entity = { slug: string; image: string | null; sort?: number; attrs: Record<string, unknown> };

const errors: string[] = [];
const warnings: string[] = [];
const err = (m: string) => { if (errors.length < 400) errors.push(m); };
const warn = (m: string) => { if (warnings.length < 200) warnings.push(m); };
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const fileOf = (type: string) => type.replaceAll('/', '~') + '.json';

const meta = read(join(dir, 'wiki.json'));
const types: Record<string, TypeSchema> = { page: { path: '', fields: [] }, ...meta.types };
const langs: string[] = meta.langs;
const entities = new Map<string, Map<string, Entity>>();
for (const type of Object.keys(types)) {
	const path = join(dir, 'entities', fileOf(type));
	if (!existsSync(path)) { if (type !== 'page') err(`entities/${fileOf(type)} missing`); entities.set(type, new Map()); continue; }
	const list: Entity[] = read(path);
	entities.set(type, new Map(list.map(e => [e.slug, e])));
	if (entities.get(type)!.size !== list.length) err(`${type}: duplicate slugs`);
}
for (const f of existsSync(join(dir, 'entities')) ? readdirSync(join(dir, 'entities')) : []) {
	const type = f.replace(/\.json$/, '').replaceAll('~', '/');
	if (!types[type]) err(`entities/${f}: type ${type} not in wiki.json`);
}

const refOk = (ref: unknown, to?: string): boolean => {
	if (typeof ref !== 'string') return false;
	const i = ref.lastIndexOf('/');
	const type = ref.slice(0, i);
	const slug = ref.slice(i + 1);
	if (!types[type]) return false;
	if (to && type !== to) return false;
	return slug === '' || entities.get(type)!.has(slug);
};

const usedTerms = new Set<string>();
const fieldLabels = new Set<string>();
function checkValue(where: string, field: Field, value: unknown, termPrefix: string) {
	switch (field.kind) {
		case 'text': err(`${where}: text field ${field.key} belongs in texts fields, not attrs`); break;
		case 'number': case 'money': if (typeof value !== 'number') err(`${where}: ${field.key} must be a number`); break;
		case 'bool': if (typeof value !== 'boolean') err(`${where}: ${field.key} must be a boolean`); break;
		case 'image': if (typeof value !== 'string') err(`${where}: ${field.key} must be a path`); break;
		case 'term':
			if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(value)) err(`${where}: ${field.key} term ${JSON.stringify(value)} not kebab-case`);
			else usedTerms.add(`v.${termPrefix}.${value}`);
			break;
		case 'terms':
			if (!Array.isArray(value)) { err(`${where}: ${field.key} must be an array`); break; }
			for (const v of value) checkValue(where, { ...field, kind: 'term' }, v, termPrefix);
			break;
		case 'ref': if (!refOk(value, field.to)) err(`${where}: ${field.key} ref ${JSON.stringify(value)} does not resolve`); break;
		case 'refs':
			if (!Array.isArray(value)) { err(`${where}: ${field.key} must be an array`); break; }
			for (const v of value) if (!refOk(v, field.to)) err(`${where}: ${field.key} ref ${JSON.stringify(v)} does not resolve`);
			break;
		case 'list':
			if (!Array.isArray(value)) { err(`${where}: ${field.key} must be an array`); break; }
			for (const row of value) {
				if (!row || typeof row !== 'object') { err(`${where}: ${field.key} rows must be objects`); continue; }
				for (const [k, v] of Object.entries(row)) {
					const sub = field.of?.find(s => s.key === k);
					if (!sub) err(`${where}: ${field.key}.${k} not declared`);
					else checkValue(where, sub, v, `${termPrefix}.${k}`);
				}
			}
			break;
		default: err(`${where}: ${field.key} has unknown kind ${field.kind}`);
	}
}

for (const [type, schema] of Object.entries(types)) {
	const keys = new Set(schema.fields.map(f => f.key));
	for (const k of [...(schema.card ?? []), ...(schema.filters ?? []), ...(schema.group ? [schema.group] : [])])
		if (!keys.has(k)) err(`wiki.json ${type}: card/filter/group field ${k} not declared`);
	for (const f of schema.fields) fieldLabels.add(`${type}\u0000${f.key}`);
	for (const e of entities.get(type)!.values()) {
		if (!/^[a-z0-9][a-z0-9-]*$/.test(e.slug) && !(type === 'page' && /^[a-z0-9][a-z0-9/-]*$/.test(e.slug))) err(`${type}/${e.slug}: bad slug`);
		for (const [k, v] of Object.entries(e.attrs ?? {})) {
			const field = schema.fields.find(f => f.key === k);
			if (!field) err(`${type}/${e.slug}: attr ${k} not declared in wiki.json`);
			else checkValue(`${type}/${e.slug}`, field, v, k);
		}
	}
}

const HTML = /<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i;
function checkInline(where: string, c: unknown) {
	if (!Array.isArray(c)) { err(`${where}: inline content must be an array`); return; }
	for (const n of c) {
		if (typeof n === 'string') { if (HTML.test(n)) err(`${where}: HTML in text ${JSON.stringify(n.slice(0, 80))}`); continue; }
		if (!n || typeof n !== 'object') { err(`${where}: bad inline ${JSON.stringify(n)}`); continue; }
		if ('ref' in n) { if (!refOk(n.ref)) err(`${where}: ref ${JSON.stringify(n.ref)} does not resolve`); checkInline(where, n.c); }
		else if ('href' in n) { if (!/^https?:\/\//.test(n.href)) err(`${where}: href ${n.href} is not absolute`); checkInline(where, n.c); }
		else if ('b' in n) checkInline(where, n.b);
		else if ('i' in n) checkInline(where, n.i);
		else err(`${where}: bad inline ${JSON.stringify(n).slice(0, 80)}`);
	}
}
function checkBlocks(where: string, blocks: unknown) {
	if (blocks === undefined) return;
	if (!Array.isArray(blocks)) { err(`${where}: blocks must be an array`); return; }
	for (const b of blocks) {
		switch (b?.t) {
			case 'h2': case 'h3': case 'h4': case 'p': case 'quote': case 'note': checkInline(where, b.c); break;
			case 'ul': case 'ol': case 'steps': (b.items ?? err(`${where}: ${b.t} without items`))?.forEach((i: unknown) => checkInline(where, i)); break;
			case 'table': b.head?.forEach((c: unknown) => checkInline(where, c)); b.rows?.forEach((r: unknown[]) => r.forEach(c => checkInline(where, c))); break;
			case 'img': if (typeof b.src !== 'string') err(`${where}: img without src`); if (b.caption) checkInline(where, b.caption); break;
			case 'cards': for (const r of b.refs ?? []) if (!refOk(r)) err(`${where}: cards ref ${r} does not resolve`); if (b.title) checkInline(where, b.title); break;
			case 'video': if (typeof b.youtube !== 'string') err(`${where}: video without youtube id`); break;
			default: err(`${where}: unknown block ${JSON.stringify(b).slice(0, 80)}`);
		}
	}
}

const urlOf = (type: string, slug: string) => {
	if (type === 'page') return slug === 'home' ? '' : slug;
	return [types[type].path, slug].filter(Boolean).join('/');
};

for (const lang of langs) {
	if (onlyLang && lang !== onlyLang) continue;
	const tdir = join(dir, 'texts', lang);
	const terms: Record<string, string> = existsSync(join(dir, 'terms', `${lang}.json`)) ? read(join(dir, 'terms', `${lang}.json`)) : {};
	const urls = new Set<string>();
	const typeTexts = existsSync(join(tdir, '_types.json')) ? read(join(tdir, '_types.json')) : {};
	for (const [type, schema] of Object.entries(types)) {
		if (type !== 'page') {
			if (typeTexts[type]) { urls.add(schema.path); checkBlocks(`${lang} _types ${type}`, typeTexts[type].intro); }
			else if (lang === 'en') err(`en: _types.json has no ${type}`);
		}
		const path = join(tdir, fileOf(type));
		const texts: Record<string, TextJson> = existsSync(path) ? read(path) : {};
		for (const [slug, t] of Object.entries(texts)) {
			const where = `${lang} ${type}/${slug}`;
			if (!entities.get(type)!.has(slug)) { err(`${where}: text without entity`); continue; }
			if (!t.name || !t.title) err(`${where}: missing name or title`);
			for (const k of ['name', 'title', 'description', 'summary'] as const) if (t[k] && HTML.test(t[k])) err(`${where}: HTML in ${k}`);
			for (const k of Object.keys(t.fields ?? {})) if (!types[type].fields.some(f => f.key === k && f.kind === 'text')) err(`${where}: fields.${k} is not a text field`);
			checkBlocks(where, t.body);
			urls.add(urlOf(type, slug));
		}
		if (lang === 'en') for (const slug of entities.get(type)!.keys()) if (!texts[slug]) err(`en ${type}/${slug}: no English text`);
	}
	if (lang === 'en') {
		for (const type of Object.keys(meta.types)) if (!terms[`t.${type}`]) err(`en terms: t.${type} missing`);
		for (const key of usedTerms) if (!terms[key]) err(`en terms: ${key} missing`);
		for (const k of fieldLabels) {
			const [type, field] = k.split('\u0000');
			if (!terms[`f.${type}.${field}`] && !terms[`f.${field}`]) err(`en terms: f.${type}.${field} (or f.${field}) missing`);
		}
	} else {
		const missing = [...usedTerms].filter(k => !terms[k]).length;
		if (missing) warn(`${lang} terms: ${missing} of ${usedTerms.size} value labels missing`);
	}
	const pagesFile = join(site, `pages.${lang}.json.gz`);
	if (existsSync(pagesFile)) {
		const sitePaths = Object.keys(JSON.parse(gunzipSync(readFileSync(pagesFile)).toString())).map(p => p.replace(/^\/|\/$/g, ''));
		const missing = sitePaths.filter(p => !urls.has(p));
		const extra = [...urls].filter(u => !sitePaths.includes(u));
		const report = `${lang}: ${urls.size} URLs from data, ${sitePaths.length} on the site, ${missing.length} not covered`;
		(lang === 'en' && missing.length ? err : console.log)(report + (missing.length ? ` (e.g. ${missing.slice(0, 8).join(', ')})` : ''));
		if (extra.length) warn(`${lang}: ${extra.length} URLs not on the current site (e.g. ${extra.slice(0, 5).join(', ')})`);
	}
}

for (const w of warnings) console.log('warn:', w);
for (const e of errors) console.log('ERROR:', e);
console.log(errors.length ? `${errors.length}${errors.length >= 400 ? '+' : ''} errors` : 'OK');
process.exitCode = errors.length ? 1 : 0;
