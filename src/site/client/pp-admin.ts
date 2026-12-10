// The Petit Planet admin page (admin/petit-planet.astro's script): codes with the pending queue, the code bot's
// source pages, and reported Greenmarket / Glenn's Goods listings, against /api/pp/admin/*.
interface Reward { key: string; name: string; icon: string }
interface Code {
	code: string; status: string; source: string; note: string | null; endsAt: number | null; endsLabel: string | null;
	addedAt: number; works: number; broken: number; rewards: { item: string; qty: number; name: string; icon: string }[];
}

export function initAdmin() {
if (!document.getElementById('ppa-app')) return;
const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const when = (ms: number | null) => (ms ? new Date(ms).toLocaleString('en-GB', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short' }) + ' (UTC+8)' : '—');
const UTC8 = 8 * 3_600_000;
const toLocalInput = (ms: number | null) => (ms ? new Date(ms + UTC8).toISOString().slice(0, 16) : '');
const fromLocalInput = (value: string) => (value ? Date.parse(`${value}:00Z`) - UTC8 : null);

const msg = $('ppa-msg');
const say = (text: string) => { msg.textContent = text; };
let rewards: Reward[] = [];
let codes: Code[] = [];
let draft: { item: string; qty: number }[] = [];

async function api(path: string, body?: unknown) {
	const res = await fetch(`/api/pp/admin/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw Object.assign(new Error(data.error ?? 'server'), { status: res.status });
	return data;
}

async function boot() {
	try {
		const data = await api('codes');
		codes = data.codes;
		rewards = data.rewards;
		$('ppa-reward-list').innerHTML = rewards.map(r => `<option value="${esc(`${r.name} · ${r.key}`)}"></option>`).join('');
		$('ppa-gate').hidden = true;
		$('ppa-app').hidden = false;
		$('ppa-scan').hidden = false;
		renderCodes();
	} catch (err) {
		const status = (err as { status?: number }).status;
		$('ppa-app').hidden = true;
		$('ppa-gate').hidden = false;
		$('ppa-gate-text').textContent = status === 401 ? 'Sign in with an admin account to continue.' : status === 403 ? 'This account is not an admin. Add its email to ADMIN_EMAILS in wrangler.jsonc.' : 'Could not reach the API.';
		$('ppa-signin').hidden = status !== 401;
	}
}

// ---------- codes ----------

function renderCodes() {
	$('ppa-codes').innerHTML = codes.map(c => `<tr class="st-${esc(c.status)}"><td><b>${esc(c.code)}</b>${c.note ? `<br><small>${esc(c.note)}</small>` : ''}</td><td>${esc(c.status)}</td>`
		+ `<td>${c.rewards.map(r => `<span class="ppa-rw"><img src="${esc(r.icon)}" alt="">${esc(r.name)} ×${r.qty}</span>`).join(' ') || '<small>none</small>'}</td>`
		+ `<td>${c.endsAt ? esc(when(c.endsAt)) : esc(c.endsLabel ?? '—')}</td><td>${c.works} / ${c.broken}</td><td><small>${esc(c.source)}</small></td>`
		+ `<td class="ppa-acts"><button type="button" data-edit="${esc(c.code)}">Edit</button>`
		+ (c.status === 'pending' ? `<button type="button" data-status="active" data-code="${esc(c.code)}">Approve</button><button type="button" data-status="rejected" data-code="${esc(c.code)}">Reject</button>` : '')
		+ (c.status === 'active' ? `<button type="button" data-status="expired" data-code="${esc(c.code)}">Expire</button>` : '')
		+ `<button type="button" data-delete="${esc(c.code)}">Delete</button></td></tr>`).join('');
}

function renderDraft() {
	$('ppa-rewards').innerHTML = draft.map((r, i) => {
		const opt = rewards.find(o => o.key === r.item);
		return `<span class="ppa-rw"><img src="${esc(opt?.icon ?? '')}" alt="">${esc(opt?.name ?? r.item)} ×${r.qty}<button type="button" data-drop="${i}" aria-label="Remove">✕</button></span>`;
	}).join(' ');
}

const form = $<HTMLFormElement>('ppa-code-form');
function edit(code?: Code) {
	form.reset();
	const f = form.elements as unknown as Record<string, HTMLInputElement>;
	f.original.value = code?.code ?? '';
	f.code.value = code?.code ?? '';
	f.status.value = code?.status === 'pending' ? 'active' : code?.status ?? 'active';
	f.ends.value = toLocalInput(code?.endsAt ?? null);
	f.note.value = code?.note ?? '';
	draft = code?.rewards.map(r => ({ item: r.item, qty: r.qty })) ?? [];
	$('ppa-form-title').textContent = code ? `Edit ${code.code}` : 'Add a code';
	renderDraft();
	if (code) form.scrollIntoView({ behavior: 'smooth' });
}

$('ppa-reward-add').addEventListener('click', () => {
	const pick = $<HTMLInputElement>('ppa-reward-pick');
	const key = pick.value.split(' · ').pop() ?? '';
	const qty = Math.max(1, Math.round(Number($<HTMLInputElement>('ppa-reward-qty').value) || 1));
	if (!rewards.some(r => r.key === key)) { say('Pick a reward from the list.'); return; }
	draft.push({ item: key, qty });
	pick.value = '';
	renderDraft();
});
$('ppa-rewards').addEventListener('click', e => {
	const i = (e.target as HTMLElement).closest<HTMLElement>('[data-drop]')?.dataset.drop;
	if (i !== undefined) { draft.splice(Number(i), 1); renderDraft(); }
});
$('ppa-form-reset').addEventListener('click', () => edit());
form.addEventListener('submit', async e => {
	e.preventDefault();
	const f = form.elements as unknown as Record<string, HTMLInputElement>;
	try {
		const ends = fromLocalInput(f.ends.value);
		await api('codes', {
			original: f.original.value, code: f.code.value, status: f.status.value, note: f.note.value, rewards: draft,
			endsAt: ends, endsLabel: ends ? `${new Date(ends).toLocaleString('en-GB', { timeZone: 'Asia/Shanghai', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} (UTC+8)` : null,
		});
		say(`Saved ${f.code.value.toUpperCase()}.`);
		edit();
		await boot();
	} catch (err) { say(`Save failed: ${(err as Error).message}`); }
});

$('ppa-codes').addEventListener('click', async e => {
	const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
	if (!b) return;
	try {
		if (b.dataset.edit) edit(codes.find(c => c.code === b.dataset.edit));
		else if (b.dataset.status) { await api('codes/status', { code: b.dataset.code, status: b.dataset.status }); await boot(); }
		else if (b.dataset.delete && confirmDelete(b)) { await api('codes/delete', { code: b.dataset.delete }); await boot(); }
	} catch (err) { say(`Failed: ${(err as Error).message}`); }
});

/** Two-step delete without a blocking browser dialog. */
function confirmDelete(b: HTMLButtonElement) {
	if (b.dataset.armed) return true;
	b.dataset.armed = '1';
	b.textContent = 'Confirm delete';
	setTimeout(() => { delete b.dataset.armed; b.textContent = 'Delete'; }, 4000);
	return false;
}

// ---------- sources ----------

async function loadSources() {
	const { sources } = await api('sources');
	$('ppa-sources').innerHTML = sources.map((s: { id: number; url: string; label: string; enabled: number; last_checked_at: number | null; last_error: string | null }) =>
		`<tr class="${s.enabled ? '' : 'st-off'}"><td><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.url)}</a></td><td>${esc(s.label)}</td><td>${esc(when(s.last_checked_at))}</td><td><small>${esc(s.last_error ?? '')}</small></td>`
		+ `<td class="ppa-acts"><button type="button" data-toggle="${s.id}" data-on="${s.enabled ? 0 : 1}">${s.enabled ? 'Pause' : 'Resume'}</button><button type="button" data-delete="${s.id}">Delete</button></td></tr>`).join('');
}
$<HTMLFormElement>('ppa-source-form').addEventListener('submit', async e => {
	e.preventDefault();
	const fd = new FormData(e.target as HTMLFormElement);
	try { await api('sources', { url: fd.get('url'), label: fd.get('label') }); (e.target as HTMLFormElement).reset(); await loadSources(); } catch (err) { say(`Failed: ${(err as Error).message}`); }
});
$('ppa-sources').addEventListener('click', async e => {
	const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
	if (!b) return;
	try {
		if (b.dataset.toggle) await api('sources/toggle', { id: Number(b.dataset.toggle), enabled: b.dataset.on === '1' });
		else if (b.dataset.delete && confirmDelete(b)) await api('sources/delete', { id: Number(b.dataset.delete) });
		else return;
		await loadSources();
	} catch (err) { say(`Failed: ${(err as Error).message}`); }
});

// ---------- reported planets ----------

async function loadPlanets() {
	const { planets } = await api('planets');
	$('ppa-planets').innerHTML = planets.length ? planets.map((p: { id: string; server: string; star_code: string; name: string; reports: number; created_at: number }) =>
		`<tr><td>${esc(p.server)}</td><td><b>${esc(p.star_code)}</b></td><td>${esc(p.name)}</td><td>${p.reports}</td><td>${esc(when(p.created_at))}</td>`
		+ `<td class="ppa-acts"><button type="button" data-clear="${esc(p.id)}">Keep (clear reports)</button><button type="button" data-remove="${esc(p.id)}">Remove</button></td></tr>`).join('')
		: '<tr><td colspan="6">No reported listings.</td></tr>';
}
$('ppa-planets').addEventListener('click', async e => {
	const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
	if (!b) return;
	try {
		if (b.dataset.clear) await api('planets/clear', { id: b.dataset.clear });
		else if (b.dataset.remove) await api('planets/remove', { id: b.dataset.remove });
		await loadPlanets();
	} catch (err) { say(`Failed: ${(err as Error).message}`); }
});

// ---------- shell ----------

document.querySelectorAll<HTMLButtonElement>('.ppa-tabs [data-tab]').forEach(tab => tab.addEventListener('click', () => {
	document.querySelectorAll<HTMLButtonElement>('.ppa-tabs [data-tab]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
	document.querySelectorAll<HTMLElement>('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
	if (tab.dataset.tab === 'sources') loadSources().catch(err => say(`Failed: ${err.message}`));
	if (tab.dataset.tab === 'planets') loadPlanets().catch(err => say(`Failed: ${err.message}`));
}));
$('ppa-scan').addEventListener('click', async () => {
	say('Scanning…');
	try {
		const r = await api('scan', {});
		say(`Checked ${r.checked} source(s); found ${r.found.length} new code(s)${r.errors.length ? `; ${r.errors.length} error(s)` : ''}.`);
		await boot();
	} catch (err) { say(`Scan failed: ${(err as Error).message}`); }
});
$('ppa-signin').addEventListener('click', () => (window as unknown as { lamianOpenAuth?: (step?: string) => void }).lamianOpenAuth?.('login'));
window.addEventListener('lamian:player', () => boot());
boot();
}
