import { getStudioInfo } from '@/site/data/games';
import type { Locale } from '@/site/i18n/ui';

/** Studio numbers under the hero (StudioStats.astro). */
export function StudioStats({ lang = 'en' }: { lang?: Locale }) {
	const studioInfo = getStudioInfo(lang);
	return (
		<section id="stats" className="py-6 sm:py-7 border-y border-slate-800/80 bg-slate-950/40 relative">
			<div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
				<div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
					{studioInfo.stats.map(stat => (
						<div key={stat.label} className="flex flex-col items-center text-center p-3 sm:p-4 transition group">
							<span className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white font-display tracking-tight group-hover:scale-105 transition-transform duration-300">
								{stat.value}
							</span>
							<span className="mt-1.5 sm:mt-2 text-[10px] sm:text-xs md:text-sm font-medium text-slate-400 uppercase tracking-wider">
								{stat.label}
							</span>
						</div>
					))}
				</div>
			</div>
		</section>
	);
}
