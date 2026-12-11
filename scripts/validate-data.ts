// Checks data/<wiki> against docs/DATA.md: JSON format, schema, sort, refs, URLs, labels, blocks and SEO texts.
//
//   node scripts/validate-data.ts [wiki ...] [--lang L] [--verbose] [--strict]
//
// No wiki validates every data/*/wiki.json. --lang limits the per-language checks to L (English is still read as the
// reference). Each check prints at most 50 lines (all with --verbose); warnings print per-language counts (their
// lines with --verbose). Exit code 1 when any wiki has an error; --strict counts warnings as errors.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

type Field = { key: string; kind: string; to?: string; of?: Field[]; unit?: string; format?: string; notes?: string; hidden?: boolean };
type TypeSchema = { path: string; card?: string[]; filters?: string[]; sort?: string; group?: string; lists?: { type: string; field: string }; fields: Field[] };
type Entity = { slug: string; image?: string | null; sort?: number; attrs?: Record<string, unknown> };
/** A text entry of texts/<lang>/<type>.json or _types.json (docs/DATA.md). */
type TextJson = { name?: string; title?: string; description?: string | null; summary?: string | null; h1?: string | null; fields?: Record<string, unknown>; body?: unknown; intro?: unknown };
type Block = { t?: unknown; c?: unknown; id?: unknown; items?: unknown; head?: unknown; rows?: unknown; src?: unknown; caption?: unknown; refs?: unknown; title?: unknown; youtube?: unknown };

const args = process.argv.slice(2);
const usage = 'usage: node scripts/validate-data.ts [wiki ...] [--lang L] [--verbose] [--strict]';
let onlyLang: string | null = null;
let verbose = false;
let strict = false;
const wikiArgs: string[] = [];
for (let i = 0; i < args.length; i++) {
	const a = args[i];
	if (a === '--lang') onlyLang = args[++i] ?? null;
	else if (a.startsWith('--lang=')) onlyLang = a.slice(7);
	else if (a === '--verbose' || a === '-v') verbose = true;
	else if (a === '--strict') strict = true;
	else if (a.startsWith('-')) { console.error(`unknown option ${a}\n${usage}`); process.exit(2); }
	else wikiArgs.push(a);
}
if (args.includes('--lang') && !onlyLang) { console.error(usage); process.exit(2); }

const root = resolve(import.meta.dirname, '..');
const dataDir = join(root, 'data');
const wikis = wikiArgs.length ? wikiArgs : readdirSync(dataDir).filter(d => existsSync(join(dataDir, d, 'wiki.json'))).sort();
const MAX_LINES = 50;

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const PAGE_SLUG = /^[a-z0-9][a-z0-9/-]*$/;
const HTML = /<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i;
const BLOCK_KEYS = new Set(['t', 'c', 'id', 'items', 'head', 'rows', 'src', 'alt', 'caption', 'refs', 'title', 'tone', 'youtube']);
const TEXT_KEYS = new Set(['name', 'title', 'description', 'summary', 'fields', 'body']);
const TYPE_TEXT_KEYS = new Set(['name', 'title', 'description', 'h1', 'intro']);
const ENTITY_KEYS = new Set(['slug', 'image', 'sort', 'attrs']);
// Scripts without spaces between words get the shorter meta description range.
const CJK = new Set(['ja', 'ko', 'zh', 'zh-hant', 'th']);
// Lengths count what a reader sees: a Thai syllable with its vowel and tone marks, or an emoji, is one character.
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const graphemes = (text: string) => [...segmenter.segment(text)].length;
// /\b(\w+) \1\b/i with Unicode letters, so Vietnamese diacritics do not split words.
const REPEATED = /(?<![\p{L}\p{N}])([\p{L}\p{N}]+) \1(?![\p{L}\p{N}])/iu;

const fileOf = (type: string) => type.replaceAll('/', '~') + '.json';
const unitKey = (unit: string) => `u.${unit.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const short = (v: unknown) => JSON.stringify(v)?.slice(0, 80);

/** Issues of one wiki, grouped by check. A check is an error or a warning, never both. */
class Report {
	checks = new Map<string, { level: 'error' | 'warn'; items: { lang: string | null; msg: string }[] }>();
	add(level: 'error' | 'warn', check: string, msg: string, lang: string | null = null) {
		const key = `${level}:${check}`;
		if (!this.checks.has(key)) this.checks.set(key, { level, items: [] });
		this.checks.get(key)!.items.push({ lang, msg: lang ? `${lang} ${msg}` : msg });
	}
	err = (check: string, msg: string, lang?: string | null) => this.add('error', check, msg, lang);
	warn = (check: string, msg: string, lang?: string | null) => this.add('warn', check, msg, lang);
}

function validate(wiki: string, rep: Report) {
	const { err, warn } = rep;
	const dir = join(dataDir, wiki);
	const mediaDir = join(root, 'public', 'media', wiki);
	const haveMedia = existsSync(mediaDir);

	/** Parses a data file; entity, text and terms files must also be byte-identical to their canonical JSON. */
	const read = <T>(path: string, fallback: T, canonical = true): T => {
		const rel = path.slice(dir.length + 1);
		let raw: string;
		let v: T;
		try { raw = readFileSync(path, 'utf8'); v = JSON.parse(raw); } catch (e) { err('json', `${rel}: ${(e as Error).message}`); return fallback; }
		if (canonical && raw !== JSON.stringify(v, null, 2) + '\n') err('json-format', `${rel}: not JSON.stringify(v, null, 2) + '\\n' (2-space indent, UTF-8 without escapes, final newline)`);
		return v;
	};

	const meta = read<{ id: string; name: string; langs: string[]; home?: { featured?: string[] }; types: Record<string, TypeSchema> }>(join(dir, 'wiki.json'), { id: wiki, name: wiki, langs: [], types: {} }, false);
	if (meta.id !== wiki) err('schema', `wiki.json: id ${JSON.stringify(meta.id)} is not the folder name ${wiki}`);
	const types: Record<string, TypeSchema> = { page: { path: '', fields: [] }, ...meta.types };
	const langs: string[] = meta.langs ?? [];
	if (langs[0] !== 'en') err('schema', `wiki.json: langs must start with en`);
	if (onlyLang && !langs.includes(onlyLang)) err('schema', `--lang ${onlyLang} is not one of the wiki's langs (${langs.join(', ')})`);
	const doLang = (lang: string) => !onlyLang || lang === onlyLang;
	const hubTypes = Object.keys(meta.types).filter(t => t !== 'page' && !types[t].lists);

	// ---- entities: files, order, slugs ----
	const entities = new Map<string, Map<string, Entity>>();
	let entityCount = 0;
	for (const type of Object.keys(types)) {
		const path = join(dir, 'entities', fileOf(type));
		entities.set(type, new Map());
		if (!existsSync(path)) { if (type !== 'page') err('files', `entities/${fileOf(type)} missing for type ${type}`); continue; }
		const list = read<Entity[]>(path, []);
		if (!Array.isArray(list)) { err('json', `entities/${fileOf(type)}: not an array`); continue; }
		const seen = new Map<string, number>();
		for (const e of list) {
			if (!isObj(e) || typeof e.slug !== 'string') { err('entity', `entities/${fileOf(type)}: entry without slug ${short(e)}`); continue; }
			seen.set(e.slug, (seen.get(e.slug) ?? 0) + 1);
			entities.get(type)!.set(e.slug, e);
			for (const k of Object.keys(e)) if (!ENTITY_KEYS.has(k)) err('entity', `${type}/${e.slug}: unknown key ${k}`);
		}
		entityCount += entities.get(type)!.size;
		for (const [slug, n] of seen) if (n > 1) err('duplicate-slug', `${type}/${slug}: slug appears ${n} times`);
		const sorted = [...list].filter(isObj).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
		const bad = sorted.findIndex((e, i) => e !== list[i]);
		if (bad >= 0) err('entity-order', `entities/${fileOf(type)}: not sorted by (sort ?? 0, slug); first out of place at #${bad}: ${list[bad]?.slug} (sort ${list[bad]?.sort ?? 0})`);
	}
	if (existsSync(join(dir, 'entities')))
		for (const f of readdirSync(join(dir, 'entities'))) {
			const type = f.replace(/\.json$/, '').replaceAll('~', '/');
			if (!types[type]) err('files', `entities/${f}: type ${type} not in wiki.json`);
		}

	const refOk = (ref: unknown, to?: string): boolean => {
		if (typeof ref !== 'string' || !ref.includes('/')) return false;
		const i = ref.lastIndexOf('/');
		const type = ref.slice(0, i);
		const slug = ref.slice(i + 1);
		if (!types[type]) return false;
		if (to && type !== to) return false;
		return slug === '' || entities.get(type)!.has(slug);
	};

	// ---- images: /media/<wiki>/… (present under public/media/<wiki> when that folder exists) or https:// ----
	const imageSeen = new Map<string, boolean>();
	const checkImage = (where: string, src: unknown) => {
		if (typeof src !== 'string' || !src) { err('image', `${where}: image path ${short(src)} is not a string`); return; }
		if (src.startsWith('https://')) return;
		if (!src.startsWith(`/media/${wiki}/`)) { err('image', `${where}: ${src} is outside /media/${wiki}/`); return; }
		if (!haveMedia) return;
		const file = src.split('?')[0];
		if (!imageSeen.has(file)) imageSeen.set(file, existsSync(join(root, 'public', file)));
		if (!imageSeen.get(file)) err('image', `${where}: ${src} not found in public/`);
	};

	// ---- schema ----
	/** Every field path of a type: "key" and "list.sub" (recursively), with its field. */
	const fieldPaths = (fields: Field[], pre = ''): [string, Field][] =>
		fields.flatMap(f => [[pre + f.key, f] as [string, Field], ...(f.kind === 'list' ? fieldPaths(f.of ?? [], `${pre}${f.key}.`) : [])]);
	const units = new Set<string>();
	for (const [type, schema] of Object.entries(meta.types)) {
		if (!Array.isArray(schema.fields)) { err('schema', `wiki.json ${type}: fields must be an array`); schema.fields = []; continue; }
		if (typeof schema.path !== 'string') err('schema', `wiki.json ${type}: path missing`);
		else if (type !== 'page' && schema.path.split('/').includes('page')) err('reserved-slug', `wiki.json ${type}: path ${schema.path} has the reserved segment 'page' (pagination URLs)`);
		const keys = new Map<string, Field>();
		for (const f of schema.fields) {
			if (keys.has(f.key)) err('schema', `wiki.json ${type}: field ${f.key} declared twice`);
			keys.set(f.key, f);
		}
		for (const k of [...(schema.card ?? []), ...(schema.filters ?? []), ...(schema.group ? [schema.group] : [])])
			if (!keys.has(k)) err('schema', `wiki.json ${type}: card/filter/group field ${k} not declared`);
		const sort = schema.sort;
		if (sort !== undefined && sort !== 'name' && sort !== 'sort' && !['number', 'money'].includes(keys.get(sort)?.kind ?? ''))
			err('schema-sort', `wiki.json ${type}: sort ${JSON.stringify(sort)} is not 'name', 'sort' or a declared number/money field`);
		if (schema.lists) {
			const { type: lt, field: lf } = schema.lists;
			const f = types[lt]?.fields.find(x => x.key === lf);
			if (!types[lt]) err('schema', `wiki.json ${type}: lists.type ${lt} is not a type`);
			else if (!f || (f.kind !== 'ref' && f.kind !== 'refs')) err('schema', `wiki.json ${type}: lists.field ${lt}.${lf} is not a ref/refs field`);
			else if (f.to !== type) err('schema', `wiki.json ${type}: lists.field ${lt}.${lf} has to=${JSON.stringify(f.to)}, expected ${type}`);
		}
		for (const [path, f] of fieldPaths(schema.fields)) {
			if (f.kind === 'ref' || f.kind === 'refs') {
				if (!f.to) warn('ref-without-to', `wiki.json ${type}.${path}: ${f.kind} field without "to" (polymorphic)`);
				else if (!types[f.to]) err('schema', `wiki.json ${type}.${path}: to ${f.to} is not a type`);
			}
			if (f.notes && !schema.fields.some(g => g.key === f.notes && g.kind === 'text')) err('schema', `wiki.json ${type}.${path}: notes ${f.notes} is not a text field`);
			if (f.unit && f.unit !== '$' && f.unit !== '%') units.add(f.unit);
		}
	}
	for (const t of meta.home?.featured ?? []) if (!types[t] || t === 'page') err('schema', `wiki.json home.featured: ${t} is not a type`);

	// ---- entity values ----
	const usedTerms = new Set<string>();
	const usedFields = new Set<string>();
	function checkValue(where: string, field: Field, value: unknown, path: string) {
		switch (field.kind) {
			case 'text': err('value', `${where}: text field ${path} belongs in texts fields, not attrs`); break;
			case 'number': case 'money':
				if (typeof value !== 'number') err('value', `${where}: ${path} must be a number, got ${short(value)}`);
				else if (field.format === 'date') {
					const y = Math.floor(value / 10000), m = Math.floor(value / 100) % 100, d = value % 100;
					const date = new Date(Date.UTC(y, m - 1, d));
					if (!Number.isInteger(value) || y < 1900 || y > 2200 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) err('value', `${where}: ${path} ${value} is not a real YYYYMMDD date`);
				}
				break;
			case 'bool': if (typeof value !== 'boolean') err('value', `${where}: ${path} must be a boolean`); break;
			case 'image': checkImage(`${where}: ${path}`, value); break;
			case 'term':
				if (typeof value !== 'string' || !SLUG.test(value)) err('value', `${where}: ${path} term ${short(value)} not kebab-case`);
				else usedTerms.add(`v.${path}.${value}`);
				break;
			case 'terms':
				if (!Array.isArray(value)) { err('value', `${where}: ${path} must be an array`); break; }
				for (const v of value) checkValue(where, { ...field, kind: 'term' }, v, path);
				break;
			case 'ref':
				if (!refOk(value, field.to)) err('ref', `${where}: ${path} ref ${short(value)} does not resolve${field.to ? ` to a ${field.to}` : ''}`);
				else if ((value as string).endsWith('/')) err('ref', `${where}: ${path} ref ${value} points at a hub, not an entity`);
				break;
			case 'refs':
				if (!Array.isArray(value)) { err('value', `${where}: ${path} must be an array`); break; }
				for (const v of value) checkValue(where, { ...field, kind: 'ref' }, v, path);
				break;
			case 'list':
				if (!Array.isArray(value)) { err('value', `${where}: ${path} must be an array`); break; }
				for (const row of value) {
					if (!isObj(row)) { err('value', `${where}: ${path} rows must be objects`); continue; }
					for (const [k, v] of Object.entries(row)) {
						const sub = field.of?.find(s => s.key === k);
						if (!sub) err('value', `${where}: ${path}.${k} not declared`);
						else checkValue(where, sub, v, `${path}.${k}`);
					}
				}
				break;
			default: err('schema', `${where}: ${path} has unknown kind ${field.kind}`);
		}
	}
	for (const [type, schema] of Object.entries(types)) {
		const list = [...entities.get(type)!.values()];
		for (const e of list) {
			const where = `${type}/${e.slug}`;
			if (type === 'page' ? !PAGE_SLUG.test(e.slug) : !SLUG.test(e.slug)) err('slug', `${where}: bad slug`);
			if (type !== 'page' && (e.slug === 'page' || /^[0-9]+$/.test(e.slug))) err('reserved-slug', `${where}: slug ${e.slug} is reserved ('page' and numbers are pagination URLs)`);
			if (type === 'page' && e.slug.split('/').includes('page')) err('reserved-slug', `${where}: the segment 'page' is reserved for pagination URLs`);
			if (e.image !== null && e.image !== undefined) checkImage(where, e.image);
			if (e.sort !== undefined && !Number.isInteger(e.sort)) err('sort', `${where}: sort ${short(e.sort)} is not an integer`);
			for (const [k, v] of Object.entries(e.attrs ?? {})) {
				const field = schema.fields.find(f => f.key === k);
				usedFields.add(`${type}\u0000${k}`);
				if (!field) err('value', `${where}: attr ${k} not declared in wiki.json`);
				else checkValue(where, field, v, k);
			}
		}
		if (type !== 'page' && schema.sort === 'sort') {
			const sorts = new Map<number, string[]>();
			for (const e of list) {
				if (!Number.isInteger(e.sort)) { if (e.sort === undefined) err('sort', `${type}/${e.slug}: type ${type} has sort 'sort' but the entity has no sort`); continue; }
				sorts.set(e.sort!, [...(sorts.get(e.sort!) ?? []), e.slug]);
			}
			for (const [n, slugs] of sorts) if (slugs.length > 1) warn('sort-duplicate', `${type}: sort ${n} shared by ${slugs.join(', ')}`);
		}
		if (schema.lists && types[schema.lists.type]) {
			const { type: lt, field: lf } = schema.lists;
			const members = new Map<string, number>();
			for (const e of entities.get(lt)!.values()) for (const r of [e.attrs?.[lf]].flat()) if (typeof r === 'string') members.set(r, (members.get(r) ?? 0) + 1);
			for (const slug of entities.get(type)!.keys()) if (!members.get(`${type}/${slug}`)) warn('category-empty', `${type}/${slug}: no ${lt} has ${lf} = ${type}/${slug}`);
		}
	}

	// ---- URLs: one owner per URL (hubs of types without lists, entities, pages) ----
	const urlOf = (type: string, slug: string) => type === 'page' ? (slug === 'home' ? '' : slug) : [types[type].path, slug].filter(Boolean).join('/');
	const owners = new Map<string, string[]>();
	const own = (url: string, who: string) => owners.set(url, [...(owners.get(url) ?? []), who]);
	for (const type of hubTypes) own(types[type].path, `${type}/ (hub)`);
	for (const [type, m] of entities) for (const slug of m.keys()) own(urlOf(type, slug), `${type}/${slug}`);
	for (const [url, who] of owners) if (who.length > 1) err('url-collision', `/${wiki}/${url ? url + '/' : ''}: ${who.join(', ')}`);

	// ---- blocks ----
	const plain = (c: unknown): string => typeof c === 'string' ? c : Array.isArray(c) ? c.map(plain).join('') : isObj(c) ? plain(c.c ?? c.b ?? c.i) : '';
	function checkInline(where: string, c: unknown) {
		if (!Array.isArray(c)) { err('block', `${where}: inline content must be an array`); return; }
		for (const n of c) {
			if (typeof n === 'string') { if (HTML.test(n)) err('html', `${where}: HTML in text ${JSON.stringify(n.slice(0, 80))}`); continue; }
			if (!isObj(n)) { err('block', `${where}: bad inline ${short(n)}`); continue; }
			if ('ref' in n) { if (!refOk(n.ref)) err('ref', `${where}: inline ref ${short(n.ref)} does not resolve`); checkInline(where, n.c); }
			else if ('href' in n) { if (typeof n.href !== 'string' || !/^https?:\/\//.test(n.href)) err('block', `${where}: href ${short(n.href)} is not absolute`); checkInline(where, n.c); }
			else if ('b' in n) checkInline(where, n.b);
			else if ('i' in n) checkInline(where, n.i);
			else err('block', `${where}: bad inline ${short(n)}`);
		}
	}
	function checkBlocks(where: string, blocks: unknown, lang: string) {
		if (blocks === undefined || blocks === null) return;
		if (!Array.isArray(blocks)) { err('block', `${where}: blocks must be an array`); return; }
		const ids = new Map<string, number>();
		for (const raw of blocks) {
			if (!isObj(raw)) { err('block', `${where}: block ${short(raw)} is not an object`); continue; }
			const b = raw as Block;
			const extra = Object.keys(b).filter(k => !BLOCK_KEYS.has(k));
			if (extra.length) err('block', `${where}: ${b.t} block has unknown keys ${extra.join(', ')}`);
			if (b.id !== undefined) {
				if (typeof b.id !== 'string' || !b.id) err('block', `${where}: ${b.t} id ${short(b.id)} is not a string`);
				else ids.set(b.id, (ids.get(b.id) ?? 0) + 1);
			}
			switch (b.t) {
				case 'h2': case 'h3': case 'h4':
					checkInline(where, b.c);
					if (!plain(b.c).trim()) err('heading-empty', `${where}: ${b.t}${b.id ? ` #${b.id}` : ''} has no text`);
					break;
				case 'p': case 'quote': case 'note': checkInline(where, b.c); break;
				case 'ul': case 'ol': case 'steps':
					if (!Array.isArray(b.items)) err('block', `${where}: ${b.t} without items`);
					else b.items.forEach(i => checkInline(where, i));
					break;
				case 'table': {
					const head = Array.isArray(b.head) ? b.head : [];
					head.forEach(c => checkInline(where, c));
					if (!Array.isArray(b.rows)) { err('block', `${where}: table without rows`); break; }
					let ragged = 0;
					for (const r of b.rows) {
						if (!Array.isArray(r)) { err('block', `${where}: table row ${short(r)} is not an array`); continue; }
						r.forEach(c => checkInline(where, c));
						if (head.length && r.length !== head.length) ragged++;
					}
					if (ragged) warn('table-ragged', `${where}: ${ragged} table rows differ from the ${head.length} head cells`, lang);
					break;
				}
				case 'img': checkImage(`${where}: img`, b.src); if (b.caption) checkInline(where, b.caption); break;
				case 'cards':
					if (!Array.isArray(b.refs)) { err('block', `${where}: cards without refs`); break; }
					for (const r of b.refs) if (!refOk(r)) err('ref', `${where}: cards ref ${short(r)} does not resolve`);
					if (b.title) checkInline(where, b.title);
					break;
				case 'video': if (typeof b.youtube !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(b.youtube)) err('block', `${where}: video youtube id ${short(b.youtube)} is not an 11-character id`); break;
				default: err('block', `${where}: unknown block ${short(b)}`);
			}
		}
		for (const [id, n] of ids) if (n > 1) err('block-id', `${where}: id #${id} used ${n} times`);
		// Scraped card captions: a paragraph under an h3 that is the h3's text with a capitalised category or place
		// glued on ("Leaf Links Golf ChallengeSports").
		(blocks as Block[]).forEach((b, i) => {
			const prev = (blocks as Block[])[i - 1];
			if (!isObj(b) || b.t !== 'p' || !isObj(prev) || prev.t !== 'h3') return;
			const h = plain(prev.c), p = plain(b.c);
			if (h && p.startsWith(h) && p.length > h.length && p.length - h.length <= 40 && /^\p{Lu}/u.test(p.slice(h.length)) && !/[.!?。]$/.test(p)) {
				err('heading-echo', `${where}: the paragraph under h3 ${JSON.stringify(h)} repeats it: ${JSON.stringify(p)}`);
			}
		});
		// Section counters glued to the text, "1How to…" on the j-th h2 (0 = the "at a glance" heading): two or more in
		// a body, or one followed by a capital ("3つの…" and "1010の…" are real numbers).
		const h2 = (blocks as Block[]).filter(b => isObj(b) && b.t === 'h2').map(b => plain(b.c));
		const counters = h2.map((s, j) => (j > 0 && s.startsWith(String(j)) && /^[\p{L}¿]/u.test(s.slice(String(j).length)) ? j : 0)).filter(Boolean);
		if (counters.length > 1 || (counters.length === 1 && /^[\p{Lu}¿]/u.test(h2[counters[0]].slice(String(counters[0]).length)))) {
			err('heading-counter', `${where}: h2 starts with its section number: ${counters.map(j => JSON.stringify(h2[j].slice(0, 40))).join(', ')}`);
		}
	}

	// ---- texts, per language ----
	const readTexts = (lang: string, file: string) => {
		const path = join(dir, 'texts', lang, file);
		return existsSync(path) ? read<Record<string, TextJson>>(path, {}) : {};
	};
	const enTexts = new Map(Object.keys(types).map(t => [t, readTexts('en', fileOf(t))]));
	const enTypeTexts = readTexts('en', '_types.json');
	const usedTextFields = new Set<string>();
	for (const [type, texts] of enTexts) for (const t of Object.values(texts)) for (const k of Object.keys(t?.fields ?? {})) usedTextFields.add(`${type}\u0000${k}`);
	const enTerms: Record<string, string> = existsSync(join(dir, 'terms', 'en.json')) ? read(join(dir, 'terms', 'en.json'), {}, false) : {};
	const gameName = meta.name.replace(/\s*wiki$/i, '').trim().toLowerCase();

	/** SEO checks of one page's title and description, shared by entity and hub texts. */
	function checkSeo(where: string, url: string, t: TextJson, en: TextJson | undefined, lang: string, titles: Map<string, Map<string, string>>, descs: Map<string, string[]>) {
		for (const k of ['name', 'title', 'description'] as const) {
			const v = t[k];
			if (typeof v === 'string' && (v !== v.trim() || /\s\s/.test(v))) warn('whitespace', `${where}: ${k} has leading, trailing or double whitespace: ${JSON.stringify(v.slice(0, 60))}`, lang);
		}
		for (const k of ['title', 'description'] as const) {
			const v = t[k];
			const m = typeof v === 'string' ? REPEATED.exec(v) : null;
			if (m) warn('repeated-word', `${where}: ${k} repeats "${m[0]}"`, lang);
		}
		if (t.title) titles.set(t.title, (titles.get(t.title) ?? new Map()).set(url, where));
		const d = t.description;
		if (typeof d === 'string' && d) {
			descs.set(d, [...(descs.get(d) ?? []), where]);
			if (/(…|\.\.\.)$/.test(d.trim())) warn('description-truncated', `${where}: description ends in an ellipsis`, lang);
			const [min, max] = CJK.has(lang) ? [25, 120] : [70, 160];
			const len = graphemes(d);
			if (len < min || len > max) warn('description-length', `${where}: description is ${len} characters (${min}–${max})`, lang);
		}
		if (lang !== 'en' && en?.title && t.title === en.title) warn('title-untranslated', `${where}: title equals the English title`, lang);
	}

	for (const f of existsSync(join(dir, 'terms')) ? readdirSync(join(dir, 'terms')) : [])
		if (!langs.includes(f.replace(/\.json$/, ''))) err('files', `terms/${f}: not one of the wiki's langs`);
	for (const f of existsSync(join(dir, 'texts')) ? readdirSync(join(dir, 'texts')) : [])
		if (!langs.includes(f)) err('files', `texts/${f}/: not one of the wiki's langs`);
	for (const lang of langs) {
		if (!doLang(lang)) continue;
		const tdir = join(dir, 'texts', lang);
		if (!existsSync(tdir)) { err('files', `texts/${lang}/ missing`); continue; }
		for (const f of readdirSync(tdir)) {
			const type = f.replace(/\.json$/, '').replaceAll('~', '/');
			if (f !== '_types.json' && !types[type]) err('files', `texts/${lang}/${f}: type ${type} not in wiki.json`);
		}
		const titles = new Map<string, Map<string, string>>();
		const descs = new Map<string, string[]>();

		const typeTexts = lang === 'en' ? enTypeTexts : readTexts(lang, '_types.json');
		for (const [type, t] of Object.entries(typeTexts)) {
			const where = `_types ${type}`;
			if (!meta.types[type]) { err('text-orphan', `${where}: type not in wiki.json`, lang); continue; }
			if (!isObj(t)) { err('text', `${where}: not an object`, lang); continue; }
			for (const k of Object.keys(t)) if (!TYPE_TEXT_KEYS.has(k)) err('text', `${where}: unknown key ${k}`, lang);
			checkBlocks(`${lang} ${where} intro`, t.intro, lang);
			for (const k of ['name', 'title', 'description', 'h1'] as const) if (typeof t[k] === 'string' && HTML.test(t[k])) err('html', `${where}: HTML in ${k}`, lang);
			if (hubTypes.includes(type)) checkSeo(where, types[type].path, t, enTypeTexts[type], lang, titles, descs);
		}
		for (const type of Object.keys(meta.types)) if (type !== 'page' && !typeTexts[type]) {
			if (lang === 'en') err('text-missing', `_types.json has no ${type}`, lang);
			else if (hubTypes.includes(type)) warn('text-missing', `_types ${type}: no hub text (English fallback)`, lang);
		}

		for (const [type, schema] of Object.entries(types)) {
			const texts = lang === 'en' ? enTexts.get(type)! : readTexts(lang, fileOf(type));
			const en = enTexts.get(type)!;
			for (const [slug, t] of Object.entries(texts)) {
				const where = `${type}/${slug}`;
				if (!entities.get(type)!.has(slug)) { err('text-orphan', `${where}: text without entity`, lang); continue; }
				if (!isObj(t)) { err('text', `${where}: not an object`, lang); continue; }
				for (const k of Object.keys(t)) if (!TEXT_KEYS.has(k)) err('text', `${where}: unknown key ${k}`, lang);
				if (!t.name || !t.title) err('text', `${where}: missing ${!t.name ? 'name' : 'title'}`, lang);
				for (const k of ['name', 'title', 'description', 'summary'] as const) if (typeof t[k] === 'string' && HTML.test(t[k])) err('html', `${where}: HTML in ${k}`, lang);
				for (const [k, v] of Object.entries(t.fields ?? {})) {
					if (!schema.fields.some(f => f.key === k && f.kind === 'text')) err('text', `${where}: fields.${k} is not a text field`, lang);
					else if (typeof v !== 'string') err('text', `${where}: fields.${k} is not a string`, lang);
				}
				checkBlocks(`${lang} ${where}`, t.body, lang);
				checkSeo(where, urlOf(type, slug), t, en[slug], lang, titles, descs);
				if (lang !== 'en' && en[slug]) {
					const fewer = Object.keys(en[slug].fields ?? {}).filter(k => !(k in (t.fields ?? {})));
					if (fewer.length) warn('text-fields', `${where}: fields ${fewer.join(', ')} missing (in English)`, lang);
				}
			}
			for (const slug of entities.get(type)!.keys()) if (!texts[slug]) {
				if (lang === 'en') err('text-missing', `${type}/${slug}: no English text`, lang);
				else warn('text-missing', `${type}/${slug}: no text (English fallback, noindex)`, lang);
			}
		}
		for (const [title, urls] of titles) if (urls.size > 1) err('duplicate-title', `${[...urls.values()].join(', ')}: same title ${JSON.stringify(title)}`, lang);
		for (const [, who] of descs) if (who.length > 1) warn('duplicate-description', `same description on ${who.join(', ')}`, lang);

		// ---- labels ----
		const termsPath = join(dir, 'terms', `${lang}.json`);
		if (!existsSync(termsPath)) { err('files', `terms/${lang}.json missing`); continue; }
		const terms = read<Record<string, string>>(termsPath, {});
		const missing = (level: 'error' | 'warn', check: string, key: string, what: string) => rep.add(level, check, `terms: ${key} missing (${what})`, lang);
		for (const [k, v] of Object.entries(terms)) if (typeof v !== 'string' || !v.trim()) err('label', `terms: ${k} is empty`, lang);
		for (const type of Object.keys(meta.types)) {
			const label = terms[`t.${type}`];
			if (!label) missing('error', 'label', `t.${type}`, 'type label');
			else if (label.toLowerCase().includes(gameName) || /\blists?\b/i.test(label)) warn('type-label', `terms: t.${type} ${JSON.stringify(label)} should be a short section noun (no game name, no "List")`, lang);
		}
		for (const key of usedTerms) if (!terms[key]) missing('error', 'label', key, 'used term value');
		const fieldKeys = new Set<string>();
		for (const [type, schema] of Object.entries(meta.types))
			for (const [path, f] of fieldPaths(schema.fields)) {
				fieldKeys.add(`f.${type}.${path}`).add(`f.${path}`);
				// Top-level fields always need a label in English; list sub-fields unless hidden.
				if (terms[`f.${type}.${path}`] || terms[`f.${path}`] || (path.includes('.') && f.hidden)) continue;
				missing(lang === 'en' ? 'error' : 'warn', lang === 'en' ? 'label' : 'label-field', `f.${type}.${path}`, `or f.${path}, field label`);
			}
		for (const unit of units) if (!terms[unitKey(unit)]) missing(lang === 'en' ? 'error' : 'warn', lang === 'en' ? 'label' : 'label-unit', unitKey(unit), `unit ${unit}`);
		const unitKeys = new Set([...units].map(unitKey));
		for (const k of Object.keys(terms)) {
			if ((k.startsWith('v.') && !usedTerms.has(k)) || (k.startsWith('f.') && !fieldKeys.has(k)) || (k.startsWith('t.') && !meta.types[k.slice(2)]))
				warn('term-orphan', `terms: ${k} is used by no entity, field or type`, lang);
			else if (k.startsWith('u.') && !unitKeys.has(k) && !usedTerms.has(k)) {
				// u.* may also label a <key>_currency term value (formatNumber).
				if (![...usedTerms].some(t => t.endsWith(`_currency.${k.slice(2)}`))) warn('term-orphan', `terms: ${k} is used by no unit or currency`, lang);
			}
			if (lang !== 'en' && !(k in enTerms)) warn('term-not-in-en', `terms: ${k} is not in en.json`, lang);
		}
	}

	// ---- declared but never used ----
	for (const [type, schema] of Object.entries(meta.types))
		for (const f of schema.fields) {
			if (f.key === 'h1') continue;
			const used = f.kind === 'text' ? usedTextFields : usedFields;
			if (!used.has(`${type}\u0000${f.key}`)) warn('field-unused', `wiki.json ${type}.${f.key} (${f.kind}) is used by no entity`);
		}

	return { langs: langs.length, types: Object.keys(meta.types).length, entities: entityCount };
}

const fmt = (n: number) => n.toLocaleString('en');
let failed = false;
for (const wiki of wikis) {
	const rep = new Report();
	if (!existsSync(join(dataDir, wiki, 'wiki.json'))) { console.log(`ERROR ${wiki}: data/${wiki}/wiki.json not found`); failed = true; continue; }
	const stats = validate(wiki, rep);
	console.log(`\n== ${wiki}${onlyLang ? ` (--lang ${onlyLang})` : ''}`);
	const checks = [...rep.checks].map(([key, c]) => ({ name: key.slice(key.indexOf(':') + 1), ...c, level: strict ? 'error' : c.level }));
	let errors = 0, warnings = 0, errorChecks = 0, warnChecks = 0;
	for (const level of ['error', 'warn'] as const)
		for (const c of checks.filter(c => c.level === level)) {
			const n = c.items.length;
			const perLang = new Map<string, number>();
			for (const i of c.items) if (i.lang) perLang.set(i.lang, (perLang.get(i.lang) ?? 0) + 1);
			const byLang = perLang.size ? ` (${[...perLang].map(([l, k]) => `${l} ${fmt(k)}`).join(', ')})` : '';
			console.log(`${level === 'error' ? 'ERROR' : 'warn'} [${c.name}] ${fmt(n)}${byLang}`);
			const shown = level === 'warn' ? (verbose ? n : 0) : verbose ? n : Math.min(n, MAX_LINES);
			for (const i of c.items.slice(0, shown)) console.log(`  ${i.msg}`);
			if (level === 'error' && shown < n) console.log(`  …and ${fmt(n - shown)} more`);
			if (level === 'error') { errors += n; errorChecks++; } else { warnings += n; warnChecks++; }
		}
	const ok = errors === 0;
	if (!ok) failed = true;
	console.log(`${wiki}: ${stats.langs} langs, ${stats.types} types, ${fmt(stats.entities)} entities: ${fmt(errors)} errors in ${errorChecks} checks, ${fmt(warnings)} warnings in ${warnChecks} checks${warnings && !verbose ? ' (--verbose lists them)' : ''} → ${ok ? 'OK' : 'FAIL'}`);
}
process.exitCode = failed ? 1 : 0;
