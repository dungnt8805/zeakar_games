import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AsterPlayable } from '@/components/games/AsterPlayable';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { StoreButtons } from '@/components/site/StoreButtons';
import { ARCADE_GAMES } from '@/site/data/arcade';
import { getGames, type Game } from '@/site/data/games';
import { HTML_LANG, LOCALES, UI_TRANSLATIONS, isSiteLocale, localizedArcadePath, localizedGamePath, localizedPath, localizedPolicyPath, type Locale } from '@/site/i18n/ui';
import { metaDescription, withBrand } from '@/site/lib/seo';
import { SITE, siteMetadata } from '@/site/seo';

// One page per Google Play game and site language (GamePage.astro).
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
	return LOCALES.flatMap(lang => getGames(lang).map(game => ({ lang, game: game.id })));
}

type Props = PageProps<'/[lang]/games/[game]'>;

async function load(params: Props['params']): Promise<{ lang: Locale; game: Game }> {
	const { lang, game: id } = await params;
	if (!isSiteLocale(lang)) notFound();
	const game = getGames(lang).find(entry => entry.id === id);
	if (!game) notFound();
	return { lang, game };
}

// Games with an App Store page (not the bare apps.apple.com placeholder) are offered on both platforms.
const onAppStore = (game: Game) => /^https:\/\/apps\.apple\.com\/[^?#]*id\d+/.test(game.appStoreUrl);

// Short store blurbs get the tagline and first features so every locale has a useful snippet.
function blurb(lang: Locale, game: Game) {
	const t = UI_TRANSLATIONS[lang];
	return [game.description, game.tagline !== game.description ? game.tagline : '', ...game.features.slice(0, 2), t.page.freeOnPlay]
		.filter(Boolean)
		.reduce((text, part) => {
			if (text.length >= 140) return text;
			const cjk = lang === 'zh' || lang === 'ja';
			const ended = /[.!?。！？]$/.test(text);
			return `${text}${cjk ? (ended ? '' : '。') : lang === 'th' ? ' ' : ended ? ' ' : '. '}${part}`;
		});
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { lang, game } = await load(params);
	const t = UI_TRANSLATIONS[lang];
	return siteMetadata({
		lang,
		path: `/games/${game.id}/`,
		title: withBrand((onAppStore(game) ? t.page.gameTitleIos : t.page.gameTitle).replace('{game}', game.title)),
		description: metaDescription(blurb(lang, game)),
		image: game.banner,
	});
}

export default async function GamePage({ params }: Props) {
	const { lang, game } = await load(params);
	const t = UI_TRANSLATIONS[lang];
	const pageUrl = new URL(localizedGamePath(lang, game.id), SITE).href;
	const absolute = (path: string) => new URL(path, SITE).href;
	const structuredData = [
		{
			'@context': 'https://schema.org',
			'@type': 'MobileApplication',
			name: game.title,
			description: game.description,
			url: pageUrl,
			installUrl: game.googlePlayUrl,
			sameAs: onAppStore(game) ? [game.googlePlayUrl, game.appStoreUrl] : game.googlePlayUrl,
			image: absolute(game.icon),
			screenshot: game.screenshots.slice(0, 5).map(absolute),
			operatingSystem: onAppStore(game) ? 'ANDROID, IOS' : 'ANDROID',
			applicationCategory: 'GameApplication',
			genre: game.categoryLabel,
			contentRating: game.ageRating,
			inLanguage: HTML_LANG[lang],
			offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
			publisher: { '@type': 'Organization', name: 'Milaan Games', url: absolute('/') },
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Milaan Games', item: absolute(localizedPath(lang)) },
				{ '@type': 'ListItem', position: 2, name: t.nav.games, item: `${absolute(localizedPath(lang))}#games` },
				{ '@type': 'ListItem', position: 3, name: game.title, item: pageUrl },
			],
		},
	];
	const screenshots = [...new Set([game.banner, ...game.screenshots])];
	// Aster Strike has its own inline player below; other games link to their arcade version.
	const miniGame = game.id === 'aster-strike' ? undefined : ARCADE_GAMES.find(entry => entry.gameId === game.id);
	const path = `/games/${game.id}/`;
	return (
		<>
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
			<SiteHeader lang={lang} path={path} />
			<main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-10 px-5 py-10 sm:px-8 sm:py-14">
				<nav aria-label="Breadcrumb">
					<ol className="flex flex-wrap gap-2 text-xs text-slate-400">
						<li><a href={localizedPath(lang)} className="hover:text-amber-400">{t.page.home}</a></li>
						<li aria-hidden="true">/</li>
						<li><a href={`${localizedPath(lang)}#games`} className="hover:text-amber-400">{t.nav.games}</a></li>
						<li aria-hidden="true">/</li>
						<li aria-current="page" className="text-slate-200">{game.title}</li>
					</ol>
				</nav>

				<header className="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-5 sm:p-8">
					<div className="flex flex-wrap items-center gap-4 sm:gap-6">
						{/* eslint-disable-next-line @next/next/no-img-element -- static store art, sized like the Astro page */}
						<img src={game.icon} alt="" width="80" height="80" className="rounded-2xl" />
						<div>
							<p className="section-kicker">{game.categoryLabel}</p>
							<h1 className="font-display text-3xl font-bold text-white sm:text-5xl">{game.title}</h1>
						</div>
					</div>
					<p className="max-w-3xl text-lg font-semibold text-amber-300">{game.tagline}</p>
					<p className="max-w-3xl leading-relaxed text-slate-300">{game.description}</p>
					<StoreButtons lang={lang} googlePlayUrl={game.googlePlayUrl} appStoreUrl={game.appStoreUrl} size="lg" />
					{miniGame && <a href={localizedArcadePath(lang, miniGame.id)} className="inline-flex items-center gap-2 text-sm font-semibold text-amber-400 hover:underline"><span aria-hidden="true">▶</span> {t.arcade.miniCta}: {miniGame.title}</a>}
				</header>

				{game.id === 'aster-strike' && <AsterPlayable lang={lang} title={game.title} />}

				<section aria-labelledby="screenshots-title" className="space-y-4">
					<h2 id="screenshots-title" className="section-title">{t.page.screenshot}</h2>
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
						{screenshots.map((shot, index) => (
							// eslint-disable-next-line @next/next/no-img-element -- static store screenshots, lazy like the Astro page
							<img
								key={shot}
								src={shot}
								alt={`${game.title} — ${t.page.screenshot} ${index + 1}`}
								loading="lazy"
								decoding="async"
								className="aspect-[4/5] w-full rounded-xl border border-slate-800 bg-slate-950 object-contain"
							/>
						))}
					</div>
				</section>

				<div className="grid items-start gap-6 md:grid-cols-3">
					<section aria-labelledby="about-game-title" className="space-y-4 md:col-span-2">
						<h2 id="about-game-title" className="section-title">{t.modal.aboutGame}</h2>
						{game.longDescription.split(/\n\s*\n/).map((paragraph, i) => (
							<p key={i} className="whitespace-pre-line leading-relaxed text-slate-300">{paragraph}</p>
						))}
						<a href={game.policyPage ? localizedPolicyPath(lang, game.id) : game.privacyUrl} className="inline-block text-sm text-amber-400 underline underline-offset-4">{t.policy.title}</a>
					</section>
					<section aria-labelledby="highlights-title" className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
						<h2 id="highlights-title" className="text-lg font-semibold text-white">{t.modal.highlights}</h2>
						<ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
							{game.features.map(feature => <li key={feature}>{feature}</li>)}
						</ul>
					</section>
				</div>
			</main>
			<SiteFooter lang={lang} path={path} />
		</>
	);
}
