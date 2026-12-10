'use client';

import { useEffect } from 'react';

let started = false;

/** Runs the Aster Strike demo's script once per page load. */
export function AsterPlayableClient() {
	useEffect(() => {
		if (started) return;
		started = true;
		void import('@/site/client/aster-playable').then(m => m.initAsterPlayable());
	}, []);
	return null;
}
