import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AboutSection } from '@/components/home/AboutSection';
import { GameExplorer } from '@/components/home/GameExplorer';
import { Hero } from '@/components/home/Hero';
import { StudioStats } from '@/components/home/StudioStats';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { getGames } from '@/site/data/games';
import { HTML_LANG, LOCALES, UI_TRANSLATIONS, isSiteLocale, localizedArcadePath, localizedGamePath, localizedPath, type Locale } from '@/site/i18n/ui';
import { metaDescription } from '@/site/lib/seo';
import { SITE, siteMetadata } from '@/site/seo';

// The studio home page in each site language (HomePage.astro).
export const dynamic = 'force-static';

export function generateStaticParams() {
	return LOCALES.map(lang => ({ lang }));
}

type Props = PageProps<'/[lang]'>;

async function siteLocale(params: Props['params']): Promise<Locale> {
	const { lang } = await params;
	if (!isSiteLocale(lang)) notFound();
	return lang;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const lang = await siteLocale(params);
	const t = UI_TRANSLATIONS[lang];
	const meta = siteMetadata({
		lang,
		path: '/',
		title: `Milaan Games | ${t.nav.games}`,
		description: metaDescription(t.footer.desc.length < 120 ? `${t.footer.desc} ${t.page.description}` : t.footer.desc),
	});
	// Search Console ownership, on the English home page only (as on the Astro site).
	const verification = process.env.GOOGLE_SITE_VERIFICATION?.trim();
	if (lang === 'en' && verification) meta.verification = { google: verification };
	return meta;
}

export default async function HomePage({ params }: Props) {
	const lang = await siteLocale(params);
	const games = getGames(lang);
	const t = UI_TRANSLATIONS[lang];
	const absolute = (path: string) => new URL(path, SITE).href;
	const structuredData = [
		{
			'@context': 'https://schema.org',
			'@type': 'Organization',
			'@id': `${absolute('/')}#organization`,
			name: 'Milaan Games',
			alternateName: ['Milaan', 'Lamian Games', 'Lamian Studio'],
			url: absolute('/'),
			logo: absolute('/favicon.svg'),
			email: 'support@lamian.dev',
			sameAs: ['https://play.google.com/store/apps/developer?id=Milaan'],
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: 'Milaan Games',
			url: absolute(localizedPath(lang)),
			inLanguage: HTML_LANG[lang],
			publisher: { '@id': `${absolute('/')}#organization` },
		},
		{
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			itemListElement: [
				...games.map((game, index) => ({ '@type': 'ListItem', position: index + 1, name: game.title, url: absolute(localizedGamePath(lang, game.id)) })),
				{ '@type': 'ListItem', position: games.length + 1, name: t.nav.arcade, url: absolute(localizedArcadePath(lang)) },
			],
		},
	];
	return (
		<>
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
			<SiteHeader lang={lang} path="/" />
			<main id="main-content" tabIndex={-1} className="relative z-10 space-y-14 sm:space-y-20">
				<Hero lang={lang} />
				<StudioStats lang={lang} />
				<div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
					<GameExplorer games={games} lang={lang} />
				</div>
				<AboutSection lang={lang} />
			</main>
			<SiteFooter lang={lang} path="/" />
		</>
	);
}
