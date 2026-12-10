import SEED from '@/site/data/petit-planet/codes-seed.json';
import UI from '@/site/i18n/petit-planet-ui.json';
import type { Locale } from '@/site/i18n/ui';
import { type CodeView, renderCodesTable } from '@/site/lib/petit-planet-codes';
import { withMediaOrigin } from '@/site/lib/media-origin.mjs';
import { resolveReward } from '@/site/lib/petit-planet-market';
import type { Env } from '@/server/api';
import { MEDIA_ORIGIN } from './media';
import { PPLiveInit } from './PPLiveInit';

/** Today's codes from D1 (the seed list when D1 isn't there, e.g. under `next dev` with Postgres). */
async function currentCodes(lang: Locale, now: number): Promise<CodeView[]> {
	try {
		const [{ env }, { liveCodes }] = await Promise.all([
			import(/* webpackIgnore: true */ /* @vite-ignore */ 'cloudflare:workers'),
			import('@/server/petit-planet'),
		]);
		return await liveCodes(env as unknown as Env, lang);
	} catch {
		return SEED.filter(c => c.endsAt == null || c.endsAt > now).map(c => ({
			code: c.code, rewards: c.rewards.map(r => resolveReward(r.item, r.qty, lang)), endsAt: c.endsAt,
			endsLabel: c.endsLabel, addedAt: c.addedAt, works: 0, broken: 0,
		}));
	}
}

/**
 * Working codes with votes and the submit form (PPCodes.astro). The server renders the rows so crawlers and first
 * paint see them; the browser refreshes them from /api/pp/codes (site/client/pp-codes.ts).
 */
// Rendering is per request (ISR), so reading the clock here is intended.
const clock = () => Date.now();

export async function PPCodes({ lang }: { lang: Locale }) {
	const t = UI[lang].codes;
	const now = clock();
	const table = withMediaOrigin(renderCodesTable(await currentCodes(lang, now), lang, t, now), MEDIA_ORIGIN);
	return (
		<div id="pp-codes-live" className="ppc" data-lang={lang} data-t={JSON.stringify(t)} data-media={MEDIA_ORIGIN}>
			<div id="pp-codes-table" dangerouslySetInnerHTML={{ __html: table }} />
			<form className="ppc-submit" noValidate>
				<p className="ppc-k">{t.submitTitle}<small>{t.submitText}</small></p>
				<div className="ppc-row">
					<input className="ppc-inp ppc-code" name="code" required maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={t.submitPlaceholder} aria-label={t.submitPlaceholder} />
					<button type="submit" className="cp2">{t.submitBtn}</button>
				</div>
				<input className="ppc-inp" name="note" maxLength={200} placeholder={t.submitNote} aria-label={t.submitNote} />
				<p className="ppc-msg" role="status" hidden></p>
			</form>
			<PPLiveInit kind="codes" />
		</div>
	);
}
