'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { HubFilter, HubGroup, HubItem } from '@/lib/hub-items';
import type { Ui } from '@/lib/ui';

export type { HubFilter, HubGroup, HubItem } from '@/lib/hub-items';

const STEP = 48;
// BCP 47 tags of the site's language codes (lib/paths HTML_LANG, which this client bundle does not import).
const LOCALE: Record<string, string> = { 'es-mx': 'es-MX', 'pt-br': 'pt-BR', zh: 'zh-Hans', 'zh-hant': 'zh-Hant' };

type Props = {
	/** The server-rendered page of the list, in display order. */
	items: HubItem[];
	filters: HubFilter[];
	/** Labels of the group values (the '' value is the ungrouped tail); null when the list is not grouped. */
	groups: HubGroup[] | null;
	/** The group the page starts in when it carries on from the previous page. */
	cont: string | null;
	/** 1-based position of the page's first item in the whole list. */
	from: number;
	total: number;
	/** The whole list as JSON (app/wiki-list), fetched on the first search or filter. */
	listUrl: string;
	pager: ReactNode | null;
	lang: string;
	text: Pick<Ui, 'search' | 'any' | 'results' | 'noResults' | 'range' | 'showMore' | 'clearFilters' | 'continued' | 'loading' | 'listFailed' | 'retry'>;
};

// Same folding as the sidebar search (site/client/wiki-nav.ts): accents dropped, so "pho" finds "Phở".
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** Filters picked in the URL hash (#kind=story&class=…), limited to known filters. */
function readHash(filters: HubFilter[]): Record<string, string> {
	const picked: Record<string, string> = {};
	for (const [k, v] of new URLSearchParams(window.location.hash.slice(1))) {
		if (filters.some(f => f.key === k && f.options.some(o => o.value === v))) picked[k] = v;
	}
	return picked;
}

/**
 * A hub's list. Browsing shows the server-rendered page and its pager, which work without JavaScript. Searching or
 * filtering fetches the whole list once and filters it here, 48 items at a time; the picked filters live in the URL
 * hash only, so they never make new indexable URLs.
 */
export function HubGrid({ items, filters, groups, cont, from, total, listUrl, pager, lang, text }: Props) {
	const [query, setQuery] = useState('');
	const [picked, setPicked] = useState<Record<string, string>>({});
	const [all, setAll] = useState<HubItem[] | null>(null);
	const [limit, setLimit] = useState(STEP);
	const [failed, setFailed] = useState(false);
	// Bumped by "Try again"; the whole list is fetched once per attempt.
	const [attempt, setAttempt] = useState(0);
	const requested = useRef(-1);
	const synced = useRef(false);
	const focusAt = useRef<number | null>(null);
	const root = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const locale = LOCALE[lang] ?? lang;
	const num = (n: number) => n.toLocaleString(locale);

	const filtering = !!query.trim() || Object.values(picked).some(Boolean);

	// Filters linked from another page (#field=value) apply on arrival.
	useEffect(() => {
		const fromHash = readHash(filters);
		// eslint-disable-next-line react-hooks/set-state-in-effect -- the hash is only readable after hydration
		if (Object.keys(fromHash).length) setPicked(fromHash);
	}, [filters]);

	// Mirror the picked filters into the hash (replaceState: no history entries, no navigation).
	useEffect(() => {
		if (!synced.current) {
			synced.current = true;
			return;
		}
		const hash = new URLSearchParams(Object.entries(picked).filter(([, v]) => v)).toString();
		const url = window.location.pathname + window.location.search + (hash ? `#${hash}` : '');
		window.history.replaceState(window.history.state, '', url);
	}, [picked]);

	useEffect(() => {
		if (!filtering || all || requested.current === attempt) return;
		requested.current = attempt;
		fetch(listUrl)
			.then(r => (r.ok ? (r.json() as Promise<HubItem[]>) : Promise.reject(new Error(String(r.status)))))
			.then(setAll)
			// Without the list, filtering covers this page's items only, under a notice with a retry.
			.catch(() => setFailed(true));
	}, [filtering, all, listUrl, attempt]);

	const loading = filtering && !all && !failed;
	const retry = () => {
		setFailed(false);
		setAttempt(a => a + 1);
	};
	const matches = useMemo(() => {
		if (!filtering) return items;
		const q = fold(query.trim());
		return (all ?? items).filter(it =>
			(!q || fold(it.name).includes(q)) &&
			Object.entries(picked).every(([k, v]) => !v || it.values[k]?.includes(v)));
	}, [filtering, all, items, query, picked]);
	const shown = filtering ? matches.slice(0, limit) : matches;

	// After "Show more", move focus to the first new card.
	useEffect(() => {
		if (focusAt.current === null) return;
		root.current?.querySelectorAll<HTMLElement>('.card')[focusAt.current]?.focus();
		focusAt.current = null;
	}, [limit]);

	// Sections in order of first appearance (the list is already grouped); the ungrouped tail goes last.
	const sections = useMemo(() => {
		if (!groups) return [{ value: '', label: '', items: shown }];
		const labels = new Map(groups.map(g => [g.value, g.label]));
		const order: string[] = [];
		const byGroup = new Map<string, HubItem[]>();
		for (const it of shown) {
			const g = it.group ?? '';
			if (!byGroup.has(g)) {
				byGroup.set(g, []);
				if (g) order.push(g);
			}
			byGroup.get(g)!.push(it);
		}
		if (byGroup.has('')) order.push('');
		// A heading for the ungrouped tail only makes sense next to named groups.
		const named = groups.some(g => g.value);
		return order.map(value => ({ value, label: value || named ? labels.get(value) ?? value : '', items: byGroup.get(value)! }));
	}, [groups, shown]);

	const reset = () => {
		setQuery('');
		setPicked({});
		setLimit(STEP);
		input.current?.focus();
	};
	const pick = (key: string, value: string) => {
		setPicked(p => ({ ...p, [key]: value }));
		setLimit(STEP);
	};

	const count = filtering
		? (loading ? text.loading : text.results.replace('{n}', num(matches.length)))
		: text.range.replace('{from}', num(items.length ? from : 0)).replace('{to}', num(from + items.length - 1)).replace('{total}', num(total));

	return (
		<div className="hub" ref={root} aria-busy={loading || undefined}>
			<div className="hub-tools">
				<input
					ref={input} type="search" value={query} placeholder={text.search} aria-label={text.search}
					onChange={e => {
						setQuery(e.target.value);
						setLimit(STEP);
					}}
				/>
				{filters.map(f => (
					<label key={f.key}>
						<span>{f.label}</span>
						<select value={picked[f.key] ?? ''} onChange={e => pick(f.key, e.target.value)}>
							<option value="">{text.any}</option>
							{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
						</select>
					</label>
				))}
				<span className="hub-count" role="status" aria-live="polite" data-total={total}>{count}</span>
			</div>
			{filtering && failed ? (
				<p className="hub-error" role="alert">
					{text.listFailed} <button type="button" className="hub-clear" onClick={retry}>{text.retry}</button>
				</p>
			) : null}
			{shown.length ? sections.map((s, i) => (
				<section key={s.value}>
					{s.label ? (
						<h2>
							{s.label}
							{!filtering && i === 0 && cont !== null && s.value === cont ? <> <span className="hub-cont">· {text.continued}</span></> : null}
						</h2>
					) : null}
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
			)) : loading ? null : (
				<p className="empty">
					{text.noResults}
					{filtering ? <> <button type="button" className="hub-clear" onClick={reset}>{text.clearFilters}</button></> : null}
				</p>
			)}
			{filtering && matches.length > shown.length ? (
				<button
					type="button" className="pager-more"
					onClick={() => {
						focusAt.current = shown.length;
						setLimit(l => l + STEP);
					}}
				>
					{text.showMore}
				</button>
			) : null}
			{filtering ? null : pager}
		</div>
	);
}
