import { SiteHeader } from '@/components/site/SiteHeader';
import { getGames } from '@/site/data/games';
import PRIVACY from '@/site/data/privacy-translations.json';
import CAPY_TIDY from '@/site/data/capy-tidy-policy.json';
import HARBOR_RUSH from '@/site/data/harbor-rush-policy.json';
import WEB_POLICY from '@/site/i18n/web-privacy.json';
import { UI_TRANSLATIONS, localizedArcadePath, localizedPath, localizedPolicyPath, type Locale } from '@/site/i18n/ui';

/** The privacy policy directory (PrivacyDirectory.astro): one link per game plus the web games' policy. */
export function PrivacyDirectory({ lang }: { lang: Locale }) {
	const t = UI_TRANSLATIONS[lang].policy;
	const games = getGames(lang);
	const webPolicyTitle = ((WEB_POLICY as unknown as Record<string, { title: string }>)[lang] ?? WEB_POLICY.en).title;
	return (
		<>
			<SiteHeader lang={lang} path="/policies/" />
			<main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-5 sm:px-8 py-12 sm:py-20">
				<a href={localizedPath(lang)} className="inline-flex py-2 text-sm text-slate-400 hover:text-amber-400">← {t.back}</a>
				<div className="mt-8 mb-10"><span className="section-kicker">MILAAN GAMES</span><h1 className="section-title">{t.title}</h1><p className="section-description">{t.description}</p><p className="mt-3 text-xs leading-relaxed text-slate-400">{t.note}</p></div>
				<ul className="grid gap-3 sm:gap-4"><li className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:p-5"><a href={localizedArcadePath(lang, 'privacy')} className="flex items-center gap-4 hover:text-amber-400"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-xl" aria-hidden="true">🎮</span><span className="min-w-0 flex-1"><span className="block font-semibold text-sm sm:text-base">{webPolicyTitle}</span><span className="block mt-1 text-xs text-slate-400">{UI_TRANSLATIONS[lang].nav.arcade}</span></span><span aria-hidden="true" className="text-amber-400">→</span></a></li>{games.map(game => <li key={game.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:p-5"><a href={game.policyPage ? localizedPolicyPath(lang, game.id) : game.privacyUrl} className="flex items-center gap-4 hover:text-amber-400">
					{/* eslint-disable-next-line @next/next/no-img-element -- pre-sized store icons */}
					<img src={game.icon} alt="" width="48" height="48" loading="lazy" className="h-12 w-12 rounded-xl shrink-0" /><span className="min-w-0 flex-1"><span className="block font-semibold text-sm sm:text-base">{game.title}</span><span className="block mt-1 text-xs text-slate-400">{t.read}</span></span><span aria-hidden="true" className="text-amber-400">→</span></a><a href={game.privacyUrl} className="mt-3 inline-flex text-xs text-slate-400 underline underline-offset-4 hover:text-amber-400">{t.original} ↗</a></li>)}
					{/* Standalone policy documents for an unreleased title; no app-store catalog entry needed. */}
					{[CAPY_TIDY, HARBOR_RUSH].map(policy => <li key={policy.privacy} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:p-5"><a href={policy.privacy} className="flex items-center gap-4 hover:text-amber-400">
						{/* eslint-disable-next-line @next/next/no-img-element -- pre-sized store icon */}
						<img src={policy.icon} alt="" width="48" height="48" loading="lazy" className="h-12 w-12 rounded-xl shrink-0" /><span className="min-w-0 flex-1"><span className="block font-semibold text-sm sm:text-base">{policy.name}</span><span className="block mt-1 text-xs text-slate-400">{t.read} · English</span></span><span aria-hidden="true" className="text-amber-400">→</span></a></li> )}</ul>
				<section id="terms" className="mt-12 border-t border-slate-800 pt-8"><h2 className="text-lg font-semibold">{t.terms}</h2><ul className="mt-4 grid gap-3 text-sm text-slate-300">{games.filter(game => game.policyPage).map(game => <li key={game.id}><a className="underline underline-offset-4 hover:text-amber-400" href={PRIVACY[game.id as keyof typeof PRIVACY].termsUrl}>{game.title} ↗</a></li>)}{[CAPY_TIDY, HARBOR_RUSH].map(policy => <li key={policy.terms}><a className="underline underline-offset-4 hover:text-amber-400" href={policy.terms}>{policy.name} ↗</a></li>)}</ul></section>
				<p className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-400">© {new Date().getFullYear()} Milaan Games</p>
			</main>
		</>
	);
}
