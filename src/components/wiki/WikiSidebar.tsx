import { typeLabel } from '@/lib/labels';
import { mediaUrl, refPath, wikiPath } from '@/lib/paths';
import { ui } from '@/lib/ui';
import type { Card, TypeSchema, WikiMeta } from '@/lib/wiki';

// A glyph per section, so the list scans quickly; unknown types get a dot.
const ICONS: Record<string, string> = {
	missions: '🎯', characters: '👥', animals: '🐊', weapons: '🔫', vehicles: '🚗', guides: '📘', challenges: '🏁',
	cheats: '🎮', collectibles: '🃏', map: '🗺️', places: '📍', story: '📖', 'patch-notes': '📝',
	fish: '🐟', bugs: '🐞', 'shore-creatures': '🦀', crops: '🌾', flowers: '🌸', recipes: '🍲', furniture: '🛋️',
	clothes: '👗', outfits: '🎀', vignettes: '🖼️', neighbors: '🏡', events: '🎉', 'starsea-map': '🌌',
	page: '✦', home: '🏠',
};

export type SidebarProps = {
	meta: WikiMeta;
	lang: string;
	terms: Record<string, string>;
	/** The section the current page belongs to: a type, "page/<slug>", or "home". */
	active: string;
	/** True when the current page is that section's own hub (or page), for aria-current. */
	exact: boolean;
	sections: TypeSchema[];
	counts: Record<string, number>;
	pages: Card[];
	image: string | null;
	other: { name: string; href: string } | null;
	studioHref: string;
};

/**
 * The wiki's navigation: identity, search, sections and pages. A sticky column on wide screens, a drawer opened
 * from the header's sections button on narrow ones (behaviour: site/client/wiki-nav.ts).
 */
export function WikiSidebar({ meta, lang, terms, active, exact, sections, counts, pages, image, other, studioHref }: SidebarProps) {
	const t = ui(lang);
	const current = (key: string) => (key === active ? { 'aria-current': exact ? ('page' as const) : ('location' as const) } : {});
	const img = mediaUrl(image);
	return (
		<>
			<aside id="wiki-nav" className="wiki-nav" aria-label={`${meta.name}: ${t.sections}`}>
				<div className="wiki-nav-head">
					<a className="wiki-id" href={wikiPath(lang, meta.id, '')}>
						{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
						{img ? <img src={img} alt="" width={44} height={44} /> : <span className="wiki-id-mark" aria-hidden="true">✦</span>}
						<span>{meta.name}</span>
					</a>
					<button type="button" className="wiki-nav-close" data-wiki-nav-close aria-label={t.close}>
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
					</button>
				</div>

				<div className="wiki-search" role="search">
					<label className="sr-only" htmlFor="wiki-search-input">{t.searchWiki}</label>
					<svg className="wiki-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
					<input
						id="wiki-search-input" type="search" placeholder={t.searchWiki} autoComplete="off" spellCheck={false}
						data-index={`/wiki-index/${meta.id}.${lang}.json?v=${meta.version}`} data-lang={lang}
						role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wiki-search-results"
					/>
					<kbd className="wiki-search-kbd" aria-hidden="true" data-shortcut>⌘K</kbd>
					<ul id="wiki-search-results" className="wiki-search-results" role="listbox" aria-label={t.searchWiki} hidden />
					<p className="wiki-search-empty" role="status" hidden data-empty={t.noMatches} data-failed={t.searchFailed} data-retry={t.retry}>{t.noMatches}</p>
				</div>

				<nav className="wiki-nav-list" aria-label={t.sections}>
					<p className="wiki-nav-label">{t.sections}</p>
					<ul>
						<li><a href={wikiPath(lang, meta.id, '')} {...current('home')}><span className="wiki-nav-icon" aria-hidden="true">{ICONS.home}</span><span className="wiki-nav-text">{t.overview}</span></a></li>
						{sections.map(s => (
							<li key={s.type}>
								<a href={refPath(meta, lang, `${s.type}/`)} {...current(s.type)}>
									<span className="wiki-nav-icon" aria-hidden="true">{ICONS[s.type] ?? '•'}</span>
									<span className="wiki-nav-text">{typeLabel(terms, s.type)}</span>
									{counts[s.type] ? <span className="wiki-nav-count">{counts[s.type].toLocaleString(lang)}</span> : null}
								</a>
							</li>
						))}
					</ul>
					{pages.length ? (
						<>
							<p className="wiki-nav-label">{t.pages}</p>
							<ul>
								{pages.map(p => (
									<li key={p.slug}>
										<a href={refPath(meta, lang, `page/${p.slug}`)} {...current(`page/${p.slug}`)}>
											<span className="wiki-nav-icon" aria-hidden="true">{ICONS.page}</span>
											<span className="wiki-nav-text">{p.name}</span>
										</a>
									</li>
								))}
							</ul>
						</>
					) : null}
				</nav>

				<div className="wiki-nav-foot">
					{other ? <a href={other.href}><span aria-hidden="true">⇄</span> {other.name}</a> : null}
					<a href={studioHref}><span aria-hidden="true">←</span> Milaan Games</a>
				</div>
			</aside>
			<div className="wiki-nav-backdrop" data-wiki-nav-close hidden />
			{/* The search palette (Cmd/Ctrl+K, "/", or the header's search button); behaviour: site/client/wiki-nav.ts. */}
			<dialog id="wiki-palette" className="wiki-palette" aria-label={t.searchWiki}>
				<div className="wiki-palette-field">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
					<input
						id="wiki-palette-input" type="text" placeholder={t.searchWiki} aria-label={t.searchWiki} autoComplete="off" spellCheck={false}
						role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wiki-palette-results"
					/>
					<button type="button" className="wiki-palette-close" data-wiki-palette-close aria-label={t.close}><kbd>esc</kbd></button>
				</div>
				<ul id="wiki-palette-results" className="wiki-palette-results" role="listbox" aria-label={t.searchWiki} />
				<p className="wiki-palette-empty" role="status" hidden data-empty={t.noMatches} data-failed={t.searchFailed} data-retry={t.retry}>{t.noMatches}</p>
				<p className="wiki-palette-hint" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd></span><span><kbd>↵</kbd></span><span><kbd>esc</kbd></span></p>
			</dialog>
		</>
	);
}
