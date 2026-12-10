'use client';

import { useEffect } from 'react';

const started = new Set<string>();

/** Runs a live widget's browser code (site/client/pp-*.ts) once per page load. */
export function PPLiveInit({ kind }: { kind: 'codes' | 'market' | 'admin' }) {
	useEffect(() => {
		if (started.has(kind)) return;
		started.add(kind);
		if (kind === 'codes') void import('@/site/client/pp-codes').then(m => m.initCodes());
		else if (kind === 'market') void import('@/site/client/pp-market').then(m => m.initMarket());
		else void import('@/site/client/pp-admin').then(m => m.initAdmin());
	}, [kind]);
	return null;
}
