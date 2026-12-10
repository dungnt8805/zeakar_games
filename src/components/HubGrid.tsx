'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

export type HubItem = { href: string; name: string; image: string | null; facts: string; values: Record<string, string[]>; group: string | null };
export type HubFilter = { key: string; label: string; options: { value: string; label: string }[] };

type Props = {
	items: HubItem[];
	filters: HubFilter[];
	groups: { value: string; label: string }[] | null;
	text: { search: string; any: string; results: string; noResults: string };
};

/** A hub's full list with search and term filters, all client-side over data rendered by the server. */
export function HubGrid({ items, filters, groups, text }: Props) {
	const [query, setQuery] = useState('');
	const [picked, setPicked] = useState<Record<string, string>>({});
	const shown = useMemo(() => {
		const q = query.trim().toLocaleLowerCase();
		return items.filter(it =>
			(!q || it.name.toLocaleLowerCase().includes(q)) &&
			Object.entries(picked).every(([k, v]) => !v || it.values[k]?.includes(v)));
	}, [items, query, picked]);

	const sections = groups
		? groups.map(g => ({ ...g, items: shown.filter(it => it.group === g.value) })).concat([{ value: '', label: '', items: shown.filter(it => !it.group) }])
		: [{ value: '', label: '', items: shown }];

	return (
		<div className="hub">
			<div className="hub-tools">
				<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={text.search} aria-label={text.search} />
				{filters.map(f => (
					<label key={f.key}>
						<span>{f.label}</span>
						<select value={picked[f.key] ?? ''} onChange={e => setPicked(p => ({ ...p, [f.key]: e.target.value }))}>
							<option value="">{text.any}</option>
							{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
						</select>
					</label>
				))}
				<span className="hub-count">{text.results.replace('{n}', String(shown.length))}</span>
			</div>
			{shown.length ? sections.filter(s => s.items.length).map(s => (
				<section key={s.value}>
					{s.label ? <h2>{s.label}</h2> : null}
					<div className="cards">
						{s.items.map(it => (
							<Link prefetch={false} key={it.href} className="card" href={it.href}>
								{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
								{it.image ? <img src={it.image} alt="" loading="lazy" /> : <span className="card-noimg" />}
								<span className="card-body">
									<span className="card-name">{it.name}</span>
									{it.facts ? <span className="card-facts">{it.facts}</span> : null}
								</span>
							</Link>
						))}
					</div>
				</section>
			)) : <p className="empty">{text.noResults}</p>}
		</div>
	);
}
