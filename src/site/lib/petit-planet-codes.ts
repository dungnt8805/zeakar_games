/**
 * Markup of the Petit Planet working-codes table, shared by the build (PPCodes.astro), the browser
 * (live refresh) and the worker (server-side rows for crawlers), so all three render the same thing.
 * Classes follow the wiki's imported stylesheet (src/styles/petit-planet.css).
 */
import type UI from '../i18n/petit-planet-ui.json';
import type { Locale } from '../i18n/ui';

export type CodeStrings = typeof UI.en.codes;
export interface CodeView {
	code: string;
	rewards: { item: string; qty: number; name: string; icon: string }[];
	endsAt: number | null;
	endsLabel: string | null;
	addedAt: number;
	works: number;
	broken: number;
}

const NEW_FOR = 7 * 86_400_000;
const INTL_LANG: Record<Locale, string> = { en: 'en-GB', vi: 'vi', zh: 'zh-Hans', fr: 'fr', th: 'th', ja: 'ja', ko: 'ko' };

export const esc = (value: string) => value.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/** End dates are announced in UTC+8, so they are shown in that zone. */
export function endsText(code: Pick<CodeView, 'endsAt' | 'endsLabel'>, lang: Locale, t: CodeStrings) {
	if (code.endsAt == null) return code.endsLabel ?? t.noEnd;
	const date = new Intl.DateTimeFormat(INTL_LANG[lang], {
		day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Shanghai',
	}).format(code.endsAt);
	return `${date} (UTC+8)`;
}

export function renderCodeRow(code: CodeView, lang: Locale, t: CodeStrings, now: number) {
	const c = esc(code.code);
	const rewards = code.rewards.map(r =>
		`<span><img alt="${esc(r.name)}" width="56" loading="lazy" style="width:32px;height:32px;object-fit:contain;" src="${esc(r.icon)}">${esc(r.name)} ×${r.qty.toLocaleString(INTL_LANG[lang])}</span>`,
	).join('');
	const fresh = now - code.addedAt < NEW_FOR ? `<span class="tk-new">${esc(t.new)}</span>` : '';
	return `<tr data-code="${c}"><td class="c-code"><b class="ccode">${c}</b>${fresh}</td>`
		+ `<td class="c-rew"><span class="rw">${rewards}</span></td>`
		+ `<td class="c-end"><span>${esc(endsText(code, lang, t))}</span><span class="ppc-vote">`
		+ `<button type="button" data-vote="works" aria-label="${esc(t.works)}: ${c}">👍 <span>${esc(t.works)}</span> <b>${code.works || ''}</b></button>`
		+ `<button type="button" data-vote="broken" aria-label="${esc(t.broken)}: ${c}">👎 <span>${esc(t.broken)}</span> <b>${code.broken || ''}</b></button>`
		+ `</span></td>`
		+ `<td class="c-cp"><button type="button" class="cp2" data-copy="${c}" aria-label="${esc(fill(t.copyOf, { code: code.code }))}">${esc(t.colCopy)}</button></td></tr>`;
}

export function renderCodesTable(codes: CodeView[], lang: Locale, t: CodeStrings, now = Date.now()) {
	if (!codes.length) return `<p class="pv-empty">${esc(t.empty)}</p>`;
	return `<table class="ctab"><thead><tr><th>${esc(t.colCode)}</th><th>${esc(t.colRewards)}</th><th>${esc(t.colEnds)}</th><th><span class="vh">${esc(t.colCopy)}</span></th></tr></thead>`
		+ `<tbody>${codes.map(code => renderCodeRow(code, lang, t, now)).join('')}</tbody></table>`;
}
