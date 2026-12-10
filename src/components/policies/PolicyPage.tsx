import { SiteHeader } from '@/components/site/SiteHeader';
import { getGames } from '@/site/data/games';
import PRIVACY from '@/site/data/privacy-translations.json';
import { LANGUAGE_NAMES, UI_TRANSLATIONS, localizedPath, type Locale } from '@/site/i18n/ui';
import { preparePolicyHtml } from '@/site/lib/policy-presentation.mjs';
import { PolicyTocClose } from './PolicyTocClose';

export type PolicyId = keyof typeof PRIVACY;

/** One game's privacy policy in one language (PolicyPage.astro). */
export function PolicyPage({ lang, gameId }: { lang: Locale; gameId: PolicyId }) {
	const policy = PRIVACY[gameId];
	const game = getGames(lang).find(game => game.id === gameId)!;
	const t = UI_TRANSLATIONS[lang].policy;
	const document = preparePolicyHtml(policy.locales[lang]);
	const date = policy.locales.en.match(/\d{4}-\d{2}-\d{2}/)?.[0];
	const formattedDate = date ? new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)) : '';
	const toc = document.sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>);
	return (
		<>
			{/* eslint-disable-next-line @next/next/no-css-tags -- the shared legacy policy stylesheet in public/, as on the Astro site */}
			<link rel="stylesheet" href="/assets/css/policy-pages.css" precedence="policy" />
			<SiteHeader lang={lang} path={`/policies/${gameId}/`} />
			<main id="main-content" tabIndex={-1} className="legal-page">
				<a className="legal-back" href={localizedPath(lang, '/policies/')}><span aria-hidden="true">←</span>{t.title}</a>
				{/* eslint-disable-next-line @next/next/no-img-element -- pre-sized store icon */}
				<div className="legal-hero"><img className="legal-game-icon" src={game.icon} alt="" width="64" height="64" /><div><p className="legal-kicker">MILAAN GAMES / {UI_TRANSLATIONS[lang].footer.privacy}</p><h1 className="legal-title">{game.title}</h1><p className="legal-subtitle">{t.legal}</p></div></div>
				<details className="legal-mobile-toc"><summary>{t.contents}</summary><nav className="legal-toc" aria-label={t.contents}>{toc}</nav></details>
				<div className="legal-layout">
					<aside className="legal-sidebar"><p className="legal-sidebar-title">{t.contents}</p><nav className="legal-toc" aria-label={t.contents}>{toc}</nav><div className="legal-sidebar-source"><a href={policy.originalUrl}>{t.original} ↗</a></div></aside>
					<div className="legal-paper">
						<div className="legal-meta"><span className="legal-meta-date">{t.effective} <time dateTime={date}>{formattedDate}</time></span><span className="legal-status">{LANGUAGE_NAMES[lang]}</span></div>
						{lang !== 'en' && <p className="legal-note">{t.translationNote}</p>}
						<article className="policy-content" dangerouslySetInnerHTML={{ __html: document.html }} />
						<footer className="legal-paper-footer"><a href={policy.termsUrl}>{t.terms} ↗</a><a href="#main-content">{t.backTop} ↑</a></footer>
					</div>
				</div>
				<footer className="legal-bottom"><span>© {new Date().getFullYear()} Milaan Games</span><a href={localizedPath(lang)}>{t.back} ↗</a></footer>
			</main>
			<PolicyTocClose />
		</>
	);
}
