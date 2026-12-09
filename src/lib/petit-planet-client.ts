/**
 * Behaviour for the mirrored Petit Planet wiki pages. The markup comes from gameta's server render without its
 * Vue app, so menus, filters, search, tabs and "show more" are wired up here from the markup alone.
 */

const norm = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const ownText = (el: Element) => [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
const isHidden = (el: HTMLElement) => el.style.display === 'none';
const show = (el: HTMLElement, visible: boolean) => { el.style.display = visible ? '' : 'none'; };

export function initPetitPlanet() {
	const root = document.querySelector<HTMLElement>('.ppw');
	if (!root) return;
	initHeader(root);
	initShowMore(root);
	initPairs(root);
	initCopy(root);
	initStarsea(root);
	const main = root.querySelector('main');
	if (main) {
		initListing(main);
		initHomeSearch(main, root.dataset.ppLang ?? 'en', root.dataset.ppHome ?? '/petit-planet/');
	}
}

// ---------- header ----------

function initHeader(root: HTMLElement) {
	const header = root.querySelector('header.bar');
	if (!header) return;
	const here = location.pathname;
	const links = [...header.querySelectorAll<HTMLAnchorElement>('a[href]')].filter(a => !a.classList.contains('logo'));
	// Longest matching prefix wins, so /petit-planet/flowers/breeding/ beats /petit-planet/flowers/.
	let best = 0;
	for (const a of links) {
		const path = new URL(a.href).pathname;
		if (here.startsWith(path)) best = Math.max(best, path.length);
	}
	for (const a of links) {
		if (best && new URL(a.href).pathname.length === best && here.startsWith(new URL(a.href).pathname)) {
			a.classList.add('on');
			a.closest('.navm')?.querySelector(':scope > .ni')?.classList.add('on');
		}
	}
	const menus = [...header.querySelectorAll<HTMLElement>('.navm')];
	const closeAll = (except?: HTMLElement) => menus.forEach(menu => {
		if (menu === except) return;
		menu.classList.remove('open');
		menu.querySelector(':scope > button')?.setAttribute('aria-expanded', 'false');
	});
	for (const menu of menus) {
		menu.querySelector(':scope > button')?.addEventListener('click', event => {
			event.stopPropagation();
			const open = !menu.classList.contains('open');
			closeAll(menu);
			menu.classList.toggle('open', open);
			(event.currentTarget as HTMLElement).setAttribute('aria-expanded', String(open));
		});
	}
	document.addEventListener('click', () => closeAll());
	document.addEventListener('keydown', event => { if (event.key === 'Escape') closeAll(); });
	const burger = header.querySelector<HTMLButtonElement>('.burger');
	const mnav = header.querySelector<HTMLElement>('.mnav');
	burger?.addEventListener('click', () => {
		const open = !mnav?.classList.contains('open');
		mnav?.classList.toggle('open', open);
		burger.setAttribute('aria-expanded', String(open));
	});
}

// ---------- small widgets ----------

/** "+83" buttons reveal the links hidden next to them. */
function initShowMore(root: HTMLElement) {
	for (const button of root.querySelectorAll<HTMLButtonElement>('button.more')) {
		button.addEventListener('click', () => {
			button.parentElement?.querySelectorAll<HTMLElement>(':scope > [style*="display:none"], :scope > [style*="display: none"]').forEach(el => show(el, true));
			button.remove();
		});
	}
}

/**
 * Guides show PC and phone versions as sibling pairs (the second hidden), switched by the `.plat` buttons.
 * Generic: any hidden element right after a visible sibling of the same tag and class is the other half of a pair.
 */
function initPairs(root: HTMLElement) {
	const toggles = [...root.querySelectorAll<HTMLElement>('.plat')];
	if (!toggles.length) return;
	const pairs: HTMLElement[][] = [];
	for (const el of root.querySelectorAll<HTMLElement>('main [style*="display:none"]')) {
		const prev = el.previousElementSibling as HTMLElement | null;
		if (prev && prev.tagName === el.tagName && prev.className === el.className && !isHidden(prev)) pairs.push([prev, el]);
	}
	const choose = (index: number) => {
		pairs.forEach(pair => pair.forEach((el, i) => show(el, i === index)));
		toggles.forEach(group => group.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === index)));
	};
	toggles.forEach(group => group.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => choose(i))));
}

function initCopy(root: HTMLElement) {
	root.addEventListener('click', async event => {
		const button = (event.target as Element).closest<HTMLButtonElement>('button.cp2, button[data-copy]');
		if (!button || button.closest('#pp-codes-live')) return;
		const code = button.dataset.copy ?? button.closest('tr')?.querySelector('.ccode')?.textContent ?? button.parentElement?.querySelector('b')?.textContent ?? '';
		if (!code.trim()) return;
		try { await navigator.clipboard.writeText(code.trim()); } catch { return; }
		const label = button.textContent;
		button.textContent = '✓';
		setTimeout(() => { button.textContent = label; }, 1500);
	});
}

/** Island pins only work with the Vue app; send them to the zone page, which lists every island. */
function initStarsea(root: HTMLElement) {
	const zone = root.querySelector<HTMLAnchorElement>('.sszc a.sszcard');
	if (!zone) return;
	root.querySelectorAll<HTMLButtonElement>('button.sspin, .ssil button').forEach(button => {
		button.addEventListener('click', () => { location.href = zone.href; });
	});
}

// ---------- list pages: search, filter menus, sort, tabs ----------

interface Item { el: HTMLElement; text: string; section: HTMLElement | null; }

/** Repeated cards: links in a grid, or same-class blocks such as the riddle cards. */
function findItems(main: HTMLElement): Item[] {
	const items: Item[] = [];
	for (const box of main.querySelectorAll<HTMLElement>('div, nav')) {
		if (box.closest('header, .fmenu, .fdd, table')) continue;
		const kids = [...box.children] as HTMLElement[];
		if (kids.length < 2) continue;
		const first = kids[0];
		const same = kids.every(k => k.tagName === first.tagName && (k.tagName === 'A' ? true : k.className === first.className && !!k.className));
		if (!same || !['A', 'DIV', 'ARTICLE'].includes(first.tagName)) continue;
		if (first.tagName === 'A' && box.matches('nav')) continue; // tab rows, breadcrumbs
		for (const el of kids) items.push({ el, text: norm(`${el.textContent ?? ''} ${el.getAttribute('title') ?? ''}`), section: el.closest('section') });
	}
	return items;
}

function initListing(main: HTMLElement) {
	// The home page's box searches the whole wiki (initHomeSearch), not the cards below it.
	const search = [...main.querySelectorAll<HTMLInputElement>('.fbox input[type="search"], .rdsrch input[type="search"]')].find(i => !i.closest('.home-hero'));
	const dropdowns = [...main.querySelectorAll<HTMLElement>('.fdd')].filter(fdd => fdd.querySelector('.fmenu'));
	const tabs = main.querySelector<HTMLElement>('.rtabs');
	if (!search && !dropdowns.length && !tabs) return;
	const items = findItems(main);
	if (!items.length) return;
	const sections = [...new Set(items.map(i => i.section).filter(Boolean))] as HTMLElement[];
	const filters = new Map<HTMLElement, string | null>();
	let tabFilter: ((section: HTMLElement | null) => boolean) | null = null;

	const apply = () => {
		const q = norm(search?.value ?? '');
		for (const item of items) {
			let visible = !q || item.text.includes(q);
			for (const value of filters.values()) if (value && !item.text.includes(value)) visible = false;
			if (tabFilter && !tabFilter(item.section)) visible = false;
			show(item.el, visible);
		}
		for (const section of sections) {
			const own = items.filter(i => i.section === section);
			show(section, own.some(i => !isHidden(i.el)));
		}
	};
	search?.addEventListener('input', apply);

	for (const fdd of dropdowns) {
		const menu = fdd.querySelector<HTMLElement>('.fmenu')!;
		const buttons = [...menu.querySelectorAll<HTMLButtonElement>('button.frw')];
		const toggle = (open: boolean) => { menu.style.display = open ? 'flex' : 'none'; };
		fdd.addEventListener('click', event => {
			if ((event.target as Element).closest('.fmenu')) return;
			event.stopPropagation();
			toggle(menu.style.display === 'none');
		});
		fdd.addEventListener('keydown', event => {
			if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(menu.style.display === 'none'); }
			if (event.key === 'Escape') toggle(false);
		});
		document.addEventListener('click', event => { if (!fdd.contains(event.target as Node)) toggle(false); });
		if (!buttons.length) continue; // category menus are plain links

		const label = [...fdd.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
		const isSort = !!fdd.querySelector(':scope > .ic img[src$="/ui/sort.webp"], :scope > img[src$="/ui/sort.webp"]');
		const options = buttons.map(b => ({ button: b, name: ownText(b) || (b.textContent ?? '').replace(/\d[\d,.]*$/, '').trim(), count: Number(b.querySelector('.n')?.textContent?.replace(/\D/g, '') ?? NaN) }));

		if (isSort) {
			const sorters = sortersFor(options.length);
			if (!sorters) { fdd.style.display = 'none'; continue; }
			options.forEach((option, i) => option.button.addEventListener('click', () => {
				buttons.forEach(b => b.classList.toggle('on', b === option.button));
				if (label) label.textContent = `${option.name} `;
				toggle(false);
				sortItems(items, sorters[i]);
			}));
			continue;
		}

		// A menu only filters when matching card text reproduces every count it shows; otherwise it would mislead.
		const works = options.slice(1).every(o => Number.isNaN(o.count) || items.filter(i => i.text.includes(norm(o.name))).length === o.count);
		if (!works) { fdd.style.display = 'none'; continue; }
		filters.set(fdd, null);
		options.forEach((option, i) => option.button.addEventListener('click', () => {
			buttons.forEach(b => b.classList.toggle('on', b === option.button));
			if (label) label.textContent = `${option.name} `;
			filters.set(fdd, i === 0 ? null : norm(option.name));
			toggle(false);
			apply();
		}));
	}

	if (tabs) {
		const buttons = [...tabs.querySelectorAll<HTMLButtonElement>('button')];
		const names = buttons.map(b => norm(b.textContent ?? ''));
		const heading = (section: HTMLElement | null) => norm(section?.querySelector('h2')?.textContent ?? '');
		buttons.forEach((button, i) => button.addEventListener('click', () => {
			buttons.forEach(b => b.classList.toggle('on', b === button));
			const last = i === buttons.length - 1 && i > 0;
			tabFilter = i === 0 ? null
				: last ? section => !names.slice(1, -1).some(n => heading(section).includes(n))
				: section => heading(section).includes(names[i]);
			apply();
		}));
	}
	// The "by birthday" toggle on the neighbors page needs data the markup does not carry.
	main.querySelectorAll<HTMLElement>('button.fdd[aria-pressed]').forEach(b => { b.style.display = 'none'; });
}

type Sorter = (a: Item, b: Item) => number;
const QUALITY = ['grey', 'green', 'blue', 'purple', 'gold', 'prismatic'];
const quality = (item: Item) => QUALITY.findIndex(q => item.el.querySelector(`img[src$="tag_${q}.webp"]`) || item.el.querySelector(`.q-${q}`));
const price = (item: Item) => Number(item.el.querySelector('b')?.textContent?.replace(/\D/g, '') || NaN);
const byName: Sorter = (a, b) => a.text.localeCompare(b.text);
const byPrice = (dir: 1 | -1): Sorter => (a, b) => {
	const pa = price(a), pb = price(b);
	if (Number.isNaN(pa) !== Number.isNaN(pb)) return Number.isNaN(pa) ? 1 : -1;
	return (pa - pb) * dir || byName(a, b);
};
/** The wardrobe menus offer A to Z, best quality first, price up and price down, in that order. */
const sortersFor = (n: number): Sorter[] | null => (n === 4 ? [byName, (a, b) => quality(b) - quality(a) || byName(a, b), byPrice(1), byPrice(-1)] : null);

function sortItems(items: Item[], sorter: Sorter) {
	const groups = new Map<Element, Item[]>();
	for (const item of items) {
		const parent = item.el.parentElement!;
		groups.set(parent, [...(groups.get(parent) ?? []), item]);
	}
	for (const [parent, group] of groups) [...group].sort(sorter).forEach(item => parent.appendChild(item.el));
}

// ---------- home search ----------

interface Hit { p: string; t: string; }

function initHomeSearch(main: HTMLElement, lang: string, home: string) {
	const input = main.querySelector<HTMLInputElement>('.home-hero input[type="search"]');
	if (!input) return;
	const label = input.closest('label') ?? input.parentElement!;
	label.style.position = 'relative';
	const list = document.createElement('div');
	list.className = 'fmenu pp-hits';
	list.style.display = 'none';
	label.appendChild(list);
	let index: Hit[] | null = null;
	const load = async () => {
		if (!index) {
			try { index = await (await fetch(`${home}search.json`)).json(); } catch { index = []; }
		}
		return index!;
	};
	input.addEventListener('focus', () => { void load(); });
	input.addEventListener('input', async () => {
		const q = norm(input.value);
		const hits = q.length < 2 ? [] : (await load()).filter(h => norm(h.t).includes(q)).slice(0, 12);
		list.replaceChildren(...hits.map(h => {
			const a = document.createElement('a');
			a.className = 'frw';
			a.href = `${home}${h.p ? `${h.p}/` : ''}`;
			a.textContent = h.t;
			a.lang = lang;
			return a;
		}));
		list.style.display = hits.length ? 'flex' : 'none';
	});
	document.addEventListener('click', event => { if (!label.contains(event.target as Node)) list.style.display = 'none'; });
}
