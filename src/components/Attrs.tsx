import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { fieldLabel, formatNumber, termLabel } from '@/lib/labels';
import { mediaUrl, refPath } from '@/lib/paths';
import type { Field } from '@/lib/wiki';
import type { RenderCtx } from './Blocks';

// An entity's fields (docs/DATA.md), laid out by kind: short values in the key-facts panel next to the picture
// (Attrs), stat bars in a card under the picture (AttrStats), and below both (AttrSections) the list fields as tables,
// tiles or galleries and the longer texts as prose.

type AttrMap = Record<string, unknown>;
type Row = Record<string, unknown>;

// Text fields up to this length read as a fact; longer ones get their own prose block.
const SHORT_TEXT = 80;
const STATS: Record<string, string> = {
	en: 'Stats', de: 'Werte', es: 'Estadísticas', 'es-mx': 'Estadísticas', fr: 'Statistiques', it: 'Statistiche', ja: 'ステータス',
	ko: '능력치', pl: 'Statystyki', 'pt-br': 'Atributos', ru: 'Характеристики', th: 'ค่าสถานะ', vi: 'Chỉ số', zh: '属性', 'zh-hant': '屬性',
};

const isEmpty = (value: unknown) => value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length);
const isQuote = (field: Field) => /quote/.test(field.key);
const isStat = (field: Field) => field.kind === 'number' && !!field.scale;

/** Plain-text value of a field, for cards and filters. */
export function fieldValueText(field: Field, type: string, value: unknown, ctx: RenderCtx, path = field.key, attrs?: AttrMap): string {
	if (value === undefined || value === null) return '';
	switch (field.kind) {
		case 'number': return formatNumber(value as number, field, ctx.lang, ctx.terms);
		case 'money': return formatNumber(value as number, field, ctx.lang, ctx.terms, field.unit || (attrs?.[`${field.key}_currency`] as string | undefined));
		case 'bool': return value ? '✓' : '';
		case 'term': return termLabel(ctx.terms, path, value as string);
		case 'terms': return (value as string[]).map(v => termLabel(ctx.terms, path, v)).join(', ');
		case 'ref': return ctx.cards.get(value as string)?.name ?? '';
		case 'refs': return (value as string[]).map(r => ctx.cards.get(r)?.name).filter(Boolean).join(', ');
		default: return '';
	}
}

function RefChip({ refKey, ctx }: { refKey: string; ctx: RenderCtx }) {
	const card = ctx.cards.get(refKey);
	if (!card) return null;
	const image = mediaUrl(card.image);
	return (
		<Link prefetch={false} className={ctx.meta.types[card.type]?.icons ? 'ref-chip ref-chip--icon' : 'ref-chip'} href={refPath(ctx.meta, ctx.lang, refKey)}>
			{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
			{image ? <img src={image} alt="" loading="lazy" /> : null}
			<span>{card.name}</span>
		</Link>
	);
}

/** One value, rendered for its kind. `notes` annotates each value of a `terms` field (field.notes). */
function Value({ field, type, value, ctx, path = field.key, attrs, notes }: { field: Field; type: string; value: unknown; ctx: RenderCtx; path?: string; attrs?: AttrMap; notes?: string[] }): ReactNode {
	switch (field.kind) {
		case 'ref': case 'refs': {
			const refs = [value as string | string[]].flat().filter(r => ctx.cards.has(r));
			return <span className="chips">{refs.map(r => <RefChip key={r} refKey={r} ctx={ctx} />)}</span>;
		}
		case 'terms': {
			const values = value as string[];
			if (notes) return <ul className="noted">{values.map((v, i) => <li key={i}><span className="chip">{termLabel(ctx.terms, path, v)}</span> {notes[i]}</li>)}</ul>;
			const labels = [...new Set(values.map(v => termLabel(ctx.terms, path, v)))];
			return labels.length > 1 ? <span className="chips">{labels.map(l => <span key={l} className="chip">{l}</span>)}</span> : labels[0];
		}
		case 'bool': return value ? <span className="yes" aria-label="✓">✓</span> : <span className="no">—</span>;
		case 'image': {
			const src = mediaUrl(value as string);
			// eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2
			return src ? <img className="fact-img" src={src} alt="" loading="lazy" /> : null;
		}
		case 'number':
			if (field.scale) {
				const pct = Math.max(0, Math.min(100, ((value as number) / field.scale) * 100));
				return <span className="stat-bar" style={{ '--v': `${pct}%` } as CSSProperties}><span className="stat-track" aria-hidden="true" /><span className="stat-value">{formatNumber(value as number, field, ctx.lang, ctx.terms)}</span></span>;
			}
			return fieldValueText(field, type, value, ctx, path, attrs);
		case 'list': {
			// A list inside a list cell (e.g. a recipe's materials): compact "name ×count" chips.
			const rows = value as Row[];
			const subs = field.of ?? [];
			return (
				<span className="chips">
					{rows.map((row, i) => (
						<span key={i} className="chip">
							{subs.filter(s => !isEmpty(row[s.key])).map((s, j) => (
								<span key={s.key}>{j ? (s.kind === 'number' ? ' ×' : ' · ') : ''}<Value field={s} type={type} value={row[s.key]} ctx={ctx} path={`${path}.${s.key}`} attrs={row} /></span>
							))}
						</span>
					))}
				</span>
			);
		}
		default: return fieldValueText(field, type, value, ctx, path, attrs);
	}
}

/** The value of each visible field, with the text fields read from the entity's translated `fields`. */
function visible(schemaFields: Field[], attrs: AttrMap, texts: Record<string, string>) {
	return schemaFields.flatMap(field => {
		if (field.hidden || field.key === 'h1') return [];
		const value = field.kind === 'text' ? texts[field.key] : attrs[field.key];
		return isEmpty(value) ? [] : [{ field, value }];
	});
}

/** Fields whose text is folded into another field's values (`notes`), when their parts line up. */
function notesFor(fields: Field[], attrs: AttrMap, texts: Record<string, string>) {
	const out = new Map<string, string[]>();
	for (const f of fields) {
		if (f.kind !== 'terms' || !f.notes || !Array.isArray(attrs[f.key]) || !texts[f.notes]) continue;
		const parts = texts[f.notes].split(';').map(s => s.trim());
		if (parts.length === (attrs[f.key] as unknown[]).length) out.set(f.key, parts);
	}
	return out;
}

const isFact = (field: Field, value: unknown) =>
	field.kind !== 'list' && !isStat(field) && !(field.kind === 'text' && (isQuote(field) || (value as string).length > SHORT_TEXT));

// Values that would make a row much taller than its neighbour take the panel's full width.
const isWide = (field: Field, value: unknown, noted: boolean) =>
	noted || (field.kind === 'terms' && ((value as string[]).length > 3 || (value as string[]).join('').length > 48)) ||
	(field.kind === 'refs' && (value as unknown[]).length > 2) ||
	(field.kind === 'text' && (value as string).length > 40);

/** The key-facts panel: every short value (terms, refs, numbers, money, flags, short texts) as label / value rows. */
export function Attrs({ type, attrs, fields: texts, ctx }: { type: string; attrs: AttrMap; fields: Record<string, string>; ctx: RenderCtx }) {
	const schemaFields = ctx.meta.types[type]?.fields ?? [];
	const notes = notesFor(schemaFields, attrs, texts);
	const folded = new Set(schemaFields.filter(f => notes.has(f.key)).map(f => f.notes!));
	const facts = visible(schemaFields, attrs, texts).filter(({ field, value }) => isFact(field, value) && !folded.has(field.key));
	if (!facts.length) return null;
	// Fields that share a label (a gallery and its zone) read as one fact: "Aquarium · Large Freshwater Zone".
	const rows: { label: string; items: typeof facts }[] = [];
	for (const fact of facts) {
		const label = fieldLabel(ctx.terms, type, fact.field.key);
		const row = rows.find(r => r.label === label);
		if (row) row.items.push(fact);
		else rows.push({ label, items: [fact] });
	}
	return (
		<dl className="facts">
			{rows.map(({ label, items }) => (
				<div key={items[0].field.key} className={`fact fact-${items[0].field.kind}${items.some(({ field, value }) => isWide(field, value, notes.has(field.key))) ? ' fact-wide' : ''}`}>
					<dt>{label}</dt>
					<dd>
						{items.map(({ field, value }, i) => (
							<div key={field.key} className="fact-part">
								{i ? <span className="fact-sep" aria-hidden="true">·</span> : null}
								{field.kind === 'text' ? value as string : <Value field={field} type={type} value={value} ctx={ctx} attrs={attrs} notes={notes.get(field.key)} />}
							</div>
						))}
					</dd>
				</div>
			))}
		</dl>
	);
}

/** A list field: a picture gallery, tiles (a picture and up to three values), or a table with column headers. */
function ListSection({ field, type, rows, ctx }: { field: Field; type: string; rows: Row[]; ctx: RenderCtx }) {
	const subs = (field.of ?? []).filter(s => rows.some(r => !isEmpty(r[s.key])));
	const path = (s: Field) => `${field.key}.${s.key}`;
	const images = subs.filter(s => s.kind === 'image');
	const others = subs.filter(s => s.kind !== 'image');
	const cell = (s: Field, row: Row) => (isEmpty(row[s.key]) ? null : <Value field={s} type={type} value={row[s.key]} ctx={ctx} path={path(s)} attrs={row} />);

	if (images.length && !others.length) {
		return (
			<div className="gallery">
				{rows.map((row, i) => {
					const src = mediaUrl(row[images[0].key] as string);
					// eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2
					return src ? <a key={i} href={src} target="_blank" rel="noopener"><img src={src} alt="" loading="lazy" /></a> : null;
				})}
			</div>
		);
	}
	if (images.length && others.length <= 3) {
		return (
			<ul className="tiles">
				{rows.map((row, i) => {
					const src = mediaUrl(row[images[0].key] as string);
					return (
						<li key={i}>
							{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
							{src ? <img src={src} alt="" loading="lazy" /> : <span className="tile-noimg" />}
							<span className="tile-body">
								{others.map((s, j) => {
									const value = cell(s, row);
									return value === null ? null : <span key={s.key} className={j ? 'tile-sub' : 'tile-name'}>{j && s.kind === 'number' ? '×' : ''}{value}</span>;
								})}
							</span>
						</li>
					);
				})}
			</ul>
		);
	}
	const lead = subs[0]?.kind === 'term' ? subs[0].key : null;
	// Rows grouped by a repeating leading term, holding only names and links (relations, people): one line per group.
	const groups = lead ? new Set(rows.map(r => r[lead])).size : rows.length;
	if (lead && groups * 2 <= rows.length && others.slice(1).every(s => s.kind === 'ref' || s.kind === 'term' || s.kind === 'terms')) {
		const runs: Row[][] = [];
		for (const row of rows) {
			if (!runs.length || runs[runs.length - 1][0][lead] !== row[lead]) runs.push([]);
			runs[runs.length - 1].push(row);
		}
		return (
			<dl className="groups">
				{runs.map((run, i) => (
					<div key={i} className="group">
						<dt>{isEmpty(run[0][lead]) ? '—' : cell(subs[0], run[0])}</dt>
						<dd className="chips">
							{run.map((row, j) => {
								// A detail every member of the group shares ("Friend" under Friends) is left out.
								const shared = (s: Field) => run.length > 1 && run.every(r => r[s.key] === run[0][s.key]);
								const present = subs.slice(1).filter(s => !isEmpty(row[s.key]) && !(s.kind !== 'ref' && shared(s)));
								const ref = present.find(s => s.kind === 'ref' && ctx.cards.has(row[s.key] as string));
								const extra = present.filter(s => s !== ref).map(s => fieldValueText(s, type, row[s.key], ctx, path(s))).filter(Boolean).join(' · ');
								if (ref) return <span key={j} className="group-item"><RefChip refKey={row[ref.key] as string} ctx={ctx} />{extra ? <small>{extra}</small> : null}</span>;
								return extra ? <span key={j} className="chip">{extra}</span> : null;
							})}
						</dd>
					</div>
				))}
			</dl>
		);
	}
	// A table, pictures first. Sub-fields sharing a label share a column; a leading term column that repeats
	// (sources and the like) is shown once per run.
	const columns: { key: string; label: string; fields: Field[] }[] = [];
	for (const s of [...images, ...others]) {
		const label = s.kind === 'image' ? '' : fieldLabel(ctx.terms, type, path(s));
		const column = label ? columns.find(c => c.label === label) : undefined;
		if (column) column.fields.push(s);
		else columns.push({ key: s.key, label, fields: [s] });
	}
	const numeric = (c: { fields: Field[] }) => c.fields.every(s => s.kind === 'number' || s.kind === 'money');
	const picture = (s: Field, row: Row) => {
		const src = mediaUrl(row[s.key] as string);
		// eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2
		return src ? <img src={src} alt="" loading="lazy" /> : null;
	};
	return (
		<div className="table-wrap">
			<table className="data-table">
				<thead>
					<tr>{columns.map(c => <th key={c.key} className={numeric(c) ? 'num' : undefined}>{c.label}</th>)}</tr>
				</thead>
				<tbody>
					{rows.map((row, i) => {
						const runStart = !lead || i === 0 || rows[i - 1][lead] !== row[lead];
						return (
							<tr key={i} className={lead && runStart && i ? 'run-start' : undefined}>
								{columns.map(c => (
									<td key={c.key} className={[numeric(c) ? 'num' : '', c.fields[0].kind === 'image' ? 'img' : ''].join(' ').trim() || undefined}>
										{c.key === lead && !runStart ? null : c.fields.map(s => (
											<div key={s.key} className="cell-part">{s.kind === 'image' ? picture(s, row) : cell(s, row)}</div>
										))}
									</td>
								))}
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

/** The stat bars (number fields with a `scale`) in one card; the page puts it under the picture. */
export function AttrStats({ type, attrs, fields: texts, ctx }: { type: string; attrs: AttrMap; fields: Record<string, string>; ctx: RenderCtx }) {
	const stats = visible(ctx.meta.types[type]?.fields ?? [], attrs, texts).filter(({ field }) => isStat(field));
	if (!stats.length) return null;
	const title = STATS[ctx.lang] ?? STATS.en;
	return (
		<section className="stats-card" aria-label={title}>
			<h2>{title}</h2>
			<dl>
				{stats.map(({ field, value }) => (
					<div key={field.key} className="stat">
						<dt>{fieldLabel(ctx.terms, type, field.key)}</dt>
						<dd><Value field={field} type={type} value={value} ctx={ctx} attrs={attrs} /></dd>
					</div>
				))}
			</dl>
		</section>
	);
}

/** Everything that doesn't fit the facts panel or the stats card: list fields and long texts, in schema order. */
export function AttrSections({ type, attrs, fields: texts, ctx }: { type: string; attrs: AttrMap; fields: Record<string, string>; ctx: RenderCtx }) {
	const schemaFields = ctx.meta.types[type]?.fields ?? [];
	const notes = notesFor(schemaFields, attrs, texts);
	const folded = new Set(schemaFields.filter(f => notes.has(f.key)).map(f => f.notes!));
	const rest = visible(schemaFields, attrs, texts).filter(({ field, value }) => !isStat(field) && !isFact(field, value) && !folded.has(field.key));
	if (!rest.length) return null;
	return (
		<div className="attr-sections">
			{rest.map(({ field, value }) => (
				<section key={field.key} className={`attr-section attr-section-${field.kind}${field.kind === 'list' && (value as Row[]).length > 12 ? ' attr-section-wide' : ''}`}>
					<h2>{fieldLabel(ctx.terms, type, field.key)}</h2>
					{field.kind === 'list'
						? <ListSection field={field} type={type} rows={value as Row[]} ctx={ctx} />
						: isQuote(field) ? <blockquote>{value as string}</blockquote> : <p>{value as string}</p>}
				</section>
			))}
		</div>
	);
}

/** Every "type/slug" referenced by attrs, including list rows. */
export function attrRefs(fields: Field[], attrs: AttrMap): string[] {
	return fields.flatMap(f => {
		const v = attrs[f.key];
		if (v === undefined) return [];
		if (f.kind === 'ref' || f.kind === 'refs') return [v as string | string[]].flat();
		if (f.kind === 'list' && Array.isArray(v)) return v.flatMap(row => attrRefs(f.of ?? [], row));
		return [];
	});
}
