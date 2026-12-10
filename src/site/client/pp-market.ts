// The Greenmarket / Glenn's Goods widget (PPMarket.astro's script): listings shared by players per server until the
// daily reset, from /api/pp/market and /api/pp/glenn, and the share sheet that adds a planet.
import type UI from '../i18n/petit-planet-ui.json';
import type { MarketSlice } from '../lib/petit-planet-market';

type T = typeof UI.en.market;
type Words = typeof UI.en.words;
type Server = 'us' | 'eu' | 'asia' | 'cht';
interface Planet { id: string; code: string; name: string; createdAt: number; expiresAt: number; crops: { crop: string; price: number }[] }
interface Seller { id: string; code: string; name: string; price: number; stock: number | null }
interface GoodsItem { id: string; price: number; sellers: Seller[] }
interface Data extends MarketSlice { lang: string; mode: 'market' | 'glenn'; t: T; words: Words; media: string }

const SERVER_KEY = 'pp.server';
const MINE_KEY = 'pp.mine';
const REPORTED_KEY = 'pp.reported';
const TABS = ['General Goods', 'Gardening', 'Planet Building'];

const store = {
	get<V>(key: string, fallback: V): V { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } },
	set(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } },
};
const esc = (v: string) => v.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

export function initMarket() {
const tools = document.querySelector<HTMLElement>('[data-ppm]');
const list = document.querySelector<HTMLElement>('[data-ppm-list]');
const raw = document.getElementById('ppm-data');
if (!tools || !list || !raw) return;
{
	const d = JSON.parse(raw.textContent ?? '{}') as Data;
	const { t, words, mode } = d;
	// Images come from the media domain (the old pages rewrote /media/petit-planet/… to it).
	const DOUGH = `${d.media}/media/petit-planet/planets/ui/dough.webp`;
	const GLENN = `${d.media}/media/petit-planet/planets/ui/glenn.webp`;
	const icon = (id: string) => `${d.media}/media/petit-planet/planets/i/${id}.webp`;
	const num = new Intl.NumberFormat(d.lang === 'zh' ? 'zh-Hans' : d.lang);
	const cropName = new Map(d.crops.map(c => [c.id, c.name]));
	const item = new Map(d.items.map(i => [i.id, i]));
	const itemByName = new Map(d.items.map(i => [i.name.toLocaleLowerCase(), i]));

	let server = store.get<Server>(SERVER_KEY, 'eu');
	let planets: Planet[] = [];
	let goods: GoodsItem[] = [];
	let planetCount = 0;
	let resetAt = 0;
	let crop: string | null = null;
	let tab = '';
	let query = '';

	const mine = () => store.get<Record<string, string>>(MINE_KEY, {});
	const reported = () => store.get<Record<string, number>>(REPORTED_KEY, {});
	const left = () => {
		const mins = Math.max(0, Math.round((resetAt - Date.now()) / 60_000));
		return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
	};
	const codeButton = (code: string) => `<button type="button" class="pv-code" data-star="${esc(code)}" aria-label="${esc(fill(t.copyOf, { code }))}"><span>${esc(code)}</span><i>${esc(words.copy)}</i></button>`;
	const actions = (id: string) => {
		if (mine()[id]) return `<span class="pv-act"><button type="button" class="pv-ib" data-remove="${id}" data-tip="${esc(t.remove)}" aria-label="${esc(t.remove)}">✕</button></span>`;
		const done = reported()[id];
		return `<span class="pv-act"><button type="button" class="pv-ib${done ? ' done' : ''}" data-report="${id}" data-tip="${esc(done ? t.thanks : t.reportTip)}" aria-label="${esc(t.report)}"${done ? ' disabled' : ''}>⚑</button></span>`;
	};

	function renderMarket() {
		if (!planets.length) { list!.innerHTML = `<div class="pv-empty"><p>${esc(t.emptyGm)}</p><button type="button" class="pv-btn" data-share>${esc(t.share)}</button></div>`; return; }
		const ids = [...new Set(planets.flatMap(p => p.crops.map(c => c.crop)))].sort((a, b) => d.crops.findIndex(c => c.id === a) - d.crops.findIndex(c => c.id === b));
		if (!crop || !ids.includes(crop)) crop = ids[0];
		const avg = new Map(ids.map(id => {
			const prices = planets.flatMap(p => p.crops.filter(c => c.crop === id).map(c => c.price));
			return [id, prices.reduce((a, b) => a + b, 0) / prices.length];
		}));
		const priceOf = (p: Planet) => p.crops.find(c => c.crop === crop)?.price ?? 0;
		const sorted = [...planets].sort((a, b) => priceOf(b) - priceOf(a));
		const shown = sorted.filter(p => priceOf(p) > 0);
		const own = mine();
		list!.innerHTML = `<div class="pv-crops" role="group" aria-label="${esc(t.bestFor)}"><span class="pv-lb">${esc(t.bestFor)}</span>${ids.map(id =>
			`<button type="button" data-crop="${id}" class="${id === crop ? 'on' : ''}" aria-pressed="${id === crop}"><span class="pv-dc"><img width="26" height="26" alt="" src="${icon(id)}"></span>${esc(cropName.get(id) ?? id)}</button>`).join('')}</div>`
			+ `<p class="pv-cnt">${esc(fill(t.gmCount, { n: shown.length, server: t.server[server], crop: cropName.get(crop!) ?? '' }))}</p>`
			+ `<div class="pv-cards">${shown.map(p => `<div class="pv-card"><div class="pv-ch">${esc(p.name || words.todayPrices)}</div>${p.crops.map(c => {
				const pct = Math.round((c.price / (avg.get(c.crop) || c.price) - 1) * 100);
				const cls = pct > 0 ? 'pv-up' : pct < 0 ? 'pv-dn' : '';
				return `<div class="pv-rw${c.crop === crop ? ' sel' : ''}"><span class="pv-dc"><img width="34" height="34" alt="${esc(cropName.get(c.crop) ?? '')}" src="${icon(c.crop)}"></span>`
					+ `<span class="pv-v ${cls}"><img width="22" height="22" alt="${esc(words.dough)}" src="${DOUGH}">${num.format(c.price)}</span>`
					+ `<span class="pv-c ${cls}">${pct ? '<i class="pv-arw"></i>' : ''}${Math.abs(pct)}%</span></div>`;
			}).join('')}<div class="pv-ft">${own[p.id] ? `<span class="pv-tag">${esc(t.yours)}</span>` : `<span>↻ ${esc(fill(t.resetIn, { t: left() }))}</span>`}<div class="pv-crow">${codeButton(p.code)}${actions(p.id)}</div></div></div>`).join('')}</div>`;
	}

	function renderGlenn() {
		if (!goods.length) { list!.innerHTML = `<div class="pv-empty"><p>${esc(t.emptyGl)}</p><button type="button" class="pv-btn" data-share>${esc(t.share)}</button></div>`; return; }
		const q = query.trim().toLocaleLowerCase();
		const inTab = goods.filter(g => !tab || item.get(g.id)?.tab === tab);
		const shown = inTab.filter(g => !q || (item.get(g.id)?.name ?? '').toLocaleLowerCase().includes(q));
		const count = (name: string) => goods.filter(g => !name || item.get(g.id)?.tab === name).length;
		const tabLabel = (name: string) => (name ? words[`tab:${name}` as keyof Words] : t.all);
		const focused = document.activeElement?.matches?.('.pv-search input');
		list!.innerHTML = `<div class="pv-tabs"><div class="pv-tabrow">${['', ...TABS].map(name =>
			`<button type="button" data-tab="${name}" class="${name === tab ? 'on' : ''}" aria-pressed="${name === tab}">${esc(tabLabel(name))} <small>${count(name)}</small></button>`).join('')}</div>`
			+ `<span class="pv-dd ppm-dd"><select aria-label="${esc(t.all)}">${['', ...TABS].map(name => `<option value="${name}"${name === tab ? ' selected' : ''}>${esc(tabLabel(name))} (${count(name)})</option>`).join('')}</select></span>`
			+ `<label class="pv-search"><span aria-hidden="true">⌕</span><input type="search" value="${esc(query)}" placeholder="${esc(t.search)}" aria-label="${esc(t.search)}"></label></div>`
			+ `<p class="pv-cnt">${esc(fill(t.glCount, { n: shown.length, p: planetCount, server: t.server[server] }))}</p>`
			+ `<div class="pv-wall">${shown.map(g => `<button type="button" class="pv-wt" data-item="${g.id}"><span class="pv-pic"><img alt="" loading="lazy" src="${icon(g.id)}"></span><span class="pv-n">${esc(item.get(g.id)?.name ?? g.id)}</span>`
				+ `<span class="pv-m"><span><img alt="${esc(words.dough)}" src="${DOUGH}">${num.format(g.price)}</span><span class="pv-on">${esc(fill(t.onPlanets, { n: g.sellers.length }))}</span></span></button>`).join('')}</div>`;
		if (focused) {
			const input = list!.querySelector<HTMLInputElement>('.pv-search input')!;
			input.focus();
			input.setSelectionRange(input.value.length, input.value.length);
		}
	}

	const render = () => (mode === 'market' ? renderMarket() : renderGlenn());

	async function load() {
		tools!.querySelectorAll<HTMLButtonElement>('[data-server]').forEach(b => {
			b.classList.toggle('on', b.dataset.server === server);
			b.setAttribute('aria-pressed', String(b.dataset.server === server));
		});
		list!.innerHTML = `<div class="${mode === 'market' ? 'pv-cards' : 'pv-wall'}" aria-hidden="true">${`<div class="${mode === 'market' ? 'pv-card' : 'pv-wt'} pv-skel"></div>`.repeat(3)}</div>`;
		try {
			const res = await fetch(`/api/pp/${mode === 'market' ? 'market' : 'glenn'}?server=${server}`);
			if (!res.ok) throw new Error(String(res.status));
			const body = await res.json();
			resetAt = body.resetAt;
			if (mode === 'market') planets = body.planets;
			else { goods = body.items; planetCount = body.planets; }
			render();
		} catch {
			list!.innerHTML = `<div class="pv-empty"><p>${esc(t.error)}</p><button type="button" class="pv-btn pv-2" data-retry>${esc(t.retry)}</button></div>`;
		}
	}

	const post = async (path: string, body: unknown) => {
		const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error ?? 'server');
		return data;
	};

	async function copy(button: HTMLButtonElement) {
		try { await navigator.clipboard.writeText(button.dataset.star ?? ''); } catch { return; }
		const label = button.querySelector('i')!;
		label.textContent = t.copied;
		setTimeout(() => { label.textContent = words.copy; }, 1500);
	}

	// ---------- seller list for one Glenn's Goods item ----------

	function openSellers(id: string) {
		const g = goods.find(x => x.id === id);
		if (!g) return;
		const name = item.get(id)?.name ?? id;
		const dim = modal(`<div class="pv-win" role="dialog" aria-modal="true" aria-label="${esc(name)}"><div class="pv-wh"><span class="pv-pic"><img alt="" src="${icon(id)}"></span>`
			+ `<span class="pv-whb"><b>${esc(name)}</b><span class="pv-m"><span>${esc(t.from)}</span><img alt="${esc(words.dough)}" src="${DOUGH}">${num.format(g.price)}</span><span class="pv-sells">${esc(fill(t.sells, { n: g.sellers.length }))}</span></span>`
			+ `<button type="button" class="pv-x" data-close aria-label="${esc(t.close)}">✕</button></div>`
			+ `<div class="pv-plist">${g.sellers.map(s => `<div><span>${esc(s.name || words.starCode)}</span><span class="pv-pp"><img alt="${esc(words.dough)}" src="${DOUGH}">${num.format(s.price)}</span>`
				+ `${s.stock != null ? `<span class="pv-muted">${esc(fill(t.stock, { n: s.stock }))}</span>` : ''}${codeButton(s.code)}${actions(s.id)}</div>`).join('')}</div></div>`);
		dim.addEventListener('click', event => {
			const target = event.target as Element;
			const star = target.closest<HTMLButtonElement>('button[data-star]');
			if (star) copy(star);
			const rep = target.closest<HTMLButtonElement>('button[data-report]');
			if (rep) report(rep);
			const own = target.closest<HTMLButtonElement>('button[data-remove]');
			if (own) removeOwn(own.dataset.remove!).then(() => dim.close());
		});
	}

	function modal(html: string) {
		const dim = document.createElement('div');
		dim.className = 'pv-dim';
		dim.innerHTML = html;
		const close = () => { dim.remove(); document.removeEventListener('keydown', onKey); opener?.focus(); };
		const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
		const opener = document.activeElement as HTMLElement | null;
		dim.addEventListener('click', e => { if (e.target === dim || (e.target as Element).closest('[data-close]')) close(); });
		document.addEventListener('keydown', onKey);
		(tools!.closest('.wiki') ?? document.body).appendChild(dim);
		dim.querySelector<HTMLElement>('input, [data-close]')?.focus();
		return Object.assign(dim, { close });
	}

	async function removeOwn(id: string) {
		try {
			await post('/api/pp/planets/remove', { id, key: mine()[id] });
		} catch { /* already gone */ }
		const rest = { ...mine() };
		delete rest[id];
		store.set(MINE_KEY, rest);
		load();
	}

	async function report(button: HTMLButtonElement) {
		const id = button.dataset.report!;
		await post('/api/pp/planets/report', { id }).catch(() => null);
		store.set(REPORTED_KEY, { ...reported(), [id]: Date.now() });
		button.classList.add('done');
		button.disabled = true;
		button.dataset.tip = t.thanks;
	}

	// ---------- share sheet ----------

	function openShare() {
		const cropsBlock = `<div class="pv-blk"><p class="pv-k">${esc(t.cropsLabel)}<small>${esc(t.cropsHint)}</small></p><div class="pv-w ppm-crops">${d.crops.map(c =>
			`<label class="pv-it"><img alt="" src="${icon(c.id)}"><span class="pv-p">${esc(c.name)}</span><input class="ppm-num" type="number" inputmode="numeric" min="1" max="1000000" name="crop:${c.id}" aria-label="${esc(c.name)}"></label>`).join('')}</div></div>`;
		const goodsBlock = `<div class="pv-blk"><p class="pv-k">${esc(t.goodsLabel)}<small>${esc(t.goodsHint)}</small></p><div class="pv-frw"><input class="pv-inp ppm-plain" list="ppm-items" data-add placeholder="${esc(t.addItem)}" aria-label="${esc(t.addItem)}"></div><div class="ppm-goods"></div></div>`;
		const sheet = modal(`<form class="pv-sheet" role="dialog" aria-modal="true" aria-label="${esc(t.sheetTitle)}" novalidate>`
			+ `<div class="pv-shead"><img alt="" src="${GLENN}"><h2>${esc(t.sheetTitle)}</h2><button type="button" class="pv-x" data-close aria-label="${esc(t.close)}">✕</button></div>`
			+ `<div class="pv-blk"><p class="pv-k">${esc(t.codeLabel)} · ${esc(t.server[server])}<small>${esc(t.codeHint)}</small></p><div class="pv-frw"><input class="pv-inp" name="starCode" required maxlength="24" autocomplete="off" spellcheck="false" placeholder="${esc(words.starCode)}"></div>`
			+ `<p class="pv-k">${esc(t.nameLabel)}<small>${esc(t.nameHint)}</small></p><div class="pv-frw"><input class="pv-inp ppm-plain" name="name" maxlength="24"></div></div>`
			+ (mode === 'market' ? cropsBlock + goodsBlock : goodsBlock + cropsBlock)
			+ `<div class="pv-blk pv-err" hidden><p class="pv-k" data-error></p></div>`
			+ `<div class="pv-btns"><button type="submit" class="pv-btn">${esc(t.send)}</button><button type="button" class="pv-btn pv-2" data-close>${esc(t.close)}</button></div></form>`);
		const form = sheet.querySelector('form')!;
		const goodsList = form.querySelector<HTMLElement>('.ppm-goods')!;
		const add = form.querySelector<HTMLInputElement>('[data-add]')!;
		const addItem = () => {
			const it = itemByName.get(add.value.trim().toLocaleLowerCase());
			if (!it || goodsList.querySelector(`[data-good="${it.id}"]`)) return;
			goodsList.insertAdjacentHTML('beforeend', `<div class="ppm-good" data-good="${it.id}"><img alt="" src="${icon(it.id)}"><span>${esc(it.name)}</span>`
				+ `<input class="ppm-num" type="number" inputmode="numeric" min="1" max="1000000" placeholder="${esc(t.price)}" aria-label="${esc(t.price)}" data-price>`
				+ `<input class="ppm-num" type="number" inputmode="numeric" min="0" max="9999" placeholder="${esc(t.stock)}" aria-label="${esc(t.stock)}" data-stock>`
				+ `<button type="button" class="pv-x" data-drop aria-label="${esc(t.remove)}">✕</button></div>`);
			add.value = '';
			goodsList.querySelector<HTMLInputElement>(`[data-good="${it.id}"] [data-price]`)?.focus();
		};
		add.addEventListener('change', addItem);
		add.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } });
		goodsList.addEventListener('click', e => (e.target as Element).closest('[data-drop]')?.closest('.ppm-good')?.remove());
		const err = form.querySelector<HTMLElement>('.pv-err')!;
		const fail = (code: string) => {
			err.hidden = false;
			err.querySelector('[data-error]')!.textContent = t.errors[code as keyof T['errors']] ?? t.errors.server;
		};
		form.addEventListener('submit', async event => {
			event.preventDefault();
			err.hidden = true;
			const fd = new FormData(form);
			const crops = d.crops.flatMap(c => { const v = Number(fd.get(`crop:${c.id}`)); return v > 0 ? [{ crop: c.id, price: Math.round(v) }] : []; });
			const goodsOut = [...goodsList.querySelectorAll<HTMLElement>('[data-good]')].flatMap(row => {
				const price = Number(row.querySelector<HTMLInputElement>('[data-price]')!.value);
				const stockRaw = row.querySelector<HTMLInputElement>('[data-stock]')!.value;
				return price > 0 ? [{ item: row.dataset.good, price: Math.round(price), stock: stockRaw === '' ? null : Math.round(Number(stockRaw)) }] : [];
			});
			const starCode = String(fd.get('starCode') ?? '').replace(/\s+/g, '').toUpperCase();
			if (!/^[A-Z0-9-]{4,24}$/.test(starCode)) return fail('bad_star_code');
			if (!crops.length && !goodsOut.length) return fail('empty_listing');
			const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
			submit.disabled = true;
			submit.textContent = t.sending;
			try {
				const res = await post('/api/pp/planets', { server, starCode, name: String(fd.get('name') ?? ''), crops, goods: goodsOut });
				store.set(MINE_KEY, { ...mine(), [res.id]: res.key });
				form.innerHTML = `<div class="pv-shead"><img alt="" src="${GLENN}"><h2>${esc(t.sheetTitle)}</h2><button type="button" class="pv-x" data-close aria-label="${esc(t.close)}">✕</button></div>`
					+ `<div class="pv-blk"><div class="pv-lh"><span class="pv-okc">✓</span><span class="pv-lt">${esc(t.done)}</span>${codeButton(starCode)}</div></div>`;
				load();
			} catch (e) {
				fail((e as Error).message);
				submit.disabled = false;
				submit.textContent = t.send;
			}
		});
	}

	// ---------- events ----------

	tools.addEventListener('click', event => {
		const target = event.target as Element;
		const s = target.closest<HTMLButtonElement>('[data-server]');
		if (s && s.dataset.server !== server) {
			server = s.dataset.server as Server;
			store.set(SERVER_KEY, server);
			load();
		}
		if (target.closest('[data-share]')) openShare();
	});
	list.addEventListener('click', event => {
		const target = event.target as Element;
		const b = target.closest<HTMLButtonElement>('button');
		if (!b) return;
		if (b.dataset.share !== undefined) openShare();
		else if (b.dataset.retry !== undefined) load();
		else if (b.dataset.crop) { crop = b.dataset.crop; render(); }
		else if (b.dataset.tab !== undefined) { tab = b.dataset.tab; render(); }
		else if (b.dataset.item) openSellers(b.dataset.item);
		else if (b.dataset.star) copy(b);
		else if (b.dataset.report) report(b);
		else if (b.dataset.remove) removeOwn(b.dataset.remove);
	});
	list.addEventListener('input', event => {
		const input = event.target as HTMLInputElement;
		if (input.matches('.pv-search input')) { query = input.value; render(); }
	});
	list.addEventListener('change', event => {
		const select = event.target as HTMLSelectElement;
		if (select.matches('.ppm-dd select')) { tab = select.value; render(); }
	});
	window.setInterval(() => { if (mode === 'market' && planets.length) list.querySelectorAll('.pv-ft > span:first-child:not(.pv-tag)').forEach(el => { el.textContent = `↻ ${fill(t.resetIn, { t: left() })}`; }); }, 60_000);
	load();
}
}
