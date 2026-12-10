'use client';

import { useEffect } from 'react';

let started = false;

/** Runs the arcade game page or profile page script (site/client) once the page has loaded. */
export function ArcadeClient({ page }: { page: 'game' | 'profile' }) {
	useEffect(() => {
		if (started) return;
		started = true;
		if (page === 'game') void import('@/site/client/arcade-game').then(m => m.initArcadeGame());
		else void import('@/site/client/profile').then(m => m.initProfile());
	}, [page]);
	return null;
}
