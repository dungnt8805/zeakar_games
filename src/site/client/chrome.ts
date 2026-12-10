// The header's behaviour: mobile menu (Navbar.astro), language picker (LanguageSwitcher.astro) and theme picker
// (ThemeSwitcher.astro).

export function initMobileMenu() {
	const button = document.querySelector<HTMLButtonElement>('#mobile-menu-btn');
	const menu = document.querySelector<HTMLElement>('#mobile-menu');
	if (!button || !menu) return;
	const close = () => { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); };
	button.addEventListener('click', () => { menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden)); });
	menu.querySelectorAll('a').forEach(link => link.addEventListener('click', close));
	document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { close(); button.focus(); } });
	matchMedia('(min-width: 1024px)').addEventListener('change', event => { if (event.matches) close(); });
}

/**
 * The header's group menus (Games, Wikis): <details> disclosures that close on an outside click, Escape, or when
 * another menu or picker opens. Also marks the header once the page has scrolled, for its shadow.
 */
export function initNavMenus() {
	const header = document.querySelector<HTMLElement>('.site-header');
	if (header) {
		const mark = () => header.classList.toggle('is-scrolled', scrollY > 4);
		mark();
		addEventListener('scroll', mark, { passive: true });
	}
	const menus = [...document.querySelectorAll<HTMLDetailsElement>('.nav-menu')];
	for (const menu of menus) {
		menu.addEventListener('toggle', () => {
			if (!menu.open) return;
			document.querySelectorAll<HTMLDetailsElement>('.nav-menu[open], .language-picker[open], .theme-picker[open]').forEach(other => { if (other !== menu) other.open = false; });
		});
		menu.addEventListener('keydown', event => {
			if (event.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary')?.focus(); }
		});
		menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { menu.open = false; }));
	}
	if (menus.length) document.addEventListener('click', event => { for (const menu of menus) if (!menu.contains(event.target as Node)) menu.open = false; });
}

export function initLanguagePickers() {
	for (const picker of document.querySelectorAll<HTMLDetailsElement>('.language-picker')) {
		document.addEventListener('click', event => { if (!picker.contains(event.target as Node)) picker.open = false; });
		picker.addEventListener('keydown', event => { if (event.key === 'Escape') { picker.open = false; picker.querySelector('summary')?.focus(); } });
		picker.addEventListener('toggle', () => { if (picker.open) document.querySelectorAll<HTMLDetailsElement>('.theme-picker[open], .nav-menu[open]').forEach(other => { other.open = false; }); });
	}
}

type ThemeApi = { set(choice: string): void };

export function initThemePickers() {
	const root = document.documentElement;
	for (const picker of document.querySelectorAll<HTMLDetailsElement>('.theme-picker')) {
		const summary = picker.querySelector('summary')!;
		const current = picker.querySelector('.theme-picker-current')!;
		const buttons = [...picker.querySelectorAll<HTMLButtonElement>('[data-theme-option]')];
		const sync = () => {
			const choice = root.dataset.themeChoice ?? 'auto';
			for (const button of buttons) {
				const active = button.dataset.themeOption === choice;
				button.setAttribute('aria-pressed', String(active));
				button.querySelector('.theme-check')!.textContent = active ? '✓' : '';
				if (active) {
					current.textContent = button.dataset.name ?? '';
					summary.setAttribute('aria-label', `${picker.dataset.label}: ${button.dataset.name}`);
				}
			}
		};
		sync();
		document.addEventListener('milaan:theme', sync);
		for (const button of buttons) button.addEventListener('click', () => {
			(window as Window & { milaanTheme?: ThemeApi }).milaanTheme?.set(button.dataset.themeOption!);
			picker.open = false;
			summary.focus();
		});
		document.addEventListener('click', event => { if (!picker.contains(event.target as Node)) picker.open = false; });
		picker.addEventListener('toggle', () => {
			if (picker.open) document.querySelectorAll<HTMLDetailsElement>('.language-picker[open], .theme-picker[open], .nav-menu[open]').forEach(other => { if (other !== picker) other.open = false; });
		});
		picker.addEventListener('keydown', event => {
			if (event.key === 'Escape') { picker.open = false; summary.focus(); return; }
			if (!picker.open || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
			event.preventDefault();
			const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
			const next = event.key === 'ArrowDown' ? (index + 1) % buttons.length : (index <= 0 ? buttons.length : index) - 1;
			buttons[next].focus();
		});
	}
}
