import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { AdSenseScript, AdSlot } from '@/components/arcade/AdSlot';
import { ArcadeCard } from '@/components/arcade/ArcadeCard';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { hasAd } from '@/site/data/ads';
import { ARCADE_CATEGORIES, ARCADE_GAMES } from '@/site/data/arcade';
import { HTML_LANG, isSiteLocale, localizedArcadePath, LOCALES, UI_TRANSLATIONS, type Locale } from '@/site/i18n/ui';
import { metaDescription } from '@/site/lib/seo';
import { SITE, siteMetadata } from '@/site/seo';
import '@/site/styles/arcade.css';

// The web arcade's catalogue (ArcadePage.astro).

export const dynamic = 'force-static';

export function generateStaticParams() {
	return LOCALES.map(lang => ({ lang }));
}

type Props = PageProps<'/[lang]/play'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { lang } = await params;
	if (!isSiteLocale(lang)) return {};
	const a = UI_TRANSLATIONS[lang].arcade;
	return siteMetadata({
		lang,
		path: '/play/',
		title: `${a.metaTitle} | Milaan Games`,
		description: metaDescription(`${a.description} ${Object.values(a.categories).join(', ')}.`),
		image: '/media/arcade/tower-stack.jpg',
	});
}

export default async function ArcadePage({ params }: Props) {
	const { lang: raw } = await params;
	if (!isSiteLocale(raw)) notFound();
	const lang: Locale = raw;
	const a = UI_TRANSLATIONS[lang].arcade;
	const structuredData = {
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: a.metaTitle,
		description: a.description,
		url: new URL(localizedArcadePath(lang), SITE).href,
		inLanguage: HTML_LANG[lang],
		mainEntity: {
			'@type': 'ItemList',
			numberOfItems: ARCADE_GAMES.length,
			itemListElement: ARCADE_GAMES.map((game, index) => ({ '@type': 'ListItem', position: index + 1, name: game.title, url: new URL(localizedArcadePath(lang, game.id), SITE).href })),
		},
	};
	const sections = ARCADE_CATEGORIES.map(category => ({ category, games: ARCADE_GAMES.filter(game => game.category === category) }));
	return (
		<>
			<AdSenseScript enabled={hasAd('arcadeIndex')} />
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
			<SiteHeader lang={lang} path="/play/" />

			<main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
				<header className="max-w-2xl">
					<span className="section-kicker">{a.kicker}</span>
					<h1 className="section-title">{a.title}</h1>
					<p className="section-description">{a.description}</p>
				</header>

				<nav className="arcade-jump mt-8" aria-label={a.kicker}>
					{sections.map(({ category, games }) => <a key={category} href={`#${category}`}>{a.categories[category]} <span>{games.length}</span></a>)}
				</nav>

				{sections.map(({ category, games }, index) => (
					<Fragment key={category}>
						<section id={category} className="mt-12" aria-labelledby={`${category}-title`}>
							<h2 id={`${category}-title`} className="arcade-section-title">{a.categories[category]}</h2>
							<ul className="arcade-grid mt-6" role="list">
								{games.map(game => <ArcadeCard key={game.id} lang={lang} game={game} heading="h3" />)}
							</ul>
						</section>
						{/* Two units in the catalogue: after the first section and after the middle one. */}
						{(index === 0 || index === 3) && <AdSlot lang={lang} placement="arcadeIndex" className="mt-12" />}
					</Fragment>
				))}
				<p className="mt-10 text-xs text-slate-400">{a.tip} · <a href={localizedArcadePath(lang, 'privacy')} className="underline underline-offset-4 hover:text-amber-400">{UI_TRANSLATIONS[lang].footer.privacy}</a></p>
			</main>

			<SiteFooter lang={lang} path="/play/" />
		</>
	);
}
