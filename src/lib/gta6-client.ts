/**
 * Behaviour for the mirrored GTA 6 wiki pages (gameta's server render without its Vue app): header menus, the phone
 * menu, dropdown filters, jump pickers, list search and the home page search, wired up from the markup alone.
 */

const norm = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const show = (el: HTMLElement, visible: boolean) => { el.style.display = visible ? '' : 'none'; };
const isHidden = (el: HTMLElement) => el.style.display === 'none';

export function initGta6() {
	const root = document.querySelector<HTMLElement>('.g6w');
	if (!root) return;
	initHeader(root);
	initPopups(root);
	const main = root.querySelector('main');
	if (main) {
		initListing(main);
		initHomeSearch(main, root.dataset.g6Home ?? '/gta6/');
	}
}

function initHeader(root: HTMLElement) {
	const header = root.querySelector<HTMLElement>('header.hd');
	if (!header) return;
	const here = location.pathname;
	const links = [...header.querySelectorAll<HTMLAnchorElement>('.hd-nav a[href]')];
	const best = Math.max(0, ...links.map(a => new URL(a.href).pathname).filter(p => here.startsWith(p)).map(p => p.length));
	for (const a of links) {
		if (best && new URL(a.href).pathname.length === best && here.startsWith(new URL(a.href).pathname)) {
			a.classList.add('on');
			a.closest('.mn')?.querySelector('.mt')?.classList.add('on');
		}
	}
	const menus = [...header.querySelectorAll<HTMLElement>('.mn')];
	const closeAll = (except?: HTMLElement) => menus.forEach(menu => { if (menu !== except) menu.classList.remove('open'); });
	for (const menu of menus) {
		menu.querySelector('.mt')?.addEventListener('click', event => {
			event.stopPropagation();
			closeAll(menu);
			menu.classList.toggle('open');
		});
	}
	document.addEventListener('click', () => closeAll());
	const button = header.querySelector<HTMLButtonElement>('.hd-menu-btn');
	button?.addEventListener('click', () => {
		const open = header.classList.toggle('g6-open');
		button.setAttribute('aria-expanded', String(open));
	});
}

/** Dropdown menus (.dd) and jump pickers (.pk) start hidden; open them from their toggles and close on outside clicks. */
function initPopups(root: HTMLElement) {
	const pairs: [HTMLElement, HTMLElement, HTMLElement][] = [];
	root.querySelectorAll<HTMLElement>('.dd').forEach(dd => {
		const toggle = dd.querySelector<HTMLElement>('.dd-t');
		const menu = dd.querySelector<HTMLElement>('.dd-m');
		if (toggle && menu) pairs.push([dd, toggle, menu]);
	});
	root.querySelectorAll<HTMLElement>('.pk').forEach(pk => {
		const toggle = pk.querySelector<HTMLElement>('.pk-key');
		const menu = pk.querySelector<HTMLElement>('.pk-menu');
		if (toggle && menu) pairs.push([pk, toggle, menu]);
	});
	for (const [box, toggle, menu] of pairs) {
		show(menu, false);
		toggle.addEventListener('click', event => {
			event.stopPropagation();
			const open = isHidden(menu);
			pairs.forEach(([, t, m]) => { show(m, false); t.setAttribute('aria-expanded', 'false'); });
			show(menu, open);
			toggle.setAttribute('aria-expanded', String(open));
		});
		menu.addEventListener('click', event => { if ((event.target as Element).closest('a')) show(menu, false); });
		document.addEventListener('click', event => { if (!box.contains(event.target as Node)) show(menu, false); });
	}
	document.addEventListener('keydown', event => { if (event.key === 'Escape') pairs.forEach(([, , m]) => show(m, false)); });
}

// ---------- list pages ----------

interface Item { el: HTMLElement; text: string; section: HTMLElement | null; }

function findItems(main: HTMLElement): Item[] {
	const items: Item[] = [];
	for (const box of main.querySelectorAll<HTMLElement>('div, ul')) {
		if (box.closest('.dd-m, .pk-menu, header, table, .filters')) continue;
		const kids = [...box.children] as HTMLElement[];
		if (kids.length < 3) continue;
		const first = kids[0];
		const sameTag = kids.every(k => k.tagName === first.tagName);
		const cards = first.tagName === 'A' || (['DIV', 'ARTICLE', 'LI'].includes(first.tagName) && !!first.className && kids.every(k => k.className === first.className));
		if (!sameTag || !cards) continue;
		for (const el of kids) items.push({ el, text: norm(`${el.textContent ?? ''} ${el.querySelector('img')?.alt ?? ''}`), section: el.closest('section') });
	}
	return items;
}

function initListing(main: HTMLElement) {
	const search = main.querySelector<HTMLInputElement>('.q input[type="search"]');
	const filterMenus = [...main.querySelectorAll<HTMLElement>('.filters .dd')].filter(dd => dd.querySelector('.dd-m button'));
	if (!search && !filterMenus.length) return;
	const items = findItems(main);
	if (!items.length) return;
	const sections = [...new Set(items.map(i => i.section).filter(Boolean))] as HTMLElement[];
	const filters = new Map<HTMLElement, string | null>();

	const apply = () => {
		const q = norm(search?.value ?? '');
		for (const item of items) {
			let visible = !q || item.text.includes(q);
			for (const value of filters.values()) if (value && !item.text.includes(value)) visible = false;
			show(item.el, visible);
		}
		for (const section of sections) show(section, items.some(i => i.section === section && !isHidden(i.el)));
	};
	search?.addEventListener('input', apply);

	for (const dd of filterMenus) {
		const buttons = [...dd.querySelectorAll<HTMLButtonElement>('.dd-m button')];
		const options = buttons.map(b => ({ button: b, name: (b.querySelector('span')?.textContent ?? b.textContent ?? '').trim(), count: Number(b.querySelector('small')?.textContent?.replace(/\D/g, '') || NaN) }));
		// A menu only filters when matching card text reproduces every count it shows; otherwise it would mislead.
		const works = options.slice(1).every(o => Number.isNaN(o.count) || items.filter(i => i.text.includes(norm(o.name))).length === o.count);
		if (!works) { dd.style.display = 'none'; continue; }
		filters.set(dd, null);
		const label = dd.querySelector<HTMLElement>('.dd-t b');
		options.forEach((option, i) => option.button.addEventListener('click', () => {
			buttons.forEach(b => { b.classList.toggle('on', b === option.button); b.setAttribute('aria-pressed', String(b === option.button)); });
			if (label) label.textContent = option.name;
			filters.set(dd, i === 0 ? null : norm(option.name));
			show(dd.querySelector<HTMLElement>('.dd-m')!, false);
			apply();
		}));
	}
}

// ---------- home search ----------

interface Hit { p: string; t: string; }

function initHomeSearch(main: HTMLElement, home: string) {
	const form = main.querySelector<HTMLFormElement>('form.sb-field');
	const input = form?.querySelector<HTMLInputElement>('input[type="search"]');
	if (!form || !input) return;
	const box = form.parentElement!;
	box.style.position = 'relative';
	const list = document.createElement('div');
	list.className = 'dd-m g6-hits';
	list.style.display = 'none';
	box.appendChild(list);
	let index: Hit[] | null = null;
	const load = async () => {
		if (!index) {
			try { index = await (await fetch(`${home}search.json`)).json(); } catch { index = []; }
		}
		return index!;
	};
	const render = async () => {
		const q = norm(input.value);
		const hits = q.length < 2 ? [] : (await load()).filter(h => norm(h.t).includes(q)).slice(0, 12);
		list.replaceChildren(...hits.map(h => {
			const a = document.createElement('a');
			a.href = `${home}${h.p}/`;
			a.textContent = h.t;
			return a;
		}));
		list.style.display = hits.length ? 'block' : 'none';
		return hits;
	};
	input.addEventListener('focus', () => { void load(); });
	input.addEventListener('input', () => { void render(); });
	form.addEventListener('submit', async event => {
		event.preventDefault();
		const hits = await render();
		if (hits[0]) location.href = `${home}${hits[0].p}/`;
	});
	document.addEventListener('click', event => { if (!box.contains(event.target as Node)) list.style.display = 'none'; });
}
