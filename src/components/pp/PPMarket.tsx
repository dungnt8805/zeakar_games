import UI from '@/site/i18n/petit-planet-ui.json';
import { localizedPath, type Locale } from '@/site/i18n/ui';
import { marketForLang } from '@/site/lib/petit-planet-market';
import { MEDIA_ORIGIN } from './media';
import { PPLiveInit } from './PPLiveInit';

const SERVERS = ['us', 'eu', 'asia', 'cht'] as const;

/**
 * Greenmarket prices and Glenn's Goods shared by players, per server, until the daily reset (PPMarket.astro).
 * Listings are always live: the browser loads them from /api/pp/market or /api/pp/glenn (site/client/pp-market.ts).
 */
export function PPMarket({ lang, mode }: { lang: Locale; mode: 'market' | 'glenn' }) {
	const ui = UI[lang];
	const m = ui.market;
	const data = { lang, mode, t: m, words: ui.words, media: MEDIA_ORIGIN, ...marketForLang(lang) };
	const pick = `${MEDIA_ORIGIN}/media/petit-planet/planets`;
	/* eslint-disable @next/next/no-img-element -- icons are served pre-sized from R2 */
	return (
		<div className="ppm">
			<section className="panel pv-tools" data-ppm="">
				<nav className="pv-sw" aria-label={`${ui.words.greenmarket} / ${ui.words.glenn}`}>
					<a href={localizedPath(lang, '/petit-planet/greenmarket/')} className={mode === 'market' ? 'on' : undefined} aria-current={mode === 'market' ? 'page' : undefined}>
						<span className="ic"><img width="38" height="38" alt="" src={`${pick}/i/120027.webp`} /></span>
						<span className="pv-swt"><b className="pv-long">{m.gmLong}</b><b className="pv-short">{ui.words.greenmarket}</b><small>{m.gmSmall}</small></span>
					</a>
					<a href={localizedPath(lang, '/petit-planet/glenns-goods/')} className={mode === 'glenn' ? 'on' : undefined} aria-current={mode === 'glenn' ? 'page' : undefined}>
						<span className="ic g"><img width="46" height="46" alt="" src={`${pick}/ui/glenn.webp`} /></span>
						<span className="pv-swt"><b className="pv-long">{m.glLong}</b><b className="pv-short">{ui.words.glenn}</b><small>{m.glSmall}</small></span>
					</a>
				</nav>
				<div className="pv-row">
					<div className="pv-seg" role="group" aria-label={m.serverLabel}>
						{SERVERS.map(s => <button key={s} type="button" data-server={s} aria-pressed="false">{m.server[s]}</button>)}
					</div>
					<button type="button" className="pv-share" data-share="">
						<img width="26" height="26" alt="" src={`${pick}/ui/glenn.webp`} /><span className="pv-long">{m.share}</span><span className="pv-short">{m.shareShort}</span>
					</button>
				</div>
			</section>
			<section className="panel pv-list" aria-live="polite" data-ppm-list="">
				<div className="pv-cards" aria-hidden="true"><div className="pv-card pv-skel"></div><div className="pv-card pv-skel"></div><div className="pv-card pv-skel"></div></div>
			</section>
			<datalist id="ppm-items">{data.items.map(i => <option key={i.id} value={i.name} />)}</datalist>
			<script type="application/json" id="ppm-data" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
			<PPLiveInit kind="market" />
		</div>
	);
}
