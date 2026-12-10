import { chromeText, localizedPath, siteLang, type ChromeLocale } from '@/site/i18n/ui';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PlayerAccount } from './PlayerAccount';
import { ThemeSwitcher } from './ThemeSwitcher';

/** On wiki pages the header shrinks to the studio mark, the wiki's name and the account/language/theme controls;
 * the wiki's own navigation is its sidebar (components/wiki/WikiSidebar.tsx), opened by the sections button on
 * narrow screens. */
export type WikiHeader = { name: string; href: string; sections: string; search: string };

/**
 * The site header (Navbar.astro). path: the page's path without its language prefix; locales: languages the
 * language picker offers for this page (default: the site's seven). Behaviour: site/client/chrome.ts.
 */
export function SiteHeader({ lang = 'en', path, locales, wiki }: { lang?: ChromeLocale; path: string; locales?: readonly ChromeLocale[]; wiki?: WikiHeader }) {
	const t = chromeText(lang).nav;
	const page = chromeText(lang).page;
	// Site pages only exist in the site's languages; the GTA 6 wiki's extra languages link to the English ones.
	const site = siteLang(lang);
	if (wiki) {
		return (
			<header className="site-header site-header--wiki">
				<div className="header-inner">
					<div className="wiki-crumb">
						<a href={localizedPath(site)} className="studio-brand" aria-label={`Milaan Games — ${page.home}`}><span className="brand-symbol" aria-hidden="true">m<span>✦</span></span><span className="wiki-crumb-studio">MILAAN</span></a>
						<span className="wiki-crumb-sep" aria-hidden="true">/</span>
						<a href={wiki.href} className="wiki-crumb-name">{wiki.name}</a>
					</div>
					<div className="header-actions">
						<button type="button" className="wiki-search-open" data-wiki-palette-open aria-haspopup="dialog" aria-label={wiki.search}>
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
						</button>
						<PlayerAccount lang={lang} />
						<LanguageSwitcher currentLang={lang} path={path} locales={locales} compact />
						<ThemeSwitcher currentLang={lang} />
						<button type="button" id="wiki-nav-toggle" className="wiki-nav-toggle" aria-controls="wiki-nav" aria-expanded="false" aria-label={wiki.sections}>
							<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h16" /></svg>
							<span>{wiki.sections}</span>
						</button>
					</div>
				</div>
			</header>
		);
	}
	const sectionBase = path === '/' ? '' : localizedPath(site);
	const links = [
		{ href: `${sectionBase}#featured`, label: t.featured },
		{ href: `${sectionBase}#games`, label: t.games },
		{ href: localizedPath(site, '/play/'), label: t.arcade },
		{ href: localizedPath(site, '/petit-planet/'), label: 'Petit Planet' },
		{ href: localizedPath(lang, '/gta6/'), label: 'GTA 6' },
		{ href: `${sectionBase}#about`, label: t.about },
	];
	return (
		<header className="site-header">
			<div className="header-inner">
				<a href={localizedPath(site)} className="studio-brand" aria-label={`Milaan Games — ${page.home}`}><span className="brand-symbol" aria-hidden="true">m<span>✦</span></span><span>MILAAN<span className="brand-subtitle">GAMES STUDIO</span></span></a>
				<nav className="desktop-nav" aria-label={page.mainNav}>{links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
				<div className="header-actions"><PlayerAccount lang={lang} /><LanguageSwitcher currentLang={lang} path={path} locales={locales} /><ThemeSwitcher currentLang={lang} /><a href="https://play.google.com/store/apps/developer?id=Milaan" target="_blank" rel="noopener noreferrer" className="header-store">Google Play <span aria-hidden="true">↗</span></a><button id="mobile-menu-btn" className="menu-toggle" aria-controls="mobile-menu" aria-expanded="false" aria-label={page.openMenu}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button></div>
			</div>
			<nav id="mobile-menu" className="mobile-menu" hidden aria-label={page.mobileNav}>{links.map(link => <a key={link.href} href={link.href}>{link.label}<span aria-hidden="true">↗</span></a>)}<a href="https://play.google.com/store/apps/developer?id=Milaan" target="_blank" rel="noopener noreferrer">Google Play ↗</a></nav>
		</header>
	);
}
