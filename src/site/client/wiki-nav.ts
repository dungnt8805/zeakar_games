// The wiki sidebar (components/wiki/WikiSidebar.tsx): the drawer on narrow screens, the search box, and the search
// palette (Cmd/Ctrl+K, "/", or the header's search button). Both searches share /wiki-index/<wiki>.<lang>.json,
// loaded the first time either is used. Entries carry the English name too (`a`), so an English proper noun finds the
// item on any language's page; section hubs are marked `h`.

type Entry = { n: string; p: string; t: string; a?: string; h?: 1 };

const WIDE = '(min-width: 1024px)';
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function initWikiNav() {
	const nav = document.getElementById('wiki-nav');
	if (!nav) return;
	initDrawer(nav);
	initSearch(nav);
	initPalette(nav);
}

type Indexed = Entry & { name: string; alt: string };
let index: Promise<Indexed[] | null> | null = null;
/** The index, or null when it did not load; a failed load is not kept, so the next use tries again. */
const loadIndex = (url: string) => (index ??= fetch(url)
	.then(res => (res.ok ? (res.json() as Promise<Entry[]>) : Promise.reject(new Error(String(res.status)))))
	.then(data => data.map(e => ({ ...e, name: fold(e.n), alt: e.a ? fold(e.a) : '' })))
	.catch(() => {
		index = null;
		return null;
	}));

/** Fills a search's status line: "No matches", or, when the index did not load, the failure and a retry button. */
function note(el: HTMLElement, failed: boolean, retry: () => void) {
	if (!failed) {
		el.textContent = el.dataset.empty ?? '';
		return;
	}
	const button = Object.assign(document.createElement('button'), { type: 'button', className: 'wiki-search-retry', textContent: el.dataset.retry ?? '' });
	button.addEventListener('click', retry);
	el.replaceChildren(`${el.dataset.failed ?? ''} `, button);
}

type Hit = Indexed & { viaAlt: boolean };

/**
 * Entries whose name (or English name) contains the query: names starting with it first, among those section hubs
 * first, then shorter names; then the other matches, shorter names first. `viaAlt` marks a hit found by the English
 * name only, which the result shows under the name.
 */
function search(entries: Indexed[], query: string, limit: number): Hit[] {
	const q = fold(query.trim());
	if (!q) return [];
	return entries
		.flatMap(e => {
			const at = e.name.indexOf(q);
			const alt = e.alt ? e.alt.indexOf(q) : -1;
			if (at < 0 && alt < 0) return [];
			return [{ e, prefix: at === 0 || alt === 0, viaAlt: at < 0 }];
		})
		.sort((a, b) => Number(b.prefix) - Number(a.prefix)
			|| (a.prefix ? Number(!!b.e.h) - Number(!!a.e.h) : 0)
			|| a.e.n.length - b.e.n.length)
		.slice(0, limit)
		.map(h => ({ ...h.e, viaAlt: h.viaAlt }));
}

function resultLink(e: Hit, id: string) {
	const link = Object.assign(document.createElement('a'), { href: e.p, id });
	const name = Object.assign(document.createElement('span'), { textContent: e.n });
	if (e.viaAlt && e.a) name.append(Object.assign(document.createElement('span'), { className: 'search-alt', textContent: e.a }));
	link.append(name);
	if (e.t) link.append(Object.assign(document.createElement('small'), { textContent: e.t }));
	return link;
}

function initDrawer(nav: HTMLElement) {
	const toggle = document.getElementById('wiki-nav-toggle') as HTMLButtonElement | null;
	const backdrop = document.querySelector<HTMLElement>('.wiki-nav-backdrop');
	const root = document.documentElement;
	if (!toggle) return;
	const isOpen = () => root.dataset.wikiNav === 'open';
	const open = () => {
		root.dataset.wikiNav = 'open';
		toggle.setAttribute('aria-expanded', 'true');
		if (backdrop) backdrop.hidden = false;
		nav.setAttribute('role', 'dialog');
		nav.setAttribute('aria-modal', 'true');
		requestAnimationFrame(() => (nav.querySelector<HTMLElement>('[aria-current]') ?? nav.querySelector<HTMLElement>('a, input'))?.focus());
	};
	const close = (restoreFocus = true) => {
		if (!isOpen()) return;
		delete root.dataset.wikiNav;
		toggle.setAttribute('aria-expanded', 'false');
		if (backdrop) backdrop.hidden = true;
		nav.removeAttribute('role');
		nav.removeAttribute('aria-modal');
		if (restoreFocus) toggle.focus();
	};
	toggle.addEventListener('click', () => (isOpen() ? close() : open()));
	document.querySelectorAll<HTMLElement>('[data-wiki-nav-close]').forEach(el => el.addEventListener('click', () => close()));
	nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => close(false)));
	document.addEventListener('keydown', event => {
		if (!isOpen()) return;
		if (event.key === 'Escape') { close(); return; }
		if (event.key !== 'Tab') return;
		// Keep focus inside the open drawer.
		const focusable = [...nav.querySelectorAll<HTMLElement>('a[href], button, input')].filter(el => el.offsetParent !== null);
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
		else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
	});
	matchMedia(WIDE).addEventListener('change', event => { if (event.matches) close(false); });
}

function initSearch(nav: HTMLElement) {
	const input = nav.querySelector<HTMLInputElement>('#wiki-search-input');
	const list = nav.querySelector<HTMLUListElement>('#wiki-search-results');
	const empty = nav.querySelector<HTMLElement>('.wiki-search-empty');
	if (!input || !list || !empty) return;
	let entries: Indexed[] | null = null;
	let failed = false;
	const load = () => loadIndex(input.dataset.index!).then(data => { entries = data; failed = !data; });

	const hide = () => { list.hidden = true; empty.hidden = true; input.setAttribute('aria-expanded', 'false'); };
	const render = () => {
		if (!input.value.trim()) return hide();
		if (failed) {
			hide();
			note(empty, true, () => void load().then(render));
			empty.hidden = false;
			return;
		}
		if (!entries) return hide();
		note(empty, false, render);
		const hits = search(entries, input.value, 8);
		list.replaceChildren(...hits.map((e, i) => {
			const item = document.createElement('li');
			item.setAttribute('role', 'option');
			item.append(resultLink(e, `wiki-hit-${i}`));
			return item;
		}));
		list.hidden = !hits.length;
		empty.hidden = !!hits.length;
		input.setAttribute('aria-expanded', String(!!hits.length));
	};

	input.addEventListener('focus', () => void load());
	input.addEventListener('input', () => { void load().then(render); });
	input.addEventListener('keydown', event => {
		const links = [...list.querySelectorAll('a')];
		if (event.key === 'ArrowDown' && links.length) { event.preventDefault(); links[0].focus(); }
		else if (event.key === 'Enter' && links.length) { event.preventDefault(); location.href = links[0].href; }
		else if (event.key === 'Escape' && input.value) { event.stopPropagation(); input.value = ''; hide(); }
	});
	list.addEventListener('keydown', event => {
		const links = [...list.querySelectorAll('a')];
		const index = links.indexOf(document.activeElement as HTMLAnchorElement);
		if (event.key === 'ArrowDown') { event.preventDefault(); links[Math.min(index + 1, links.length - 1)]?.focus(); }
		else if (event.key === 'ArrowUp') { event.preventDefault(); (index <= 0 ? input : links[index - 1]).focus(); }
	});
	document.addEventListener('click', event => { if (!nav.querySelector('.wiki-search')!.contains(event.target as Node)) hide(); });
}

function initPalette(nav: HTMLElement) {
	const dialog = document.getElementById('wiki-palette') as HTMLDialogElement | null;
	const input = document.getElementById('wiki-palette-input') as HTMLInputElement | null;
	const list = document.getElementById('wiki-palette-results') as HTMLUListElement | null;
	const empty = dialog?.querySelector<HTMLElement>('.wiki-palette-empty');
	const url = nav.querySelector<HTMLInputElement>('#wiki-search-input')?.dataset.index;
	if (!dialog || !input || !list || !empty || !url) return;
	const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
	document.querySelectorAll<HTMLElement>('[data-shortcut]').forEach(el => { el.textContent = mac ? '⌘K' : 'Ctrl K'; });

	let hits: Hit[] = [];
	let active = 0;
	let opener: HTMLElement | null = null;
	const select = (i: number) => {
		active = Math.max(0, Math.min(i, hits.length - 1));
		list.querySelectorAll('a').forEach((a, j) => a.setAttribute('aria-selected', String(j === active)));
		const current = list.querySelectorAll('a')[active];
		if (current) { input.setAttribute('aria-activedescendant', current.id); current.scrollIntoView({ block: 'nearest' }); }
		else input.removeAttribute('aria-activedescendant');
	};
	const render = async () => {
		const query = input.value;
		const entries = await loadIndex(url);
		if (query !== input.value) return; // a newer keystroke is already rendering
		hits = entries ? search(entries, query, 12) : [];
		list.replaceChildren(...hits.map((e, i) => {
			const item = document.createElement('li');
			item.setAttribute('role', 'presentation');
			const link = resultLink(e, `wiki-palette-hit-${i}`);
			link.setAttribute('role', 'option');
			link.addEventListener('mousemove', () => { if (active !== i) select(i); });
			item.append(link);
			return item;
		}));
		note(empty, !entries, () => void render());
		empty.hidden = !query.trim() || hits.length > 0;
		input.setAttribute('aria-expanded', String(hits.length > 0));
		select(0);
	};
	const open = () => {
		if (dialog.open) return;
		opener = document.activeElement as HTMLElement | null;
		dialog.showModal();
		input.select();
		void loadIndex(url);
		if (input.value) void render();
	};
	const close = () => { if (dialog.open) dialog.close(); };
	dialog.addEventListener('close', () => opener?.focus?.());

	document.addEventListener('keydown', event => {
		const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName));
		if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			if (dialog.open) close(); else open();
		} else if (event.key === '/' && !typing && !dialog.open) {
			event.preventDefault();
			open();
		}
	});
	document.querySelectorAll<HTMLElement>('[data-wiki-palette-open]').forEach(el => el.addEventListener('click', open));
	dialog.querySelectorAll<HTMLElement>('[data-wiki-palette-close]').forEach(el => el.addEventListener('click', close));
	// A click on the dimmed backdrop (the dialog element itself, outside its content) closes it.
	dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
	input.addEventListener('input', () => void render());
	input.addEventListener('keydown', event => {
		if (event.key === 'ArrowDown') { event.preventDefault(); select(active + 1); }
		else if (event.key === 'ArrowUp') { event.preventDefault(); select(active - 1); }
		else if (event.key === 'Enter' && hits[active]) { event.preventDefault(); location.href = hits[active].p; }
	});
}
