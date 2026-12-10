import type { Field } from './wiki';

type Terms = Record<string, string>;

const humanize = (s: string) => s.replace(/[-_]/g, ' ').replace(/^\w/, c => c.toUpperCase());

export const typeLabel = (terms: Terms, type: string) => terms[`t.${type}`] ?? humanize(type.split('/').pop()!);

export const fieldLabel = (terms: Terms, type: string, key: string) => terms[`f.${type}.${key}`] ?? terms[`f.${key}`] ?? humanize(key.split('.').pop()!);

/** Label of a term value; `path` is the field key, or "list.subfield" for list rows. */
export const termLabel = (terms: Terms, path: string, value: string) => terms[`v.${path}.${value}`] ?? humanize(value);

const locale = (lang: string) => ({ 'zh-hant': 'zh-Hant', zh: 'zh-Hans', 'es-mx': 'es-MX', 'pt-br': 'pt-BR' })[lang] ?? lang;

/**
 * A number, money amount, year or YYYYMMDD date in the reader's language. Currencies are translated through `u.<unit>`;
 * a money field without a fixed unit takes each entity's own currency from its `<key>_currency` term.
 */
export function formatNumber(value: number, field: Field, lang: string, terms: Terms, unit = field.unit) {
	if (field.format === 'date') {
		const d = new Date(Date.UTC(Math.floor(value / 10000), (Math.floor(value / 100) % 100) - 1, value % 100));
		return d.toLocaleDateString(locale(lang), { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
	}
	if (field.format === 'year') return String(value);
	const n = value.toLocaleString(locale(lang));
	if (!unit) return n;
	if (unit === '$') return `$${n}`;
	if (unit === '%') return `${n}%`;
	const key = unit.toLowerCase().replace(/[^a-z0-9]+/g, '-');
	return `${n} ${terms[`u.${key}`] ?? terms[`v.${field.key}_currency.${key}`] ?? unit}`;
}
