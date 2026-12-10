import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdSenseScript, AdSlot } from '@/components/arcade/AdSlot';
import { ArcadeCard } from '@/components/arcade/ArcadeCard';
import { ArcadeClient } from '@/components/arcade/ArcadeClient';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { StoreButtons } from '@/components/site/StoreButtons';
import { hasAd } from '@/site/data/ads';
import { ARCADE_GAMES, arcadeCover, playableUrl, type ArcadeGame } from '@/site/data/arcade';
import { getGames } from '@/site/data/games';
import { LEADERBOARDS } from '@/site/data/leaderboards';
import CONTENT from '@/site/i18n/arcade-games.json';
import PLAYER from '@/site/i18n/player.json';
import { HTML_LANG, isSiteLocale, localizedArcadePath, localizedGamePath, localizedPath, LOCALES, UI_TRANSLATIONS, type Locale } from '@/site/i18n/ui';
import { metaDescription, withBrand } from '@/site/lib/seo';
import { SITE, siteMetadata } from '@/site/seo';
import '@/site/styles/arcade.css';

// One web game (ArcadeGamePage.astro): the playable in an iframe, its guide, leaderboard and the other games.

export const dynamic = 'force-static';

export function generateStaticParams() {
	return LOCALES.flatMap(lang => ARCADE_GAMES.map(game => ({ lang, game: game.id })));
}

type Props = PageProps<'/[lang]/play/[game]'>;
type Content = Record<string, Record<string, { intro: string; howTo: string[]; features: string[] }>>;

async function load(params: Props['params']) {
	const { lang, game: id } = await params;
	const game = ARCADE_GAMES.find(entry => entry.id === id);
	if (!isSiteLocale(lang) || !game) return null;
	const content = (CONTENT as Content)[lang]?.[game.id] ?? (CONTENT as Content).en[game.id];
	return { lang, game, content, heading: UI_TRANSLATIONS[lang].arcade.playTitle.replace('{game}', game.title) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const data = await load(params);
	if (!data) return {};
	return siteMetadata({
		lang: data.lang,
		path: `/play/${data.game.id}/`,
		title: withBrand(data.heading),
		description: metaDescription(data.content.intro),
		image: arcadeCover(data.game),
	});
}

export default async function ArcadeGamePage({ params }: Props) {
	const data = await load(params);
	if (!data) notFound();
	const { lang, game, content, heading } = data;
	return <GamePage lang={lang} game={game} content={content} heading={heading} />;
}

function GamePage({ lang, game, content, heading }: { lang: Locale; game: ArcadeGame; content: Content[string][string]; heading: string }) {
	const t = UI_TRANSLATIONS[lang];
	const a = t.arcade;
	const text = (a.games as Record<string, { tag: string; desc: string }>)[game.id];
	const store = game.gameId ? getGames(lang).find(entry => entry.id === game.gameId) : undefined;
	const pageUrl = new URL(localizedArcadePath(lang, game.id), SITE).href;
	const cover = new URL(arcadeCover(game), SITE).href;
	const others = ARCADE_GAMES.filter(entry => entry.id !== game.id);
	const board = LEADERBOARDS[game.id];
	const p = PLAYER[lang];
	const path = `/play/${game.id}/`;

	const structuredData = [
		{
			'@context': 'https://schema.org',
			'@type': 'VideoGame',
			name: game.title,
			description: content.intro,
			url: pageUrl,
			image: cover,
			inLanguage: HTML_LANG[lang],
			genre: text.tag.split(' · ')[0],
			gamePlatform: 'Web browser',
			applicationCategory: 'Game',
			operatingSystem: 'Any',
			isAccessibleForFree: true,
			publisher: { '@type': 'Organization', name: 'Milaan Games', url: new URL('/', SITE).href },
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Milaan Games', item: new URL(localizedPath(lang), SITE).href },
				{ '@type': 'ListItem', position: 2, name: t.nav.arcade, item: new URL(localizedArcadePath(lang), SITE).href },
				{ '@type': 'ListItem', position: 3, name: game.title, item: pageUrl },
			],
		},
	];

	return (
		<>
			<AdSenseScript enabled={hasAd('gameSidebar') || hasAd('gameBottom')} />
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
			<SiteHeader lang={lang} path={path} />

			<main id="main-content" tabIndex={-1} className="play-page mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
				<nav aria-label="Breadcrumb" className="breadcrumb">
					<ol>
						<li><a href={localizedPath(lang)}>{t.page.home}</a></li>
						<li><a href={localizedArcadePath(lang)}>{t.nav.arcade}</a></li>
						<li aria-current="page">{game.title}</li>
					</ol>
				</nav>

				<div className={game.portraitOnly ? 'play-layout' : 'play-layout is-wide'}>
					<header className="play-head">
						<p className="section-kicker">{text.tag}</p>
						<h1 className="section-title">{heading}</h1>
					</header>

					<div className="play-stage">
						<div className="play-frame" id="play-frame" data-portrait={game.portraitOnly ? '' : undefined}>
							<div className="play-bar">
								<span>{game.title}</span>
								<button type="button" id="play-exit">{a.exitFullscreen} <span aria-hidden="true">✕</span></button>
							</div>
							<iframe data-src={playableUrl(game, lang)} data-game={game.id} title={game.title} sandbox={game.sandbox} allow="fullscreen"></iframe>
							{/* Guests start the game at once; signed-in players wait (briefly) for their synced save to be restored first. */}
							<script dangerouslySetInnerHTML={{ __html: "(() => { const f = document.currentScript.previousElementSibling; let signedIn = false; try { signedIn = !!localStorage.getItem('lamian.player'); } catch {} if (!signedIn) f.src = f.dataset.src; })();" }} />
							{game.portraitOnly && (
								<div className="rotate-hint" role="status">
									<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="15" y="6" width="18" height="32" rx="3" /><path d="M22 33h4" /><path d="M38 20a14 14 0 0 1-4 14m0 0v-5m0 5h-5" /></svg>
									<p>{a.rotateHint}</p>
								</div>
							)}
						</div>
						<button type="button" className="play-tool" id="play-fullscreen"><span aria-hidden="true">⛶</span> {a.fullscreen}</button>
					</div>

					<div className="play-info">
						<p className="play-intro">{content.intro}</p>
						{board && (
							<section className="board" id="leaderboard" aria-labelledby="board-title" data-game={game.id} data-order={board.order} data-unit={board.unit ?? ''} data-locale={HTML_LANG[lang]}>
								<div className="board-head">
									<h2 id="board-title" className="play-subtitle">{p.leaderboard}</h2>
									<div className="board-tabs" role="group" aria-label={p.leaderboard}>
										<button type="button" data-period="day">{p.today}</button>
										<button type="button" data-period="week" aria-pressed="true">{p.thisWeek}</button>
										<button type="button" data-period="all">{p.allTime}</button>
									</div>
								</div>
								<ol className="board-list" aria-live="polite"></ol>
								<p className="board-empty" hidden>{p.emptyBoard}</p>
								<p className="board-mine"></p>
								<button type="button" className="board-signin" hidden>{p.signInToRank}</button>
							</section>
						)}
						<section aria-labelledby="how-to-title">
							<h2 id="how-to-title" className="play-subtitle">{a.howToTitle}</h2>
							<ol className="play-steps">{content.howTo.map((step, i) => <li key={i}>{step}</li>)}</ol>
						</section>
						<section aria-labelledby="features-title">
							<h2 id="features-title" className="play-subtitle">{a.featuresTitle}</h2>
							<ul className="play-features">{content.features.map((feature, i) => <li key={i}>{feature}</li>)}</ul>
						</section>
						<p className="text-xs text-slate-400">{a.tip} · <a href={localizedArcadePath(lang, 'privacy')} className="underline underline-offset-4 hover:text-amber-400">{t.footer.privacy}</a></p>
						<AdSlot lang={lang} placement="gameSidebar" />
						{store && (
							<section className="play-store" aria-labelledby="full-game-title">
								<div className="flex items-center gap-4">
									{/* eslint-disable-next-line @next/next/no-img-element -- store icons are served pre-sized */}
									<img src={store.icon} alt="" width="56" height="56" className="h-14 w-14 rounded-xl" loading="lazy" />
									<div>
										<h2 id="full-game-title" className="text-base font-semibold text-white"><a href={localizedGamePath(lang, store.id)} className="hover:text-amber-400">{a.getFull}: {store.title}</a></h2>
										<p className="mt-1 text-sm text-slate-400">{a.fullGameText.replace('{app}', store.title)}</p>
									</div>
								</div>
								<StoreButtons lang={lang} googlePlayUrl={store.googlePlayUrl} appStoreUrl={store.appStoreUrl} size="sm" />
							</section>
						)}
					</div>
				</div>

				<AdSlot lang={lang} placement="gameBottom" className="mt-16" />

				<section className="mt-16" aria-labelledby="more-games-title">
					<h2 id="more-games-title" className="section-title">{a.moreGames}</h2>
					<ul className="more-grid mt-6" role="list">
						{others.map(entry => <ArcadeCard key={entry.id} lang={lang} game={entry} heading="h3" />)}
					</ul>
				</section>
			</main>

			<SiteFooter lang={lang} path={path} />
			<ArcadeClient page="game" />
		</>
	);
}
