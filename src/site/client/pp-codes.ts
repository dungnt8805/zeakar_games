// The Petit Planet codes widget (PPCodes.astro's script): refreshes the rows from /api/pp/codes, copy buttons,
// works / didn't-work votes, and the "found a new code?" form.
import type { Locale } from '../i18n/ui';
import { renderCodesTable, type CodeStrings, type CodeView } from '../lib/petit-planet-codes';

const VOTES = 'pp.codeVotes';

export function initCodes() {
	const root = document.getElementById('pp-codes-live');
	if (!root) return;
	const lang = root.dataset.lang as Locale;
	const t = JSON.parse(root.dataset.t ?? '{}') as CodeStrings;
	const table = root.querySelector<HTMLElement>('#pp-codes-table')!;
	const readVotes = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(VOTES) ?? '{}'); } catch { return {}; } };
	const saveVotes = (votes: Record<string, string>) => { try { localStorage.setItem(VOTES, JSON.stringify(votes)); } catch { /* storage blocked */ } };
	const markVotes = () => {
		const votes = readVotes();
		table.querySelectorAll<HTMLButtonElement>('button[data-vote]').forEach(b => {
			const code = b.closest('tr')?.dataset.code ?? '';
			b.setAttribute('aria-pressed', String(votes[code] === b.dataset.vote));
		});
	};
	const post = async (path: string, body: unknown) => {
		const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error ?? 'server');
		return data;
	};

	markVotes();
	fetch(`/api/pp/codes?lang=${lang}`).then(r => (r.ok ? r.json() : null)).then((data: { codes: CodeView[] } | null) => {
		if (!data) return;
		table.innerHTML = renderCodesTable(data.codes, lang, t);
		markVotes();
	}).catch(() => { /* keep the rows already on the page */ });

	table.addEventListener('click', async event => {
		const button = (event.target as Element).closest<HTMLButtonElement>('button');
		const row = button?.closest<HTMLElement>('tr');
		if (!button || !row) return;
		const code = row.dataset.code ?? '';
		if (button.dataset.copy) {
			try { await navigator.clipboard.writeText(code); } catch { return; }
			button.textContent = t.copied;
			setTimeout(() => { button.textContent = t.colCopy; }, 1500);
			return;
		}
		const vote = button.dataset.vote;
		if (!vote || button.getAttribute('aria-pressed') === 'true') return;
		try {
			const counts = await post('/api/pp/codes/vote', { code, vote });
			row.querySelectorAll<HTMLElement>('button[data-vote]').forEach(b => {
				b.querySelector('b')!.textContent = String(counts[b.dataset.vote as 'works' | 'broken'] || '');
			});
			saveVotes({ ...readVotes(), [code]: vote });
			markVotes();
			button.title = t.voteThanks;
		} catch { /* rate limited or offline: nothing to show */ }
	});

	const form = root.querySelector<HTMLFormElement>('.ppc-submit')!;
	const msg = form.querySelector<HTMLElement>('.ppc-msg')!;
	const say = (text: string, ok: boolean) => { msg.textContent = text; msg.hidden = false; msg.classList.toggle('bad', !ok); };
	form.addEventListener('submit', async event => {
		event.preventDefault();
		const code = String(new FormData(form).get('code') ?? '').replace(/\s+/g, '').toUpperCase();
		const note = String(new FormData(form).get('note') ?? '').trim();
		if (!/^[A-Z0-9]{6,20}$/.test(code)) { say(t.error, false); return; }
		const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
		button.disabled = true;
		try {
			const res = await post('/api/pp/codes/submit', { code, note });
			say(res.status === 'known' ? t.submitKnown : t.submitOk, true);
			if (res.status !== 'known') form.reset();
		} catch {
			say(t.error, false);
		} finally {
			button.disabled = false;
		}
	});
}
