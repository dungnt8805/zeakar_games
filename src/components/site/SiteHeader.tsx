import { mediaUrl } from '@/lib/paths';
import { headerText } from '@/site/i18n/header';
import { chromeText, localizedPath, siteLang, type ChromeLocale } from '@/site/i18n/ui';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PlayerAccount } from './PlayerAccount';
import { ThemeSwitcher } from './ThemeSwitcher';

/** On wiki pages the header adds the wiki's name after the studio mark, a search button and, on narrow screens,
 * the button that opens the wiki's sidebar (components/wiki/WikiSidebar.tsx). */
export type WikiHeader = { name: string; href: string; sections: string; search: string };

const STORE = 'https://play.google.com/store/apps/developer?id=Milaan';

// Pictures for the Wikis menu (the wikis' own home art, served from the media domain).
const WIKI_ART = {
	'petit-planet': '/media/petit-planet/ui/hero_planet.webp',
	gta6: '/media/gta6/people/jason-and-lucia/09.webp',
	ananta: '/media/ananta/ui/menu.webp',
	'nexus-anima': '/media/nexus-anima/ui/menu.webp',
};

const Caret = () => <svg className="nav-caret" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" /></svg>;
const ICONS = {
	featured: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />,
	catalog: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
	arcade: <><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="12" r=".6" fill="currentColor" /><circle cx="17.5" cy="14" r=".6" fill="currentColor" /></>,
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;
const PlayMark = () => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4.2v15.6a1.2 1.2 0 0 0 1.8 1l13-7.8a1.2 1.2 0 0 0 0-2l-13-7.8A1.2 1.2 0 0 0 6 4.2z" /></svg>;

/**
 * The site header, the same on every page: studio mark (plus the wiki's name on wiki pages), grouped navigation
 * (Games, Wikis, About), then account, language (two-letter code), theme and Google Play as compact controls.
 * path: the page's path without its language prefix; locales: languages the page exists in.
 * Behaviour: site/client/chrome.ts (menus, mobile sheet) and wiki-nav.ts (wiki drawer, search palette).
 */
export function SiteHeader({ lang = 'en', path, locales, wiki }: { lang?: ChromeLocale; path: string; locales?: readonly ChromeLocale[]; wiki?: WikiHeader }) {
	const t = chromeText(lang).nav;
	const page = chromeText(lang).page;
	const h = headerText(lang);
	// Site pages only exist in the site's languages; the GTA 6 wiki's extra languages link to the English ones.
	const site = siteLang(lang);
	const home = localizedPath(site);
	const sectionBase = path === '/' ? '' : home;
	const games = [
		{ href: `${sectionBase}#featured`, label: t.featured, desc: h.featuredDesc, icon: 'featured' as const },
		{ href: `${sectionBase}#games`, label: t.games, desc: h.catalogDesc, icon: 'catalog' as const },
		{ href: localizedPath(site, '/play/'), label: t.arcade, desc: h.arcadeDesc, icon: 'arcade' as const },
	];
	const wikis = [
		{ id: 'petit-planet', href: localizedPath(site, '/petit-planet/'), label: 'Petit Planet', desc: h.ppDesc, art: mediaUrl(WIKI_ART['petit-planet']) },
		{ id: 'gta6', href: localizedPath(lang, '/gta6/'), label: 'GTA 6', desc: h.gtaDesc, art: mediaUrl(WIKI_ART.gta6) },
		{ id: 'ananta', href: localizedPath(site, '/ananta/'), label: 'Ananta', desc: h.anantaDesc, art: mediaUrl(WIKI_ART.ananta) },
		{ id: 'nexus-anima', href: localizedPath(site, '/nexus-anima/'), label: 'Honkai: Nexus Anima', desc: h.nexusAnimaDesc, art: mediaUrl(WIKI_ART['nexus-anima']) },
	];
	const section = wiki ? 'wikis' : /^\/(play|games)\//.test(path) ? 'games' : null;
	const about = `${sectionBase}#about`;

	const wikiCard = (w: (typeof wikis)[number], className: string) => (
		<a key={w.id} href={w.href} className={className} aria-current={wiki && path.startsWith(`/${w.id}/`) ? 'page' : undefined}>
			{/* eslint-disable-next-line @next/next/no-img-element -- media is served pre-sized from R2 */}
			{w.art ? <img src={w.art} alt="" width={56} height={56} loading="lazy" /> : null}
			<span><strong>{w.label} Wiki</strong><small>{w.desc}</small></span>
		</a>
	);

	return (
		<header className={`site-header${wiki ? ' site-header--wiki' : ''}`}>
			<div className="header-inner">
				<div className="header-start">
					<a href={home} className="studio-brand" aria-label={`Milaan Games — ${page.home}`}>
						<span className="brand-symbol" aria-hidden="true">m<span>✦</span></span>
						<span className="brand-word">MILAAN{wiki ? null : <span className="brand-subtitle">GAMES STUDIO</span>}</span>
					</a>
					{wiki ? (
						<>
							<span className="wiki-crumb-sep" aria-hidden="true">/</span>
							<a href={wiki.href} className="wiki-crumb-name">{wiki.name}</a>
						</>
					) : null}
				</div>

				<nav className="desktop-nav" aria-label={page.mainNav}>
					<details className={`nav-menu${section === 'games' ? ' is-active' : ''}`}>
						<summary>{h.games}<Caret /></summary>
						<div className="nav-panel">
							{games.map(g => (
								<a key={g.href} href={g.href} className="nav-item">
									<span className="nav-item-icon"><Icon name={g.icon} /></span>
									<span><strong>{g.label}</strong><small>{g.desc}</small></span>
								</a>
							))}
						</div>
					</details>
					<details className={`nav-menu${section === 'wikis' ? ' is-active' : ''}`}>
						<summary>{h.wikis}<Caret /></summary>
						<div className="nav-panel nav-panel--wikis">{wikis.map(w => wikiCard(w, 'nav-wiki'))}</div>
					</details>
					<a href={about} className="nav-link">{t.about}</a>
				</nav>

				<div className="header-actions">
					{wiki ? (
						<button type="button" className="wiki-search-open icon-btn" data-wiki-palette-open aria-haspopup="dialog" aria-label={wiki.search}>
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
						</button>
					) : null}
					<PlayerAccount lang={lang} />
					<LanguageSwitcher currentLang={lang} path={path} locales={locales} compact />
					<ThemeSwitcher currentLang={lang} />
					<a href={STORE} target="_blank" rel="noopener noreferrer" className="header-store"><PlayMark /><span>Google Play</span></a>
					{wiki ? (
						<button type="button" id="wiki-nav-toggle" className="wiki-nav-toggle" aria-controls="wiki-nav" aria-expanded="false" aria-label={wiki.sections}>
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h16" /></svg>
							<span>{wiki.sections}</span>
						</button>
					) : (
						<button type="button" id="mobile-menu-btn" className="menu-toggle icon-btn" aria-controls="mobile-menu" aria-expanded="false" aria-label={page.openMenu}>
							<svg className="menu-open-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
							<svg className="menu-close-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
						</button>
					)}
				</div>
			</div>

			{wiki ? null : (
				<nav id="mobile-menu" className="mobile-menu" hidden aria-label={page.mobileNav}>
					<p className="mobile-menu-label">{h.games}</p>
					{games.map(g => (
						<a key={g.href} href={g.href} className="nav-item">
							<span className="nav-item-icon"><Icon name={g.icon} /></span>
							<span><strong>{g.label}</strong><small>{g.desc}</small></span>
						</a>
					))}
					<p className="mobile-menu-label">{h.wikis}</p>
					<div className="mobile-wikis">{wikis.map(w => wikiCard(w, 'nav-wiki'))}</div>
					<div className="mobile-menu-foot">
						<a href={about} className="mobile-menu-about">{t.about}</a>
						<a href={STORE} target="_blank" rel="noopener noreferrer" className="header-store header-store--block"><PlayMark /><span>Google Play</span></a>
					</div>
				</nav>
			)}
		</header>
	);
}
