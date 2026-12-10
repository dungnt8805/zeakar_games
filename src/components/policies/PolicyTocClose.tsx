'use client';

import { useEffect } from 'react';

/** Closes the mobile table of contents after a jump (PolicyPage.astro's script). */
export function PolicyTocClose() {
	useEffect(() => {
		for (const link of document.querySelectorAll('.legal-mobile-toc a')) {
			link.addEventListener('click', () => { const menu = link.closest('details'); if (menu) menu.open = false; });
		}
	}, []);
	return null;
}
