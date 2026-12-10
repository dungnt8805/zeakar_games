import { getGames } from '@/site/data/games';
import { UI_TRANSLATIONS, type Locale } from '@/site/i18n/ui';

/** The home page hero (Hero.astro). */
export function Hero({ lang = 'en' }: { lang?: Locale }) {
	const t = UI_TRANSLATIONS[lang].page;
	const games = getGames(lang).filter(game => game.featured).slice(0, 3);
	return (
		<section className="studio-hero" aria-labelledby="hero-title">
			<div className="hero-inner">
				<div className="hero-copy">
					<p className="eyebrow"><span className="status-dot"></span> MILAAN / {t.studio}</p>
					<h1 id="hero-title">{t.line1}<br /><span>{t.line2}</span></h1>
					<p className="hero-description">{t.description}</p>
					<div className="hero-actions">
						<a href="#games" className="primary-action">{t.explore} <span aria-hidden="true">↗</span></a>
						<a href="#featured" className="text-action">{t.favorites} <span aria-hidden="true">→</span></a>
					</div>
					{/* eslint-disable-next-line @next/next/no-img-element -- static store art, sized like the Astro page */}
					<div className="hero-footnote"><div className="hero-icons">{games.map(game => <img key={game.id} src={game.icon} alt="" width="36" height="36" />)}</div><span>{t.genres}<br /><strong>{t.discover}</strong></span></div>
				</div>
				<div className="hero-art">
					<div className="hero-orbit" aria-hidden="true"></div>
					<span className="art-note" aria-hidden="true">{t.artNote}</span>
					{/* eslint-disable-next-line @next/next/no-img-element -- static store art, sized like the Astro page */}
					<div className="hero-phones">{games.map((game, i) => <a key={game.id} href="#featured" className={`hero-phone phone-${i}`} aria-label={`${t.view} ${game.title}`}><img src={game.banner} alt={game.title} width="270" height="480" fetchPriority={i === 1 ? 'high' : 'auto'} /><span>{game.title.split(':')[0]} <span aria-hidden="true">↗</span></span></a>)}</div>
					<div className="art-caption"><span className="status-dot"></span>{t.caption}<span aria-hidden="true">✦</span></div>
				</div>
			</div>
		</section>
	);
}
