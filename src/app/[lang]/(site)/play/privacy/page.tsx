import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import POLICY from '@/site/i18n/web-privacy.json';
import { isSiteLocale, localizedArcadePath, localizedPath, LOCALES, UI_TRANSLATIONS, type Locale } from '@/site/i18n/ui';
import { metaDescription, withBrand } from '@/site/lib/seo';
import { siteMetadata } from '@/site/seo';
import '@/site/styles/arcade.css';

// The web arcade's privacy policy (WebPrivacyPage.astro).

export const dynamic = 'force-static';

export function generateStaticParams() {
	return LOCALES.map(lang => ({ lang }));
}

type Props = PageProps<'/[lang]/play/privacy'>;
type Policy = { title: string; description: string; sections: { h: string; p: string[] }[] };
const policyFor = (lang: Locale) => ((POLICY as unknown as Record<string, Policy>)[lang] ?? POLICY.en) as Policy;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { lang } = await params;
	if (!isSiteLocale(lang)) return {};
	const policy = policyFor(lang);
	return siteMetadata({ lang, path: '/play/privacy/', title: withBrand(policy.title), description: metaDescription(policy.description), type: 'article' });
}

export default async function WebPrivacyPage({ params }: Props) {
	const { lang: raw } = await params;
	if (!isSiteLocale(raw)) notFound();
	const lang: Locale = raw;
	const policy = policyFor(lang);
	const t = UI_TRANSLATIONS[lang];
	const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${POLICY.effective}T00:00:00Z`));
	const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	// Paragraphs carry markdown-style [text](url) links; site paths are localized, outside links open in a new tab.
	const render = (text: string) => escape(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
		if (url.startsWith('/')) return `<a href="${localizedPath(lang, url)}">${label}</a>`;
		const external = /^https?:/.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
		return `<a href="${url}"${external}>${label}</a>`;
	});
	return (
		<>
			<SiteHeader lang={lang} path="/play/privacy/" />
			<main id="main-content" tabIndex={-1} className="web-privacy mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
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
				<article className="policy-content mt-8">
					{policy.sections.map(section => (
						<section key={section.h}>
							<h2>{section.h}</h2>
							{section.p.map((paragraph, i) => <p key={i} dangerouslySetInnerHTML={{ __html: render(paragraph) }} />)}
						</section>
					))}
				</article>
				<p className="mt-10 border-t border-slate-800 pt-6 text-sm"><a href={localizedPath(lang, '/policies/')} className="text-amber-400 hover:underline">{t.policy.title} →</a></p>
			</main>
			<SiteFooter lang={lang} path="/play/privacy/" />
		</>
	);
}
