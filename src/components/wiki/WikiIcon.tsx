/** Consistent line icons shared by the wiki navigation and section shortcuts. */
export function WikiIcon({ type }: { type: string }) {
	const paths: Record<string, string> = {
		search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
		home: 'm3 10 9-7 9 7v10H3Z M9 20v-7h6v7',
		fish: 'M4 12s4-6 9-6 8 6 8 6-3 6-8 6-9-6-9-6Zm0 0L1 7v10Zm12-2h.01',
		bugs: 'M8 8h8v8a4 4 0 0 1-8 0Zm2-3h4l2 3H8Zm-6 5h4m8 0h4M3 16h5m8 0h5M6 3l3 3m9-3-3 3M12 9v11',
		crops: 'M12 21V9m0 6C4 15 3 10 3 6c7 0 9 4 9 9Zm0-4c0-6 3-8 9-8 0 6-3 8-9 8Z',
		flowers: 'M12 21v-6m0 4c4 0 6-2 6-4M9 6a3 3 0 1 1 6 0 3 3 0 1 1 3 5 3 3 0 1 1-6 3 3 3 0 1 1-6-3 3 3 0 1 1 3-5Z',
		recipes: 'M4 11h16a8 8 0 0 1-16 0Zm2 9h12M8 3v4m4-4v4m4-4v4',
		furniture: 'M5 12V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5M3 11h3v5h12v-5h3v9H3Zm3 9v2m12-2v2',
		clothes: 'm8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4a4 4 0 0 1-8 0Z',
		characters: 'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3m17 0v-3a5 5 0 0 0-3-4M13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3a4 4 0 0 1 0 8',
		vehicles: 'm5 6-3 8v5h3v-3h14v3h3v-5l-3-8Zm-2 6h18M6 14h.01M18 14h.01',
		missions: 'M21 12a9 9 0 1 1-9-9m5 0h4v4m0-4-9 9m3 0a3 3 0 1 1-3-3',
		map: 'm3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16',
		guides: 'M12 5C8 2 3 3 3 3v16s5-1 9 2c4-3 9-2 9-2V3s-5-1-9 2Zm0 0v16',
		events: 'M4 5h16v16H4Zm0 6h16M8 2v6m8-6v6M8 15h2m4 0h2',
		weapons: 'm3 8 15-3 3 4-9 3-2 7H5l2-8H3Zm8 4 5 2 2-4',
		page: 'M5 2h10l4 4v16H5Zm9 0v5h5M8 12h8m-8 4h6',
	};
	const alias: Record<string, string> = { neighbors: 'characters', outfits: 'clothes', 'shore-creatures': 'fish', animals: 'bugs', 'starsea-map': 'map', places: 'map', story: 'guides', 'patch-notes': 'page', vignettes: 'furniture', cheats: 'missions', challenges: 'missions', collectibles: 'page' };
	return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[alias[type] ?? type] ?? paths.page} /></svg>;
}
