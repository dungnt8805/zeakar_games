import { chromeText, localizedPath, siteLang, type ChromeLocale } from '@/site/i18n/ui';
import { StoreButtons } from './StoreButtons';

/** The site footer (Footer.astro). path: the page's path without its language prefix. */
export function SiteFooter({ lang = 'en', path }: { lang?: ChromeLocale; path: string }) {
	const t = chromeText(lang).footer;
	// Site pages only exist in the site's languages; the GTA 6 wiki's extra languages link to the English ones.
	const site = siteLang(lang);
	const sectionBase = path === '/' ? '' : localizedPath(site);
	return (
		<footer className="border-t border-slate-800 bg-[var(--bg-deep)] text-slate-400 text-sm">
			<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 sm:gap-10 mb-12">
					{/* Brand column */}
					<div className="sm:col-span-2 space-y-4">
						<div className="flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-600 p-[1px]">
								<div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-950">
									<svg className="w-5 h-5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
										<line x1="6" x2="10" y1="12" y2="12"></line>
										<line x1="8" x2="8" y1="10" y2="14"></line>
										<line x1="15" x2="15.01" y1="13" y2="13"></line>
										<line x1="18" x2="18.01" y1="11" y2="11"></line>
										<rect width="20" height="12" x="2" y="6" rx="6"></rect>
									</svg>
								</div>
							</div>
							<span className="text-xl font-bold tracking-tight text-white font-display">
								MILAAN <span className="text-amber-400">GAMES</span>
							</span>
						</div>
						<p className="text-xs text-slate-400 leading-relaxed max-w-sm">
							{t.desc}
						</p>
						<div className="pt-2">
							<StoreButtons lang={lang} googlePlayUrl="https://play.google.com/store/apps/developer?id=Milaan" size="sm" />
						</div>
					</div>

					{/* Column 2: Danh mục Games */}
					<div className="space-y-3">
						<h4 className="text-xs uppercase tracking-wider font-bold text-white">{t.categoriesTitle}</h4>
						<ul className="space-y-2 text-xs">
						<li><a href={`${sectionBase}#games`} className="hover:text-amber-400 transition cursor-pointer">{t.catShooter}</a></li>
						<li><a href={`${sectionBase}#games`} className="hover:text-amber-400 transition cursor-pointer">{t.catBlock}</a></li>
						<li><a href={`${sectionBase}#games`} className="hover:text-amber-400 transition cursor-pointer">{t.catFood}</a></li>
						<li><a href={`${sectionBase}#games`} className="hover:text-amber-400 transition cursor-pointer">{t.catMatch3}</a></li>
						<li><a href={`${sectionBase}#games`} className="hover:text-amber-400 transition cursor-pointer">{t.catBrain}</a></li>
						</ul>
					</div>

					{/* Column 3: Về Studio */}
					<div className="space-y-3">
						<h4 className="text-xs uppercase tracking-wider font-bold text-white">{t.devTitle}</h4>
						<ul className="space-y-2 text-xs">
							<li><a href="https://play.google.com/store/apps/developer?id=Milaan" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline cursor-pointer">{t.chPlayProfile}</a></li>
						<li><a href={`${sectionBase}#about`} className="hover:text-amber-400 transition cursor-pointer">{t.aboutStudio}</a></li>
						<li><a href={`${sectionBase}#featured`} className="hover:text-amber-400 transition cursor-pointer">{t.featuredGames}</a></li>
						<li><a href={localizedPath(site, '/play/')} className="hover:text-amber-400 transition cursor-pointer">{chromeText(lang).nav.arcade}</a></li>
						<li><a href={`${sectionBase}#stats`} className="hover:text-amber-400 transition cursor-pointer">{t.milestones}</a></li>
						</ul>
					</div>

					{/* Column 4: Hỗ Trợ & Pháp Lý */}
					<div className="space-y-3">
						<h4 className="text-xs uppercase tracking-wider font-bold text-white">{t.supportTitle}</h4>
						<ul className="space-y-2 text-xs">
							<li><a href="#" className="hover:text-amber-400 transition cursor-pointer">{t.helpCenter}</a></li>
							<li><a href={localizedPath(site, '/policies/')} className="hover:text-amber-400 transition cursor-pointer">{t.privacy}</a></li>
							<li><a href={`${localizedPath(site, '/policies/')}#terms`} className="hover:text-amber-400 transition cursor-pointer">{t.terms}</a></li>
							<li><a href={localizedPath(site, '/policies/')} className="hover:text-amber-400 transition cursor-pointer">{t.coppa}</a></li>
							<li><a href="mailto:support@lamian.dev" className="text-amber-400 hover:underline cursor-pointer">support@lamian.dev</a></li>
						</ul>
					</div>
				</div>

				{/* Copyright Bar */}
				<div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 text-center sm:text-left">
					<p>© {new Date().getFullYear()} {t.rights}</p>
					<p className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
						<span>{t.googleNotice}</span>
						<span>•</span>
						<span>{t.appleNotice}</span>
					</p>
				</div>
			</div>
		</footer>
	);
}
