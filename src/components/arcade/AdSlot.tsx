import { ADSENSE_CLIENT, AD_SLOTS, hasAd, type AdPlacement } from '@/site/data/ads';
import { UI_TRANSLATIONS, type Locale } from '@/site/i18n/ui';

/** An AdSense unit (AdSlot.astro); renders nothing while its slot id in site/data/ads.ts is empty. */
export function AdSlot({ lang, placement, className = '' }: { lang: Locale; placement: AdPlacement; className?: string }) {
	if (!hasAd(placement)) return null;
	const label = UI_TRANSLATIONS[lang].arcade.adLabel;
	return (
		<aside className={`ad-slot ${className}`} aria-label={label}>
			<span className="ad-label">{label}</span>
			<ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={ADSENSE_CLIENT} data-ad-slot={AD_SLOTS[placement]} data-ad-format="auto" data-full-width-responsive="true"></ins>
			<script dangerouslySetInnerHTML={{ __html: '(window.adsbygoogle = window.adsbygoogle || []).push({});' }} />
		</aside>
	);
}

/** The AdSense loader (Layout.astro's `ads` prop): only on pages with a configured placement. */
export function AdSenseScript({ enabled }: { enabled: boolean }) {
	if (!enabled) return null;
	return <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`} crossOrigin="anonymous"></script>;
}
