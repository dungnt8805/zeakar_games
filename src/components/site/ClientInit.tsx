'use client';

import { useEffect } from 'react';

let started = false;

/**
 * Runs the ported Astro <script> blocks (site/client/*) once per page load. Each init function checks that its
 * markup is on the page, so every page can mount this.
 */
export function ClientInit() {
	useEffect(() => {
		if (started) return;
		started = true;
		void Promise.all([
			import('@/site/client/chrome').then(m => { m.initMobileMenu(); m.initNavMenus(); m.initLanguagePickers(); m.initThemePickers(); }),
			import('@/site/client/player-account').then(m => m.initPlayerAccount()),
			import('@/site/client/analytics').then(m => m.initAnalytics()),
			document.getElementById('wiki-nav') ? import('@/site/client/wiki-nav').then(m => m.initWikiNav()) : null,
		]);
	}, []);
	return null;
}
