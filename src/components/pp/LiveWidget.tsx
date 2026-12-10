import type { Locale } from '@/site/i18n/ui';
import '@/site/styles/petit-planet-live.css';
import { PPCodes } from './PPCodes';
import { PPMarket } from './PPMarket';

/**
 * The live block a Petit Planet page carries (`attrs.widget`, inserted at `attrs.widget_at` in its body):
 * the codes list, or the Greenmarket / Glenn's Goods listings.
 */
export function LiveWidget({ widget, slug, lang }: { widget: string; slug: string; lang: Locale }) {
	if (widget === 'codes') return <PPCodes lang={lang} />;
	if (widget === 'market') return <PPMarket lang={lang} mode={slug === 'glenns-goods' ? 'glenn' : 'market'} />;
	return null;
}
