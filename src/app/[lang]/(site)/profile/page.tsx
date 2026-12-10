import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArcadeClient } from '@/components/arcade/ArcadeClient';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { ARCADE_GAMES, arcadeCover } from '@/site/data/arcade';
import { LEADERBOARDS } from '@/site/data/leaderboards';
import PLAYER from '@/site/i18n/player.json';
import { HTML_LANG, isSiteLocale, localizedArcadePath, localizedPath, LOCALES, type Locale } from '@/site/i18n/ui';
import { withBrand } from '@/site/lib/seo';
import { siteMetadata } from '@/site/seo';
import '@/site/styles/profile.css';

// The player's profile (ProfilePage.astro): a static shell; the account, bests and saves load in the browser.

export const dynamic = 'force-static';

export function generateStaticParams() {
	return LOCALES.map(lang => ({ lang }));
}

type Props = PageProps<'/[lang]/profile'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { lang } = await params;
	if (!isSiteLocale(lang)) return {};
	const p = PLAYER[lang];
	return siteMetadata({ lang, path: '/profile/', title: withBrand(p.profileTitle), description: p.guestText, robots: 'noindex' });
}

export default async function ProfilePage({ params }: Props) {
	const { lang: raw } = await params;
	if (!isSiteLocale(raw)) notFound();
	const lang: Locale = raw;
	const p = PLAYER[lang];
	// Titles, links and covers the browser script needs to render the player's games.
	const games = Object.fromEntries(ARCADE_GAMES.map(g => [g.id, { title: g.title, href: localizedArcadePath(lang, g.id), cover: arcadeCover(g), unit: LEADERBOARDS[g.id]?.unit ?? '' }]));
	const data = JSON.stringify({ games, locale: HTML_LANG[lang], home: localizedPath(lang) }).replace(/</g, '\\u003c');
	return (
		<>
			<SiteHeader lang={lang} path="/profile/" />

			<main id="main-content" tabIndex={-1} className="profile-page mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
				<section id="guest" className="profile-card guest" hidden>
					<span className="big-avatar" aria-hidden="true">👤</span>
					<h1 className="section-title">{p.guestTitle}</h1>
					<p className="muted">{p.guestText}</p>
					<div className="row">
						<button type="button" className="btn primary" data-auth="login">{p.signIn}</button>
						<button type="button" className="btn" data-auth="signup">{p.createAccount}</button>
					</div>
				</section>

				<div id="member" hidden>
					<section className="profile-card head">
						<span className="big-avatar" id="avatar" aria-hidden="true"></span>
						<div className="grow">
							<h1 className="section-title" id="nickname"></h1>
							<p className="muted" id="since"></p>
						</div>
						<div className="row">
							<button type="button" className="btn" id="edit-open">{p.editProfile}</button>
							<button type="button" className="btn" id="sign-out">{p.signOut}</button>
						</div>
					</section>

					<form id="edit" className="profile-card edit" hidden>
						<label><span>{p.nickname}</span><input name="nickname" maxLength={20} required /></label>
						<fieldset><legend>{p.avatar}</legend><div className="avatars" id="avatars"></div></fieldset>
						<p className="error" id="edit-error" role="alert"></p>
						<div className="row"><button className="btn primary">{p.save}</button><button type="button" className="btn" id="edit-cancel">{p.back}</button></div>
					</form>

					<section className="block" aria-labelledby="bests-title">
						<h2 id="bests-title" className="block-title">{p.yourBests}</h2>
						<ul id="bests" className="list" role="list"></ul>
						<p id="no-bests" className="muted" hidden>{p.noScores}</p>
					</section>

					<section className="block" aria-labelledby="saves-title">
						<h2 id="saves-title" className="block-title">{p.continuePlaying}</h2>
						<ul id="saves" className="tiles" role="list"></ul>
						<p id="no-saves" className="muted" hidden>{p.noSaves}</p>
					</section>

					<details className="block danger">
						<summary>{p.deleteAccount}</summary>
						<form id="delete" className="row">
							<p className="muted">{p.deleteText}</p>
							<input name="password" type="password" autoComplete="current-password" aria-label={p.password} placeholder={p.password} required />
							<button className="btn danger-btn">{p.deleteConfirm}</button>
							<p className="error" id="delete-error" role="alert"></p>
						</form>
					</details>
				</div>
			</main>

			<SiteFooter lang={lang} path="/profile/" />
			<script type="application/json" id="profile-data" dangerouslySetInnerHTML={{ __html: data }} />
			<ArcadeClient page="profile" />
		</>
	);
}
