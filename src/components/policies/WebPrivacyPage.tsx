import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import POLICY from '@/site/i18n/web-privacy.json';
import { UI_TRANSLATIONS, localizedArcadePath, localizedPath, type Locale } from '@/site/i18n/ui';
import { metaDescription, withBrand } from '@/site/lib/seo';
import './web-privacy.css';

// The web games' privacy policy (WebPrivacyPage.astro), shown at /play/privacy/.

type Policy = { title: string; description: string; sections: { h: string; p: string[] }[] };
const policyFor = (lang: Locale) => ((POLICY as unknown as Record<string, Policy>)[lang] ?? POLICY.en) as Policy;

/** Title and description for the page's metadata (siteMetadata with type 'article'). */
export function webPrivacyMeta(lang: Locale) {
	const policy = policyFor(lang);
	return { title: withBrand(policy.title), description: metaDescription(policy.description) };
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function WebPrivacyPage({ lang }: { lang: Locale }) {
	const policy = policyFor(lang);
	const t = UI_TRANSLATIONS[lang];
	const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${POLICY.effective}T00:00:00Z`));
	// Paragraphs carry markdown-style [text](url) links; site paths are localized, outside links open in a new tab.
	const render = (text: string) => escape(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
		if (url.startsWith('/')) return `<a href="${localizedPath(lang, url)}">${label}</a>`;
		const external = /^https?:/.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
		return `<a href="${url}"${external}>${label}</a>`;
	});
	return (
		<>
			<SiteHeader lang={lang} path="/play/privacy/" />
			<main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
				<nav aria-label="Breadcrumb">
					<ol className="flex flex-wrap gap-2 text-xs text-slate-400">
						<li><a href={localizedPath(lang)} className="hover:text-amber-400">{t.page.home}</a></li>
						<li aria-hidden="true">/</li>
						<li><a href={localizedArcadePath(lang)} className="hover:text-amber-400">{t.nav.arcade}</a></li>
						<li aria-hidden="true">/</li>
						<li aria-current="page" className="text-slate-200">{policy.title}</li>
					</ol>
				</nav>
				<header className="mt-8">
					<span className="section-kicker">MILAAN GAMES</span>
					<h1 className="section-title">{policy.title}</h1>
					<p className="mt-3 text-sm text-slate-400">{t.policy.effective} <time dateTime={POLICY.effective}>{date}</time></p>
				</header>
				<article className="policy-content web-policy mt-8">
					{policy.sections.map((section, i) => (
						<section key={i}>
							<h2>{section.h}</h2>
							{section.p.map((paragraph, j) => <p key={j} dangerouslySetInnerHTML={{ __html: render(paragraph) }} />)}
						</section>
					))}
				</article>
				<p className="mt-10 border-t border-slate-800 pt-6 text-sm"><a href={localizedPath(lang, '/policies/')} className="text-amber-400 hover:underline">{t.policy.title} →</a></p>
			</main>
			<SiteFooter lang={lang} path="/play/privacy/" />
		</>
	);
}
