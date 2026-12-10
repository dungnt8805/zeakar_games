import Link from 'next/link';
import type { ReactNode } from 'react';
import { fieldLabel, formatNumber, termLabel } from '@/lib/labels';
import { refPath } from '@/lib/paths';
import type { Field } from '@/lib/wiki';
import type { RenderCtx } from './Blocks';

/** Plain-text value of a field, for cards and filters. */
export function fieldValueText(field: Field, type: string, value: unknown, ctx: RenderCtx, path = field.key, attrs?: Record<string, unknown>): string {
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

function Value({ field, type, value, ctx, path = field.key, attrs }: { field: Field; type: string; value: unknown; ctx: RenderCtx; path?: string; attrs?: Record<string, unknown> }): ReactNode {
	switch (field.kind) {
		case 'ref': case 'refs': {
			const refs = [value as string | string[]].flat().filter(r => ctx.cards.has(r));
			return refs.map((r, i) => (
				<span key={r}>{i ? ', ' : ''}<Link href={refPath(ctx.meta, ctx.lang, r)}>{ctx.cards.get(r)!.name}</Link></span>
			));
		}
		case 'number':
			if (field.scale) return <span className="bar" style={{ '--v': `${Math.min(100, ((value as number) / field.scale) * 100)}%` } as React.CSSProperties}>{formatNumber(value as number, field, ctx.lang, ctx.terms)}</span>;
			return fieldValueText(field, type, value, ctx, path);
		case 'list': {
			const rows = value as Record<string, unknown>[];
			const subs = field.of ?? [];
			return (
				<table className="list">
					<tbody>
						{rows.map((row, i) => (
							<tr key={i}>
								{subs.map(sub => (
									<td key={sub.key}>{row[sub.key] === undefined ? '' : <Value field={sub} type={type} value={row[sub.key]} ctx={ctx} path={`${path}.${sub.key}`} attrs={row} />}</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			);
		}
		default: return fieldValueText(field, type, value, ctx, path, attrs);
	}
}

/** The facts box of an entity: every declared field that has a value, in schema order. */
export function Attrs({ type, attrs, fields: textFields, ctx }: { type: string; attrs: Record<string, unknown>; fields: Record<string, string>; ctx: RenderCtx }) {
	const schema = ctx.meta.types[type];
	const rows = (schema?.fields ?? []).flatMap(field => {
		if (field.hidden || field.key === 'h1') return [];
		const value = field.kind === 'text' ? textFields[field.key] : attrs[field.key];
		if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) return [];
		const node = field.kind === 'text' ? value as string : <Value field={field} type={type} value={value} ctx={ctx} attrs={attrs} />;
		const long = field.kind === 'text' && (value as string).length > 60;
		return [<div key={field.key} className={`attr attr-${field.kind}${long ? ' attr-long' : ''}`}><dt>{fieldLabel(ctx.terms, type, field.key)}</dt><dd>{node}</dd></div>];
	});
	return rows.length ? <dl className="attrs">{rows}</dl> : null;
}

/** Every "type/slug" referenced by attrs, including list rows. */
export function attrRefs(fields: Field[], attrs: Record<string, unknown>): string[] {
	return fields.flatMap(f => {
		const v = attrs[f.key];
		if (v === undefined) return [];
		if (f.kind === 'ref' || f.kind === 'refs') return [v as string | string[]].flat();
		if (f.kind === 'list' && Array.isArray(v)) return v.flatMap(row => attrRefs(f.of ?? [], row));
		return [];
	});
}
