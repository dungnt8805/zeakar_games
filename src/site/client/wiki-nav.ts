// The wiki sidebar (components/wiki/WikiSidebar.tsx): the drawer on narrow screens, and the search box, which loads
// /wiki-index/<wiki>.<lang>.json the first time it is used and filters it as you type.

type Entry = { n: string; p: string; t: string };

const WIDE = '(min-width: 1024px)';
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function initWikiNav() {
	const nav = document.getElementById('wiki-nav');
	if (!nav) return;
	initDrawer(nav);
	initSearch(nav);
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
	let entries: (Entry & { key: string })[] | null = null;
	let loading: Promise<void> | null = null;
	const load = () => (loading ??= fetch(input.dataset.index!)
		.then(res => (res.ok ? res.json() : []))
		.then((data: Entry[]) => { entries = data.map(e => ({ ...e, key: fold(e.n) })); })
		.catch(() => { entries = []; }));

	const hide = () => { list.hidden = true; empty.hidden = true; input.setAttribute('aria-expanded', 'false'); };
	const render = () => {
		const q = fold(input.value.trim());
		if (!q || !entries) return hide();
		const hits = entries
			.map(e => ({ e, at: e.key.indexOf(q) }))
			.filter(h => h.at >= 0)
			.sort((a, b) => (a.at === 0 ? 0 : 1) - (b.at === 0 ? 0 : 1) || a.e.n.length - b.e.n.length)
			.slice(0, 8);
		list.replaceChildren(...hits.map(({ e }, i) => {
			const item = document.createElement('li');
			item.setAttribute('role', 'option');
			const link = Object.assign(document.createElement('a'), { href: e.p, id: `wiki-hit-${i}` });
			link.append(Object.assign(document.createElement('span'), { textContent: e.n }));
			if (e.t) link.append(Object.assign(document.createElement('small'), { textContent: e.t }));
			item.append(link);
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
