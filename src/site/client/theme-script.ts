// Runs inline in <head> before first paint (Layout.astro's theme script): stored choice ("milaan.theme") or the
// device preference. Colours match global.css.
export const THEME_SCRIPT = `(() => {
	const KEY = 'milaan.theme';
	const COLORS = { dark: '#0a0c14', light: '#f5f7fa', gold: '#0d0a06', honey: '#fdf5e2', sunflower: '#ffdd40' };
	const root = document.documentElement;
	const media = matchMedia('(prefers-color-scheme: light)');
	const known = value => Object.prototype.hasOwnProperty.call(COLORS, value);
	let memory = 'auto';
	const stored = () => {
		try { const value = localStorage.getItem(KEY); return known(value) ? value : 'auto'; } catch { return memory; }
	};
	const apply = (choice = stored()) => {
		const theme = choice === 'auto' ? (media.matches ? 'light' : 'dark') : choice;
		root.dataset.theme = theme;
		root.dataset.themeChoice = choice;
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
		document.dispatchEvent(new CustomEvent('milaan:theme', { detail: { choice, theme } }));
	};
	window.milaanTheme = {
		set(choice) {
			if (choice !== 'auto' && !known(choice)) return;
			memory = choice;
			try { choice === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, choice); } catch {}
			apply(choice);
		},
	};
	media.addEventListener('change', () => { if (stored() === 'auto') apply(); });
	addEventListener('storage', event => { if (event.key === KEY) apply(); });
	apply();
})();`;
