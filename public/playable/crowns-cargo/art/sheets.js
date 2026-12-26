// Where things are in the pictures. Works as an ES module; no dependencies.
// ICONS: icons.webp, square cells of 176 px. Cell = [column, row].
export const ICONS = { file: 'icons.webp', cols: 6, rows: 5, cell: {
	wine: [0, 0], oil: [1, 0], cloth: [2, 0], clocks: [3, 0], glass: [4, 0], saffron: [5, 0],
	round: [0, 1], chain: [1, 1], grape: [2, 1], repair: [3, 1], board: [4, 1], retreat: [5, 1],
	market: [0, 2], shipyard: [1, 2], warehouse: [2, 2], money: [3, 2], tavern: [4, 2], governor: [5, 2],
	sail: [0, 3], coin: [1, 3], date: [2, 3], hold: [3, 3], hull: [4, 3], canvas: [5, 3],
	salt: [0, 4], letter: [1, 4], bounty: [2, 4], guns_up: [3, 4], hull_up: [4, 4], hold_up: [5, 4],
} };

// PORTS: the painting of each port and where its signs stand: [left %, top %, pole px], in per cent of the wide picture (16:9).
// left/top is the foot of the sign's board (centre, lower edge); the pole runs from there down to the building.
// No sign covers another at 1280 x 720. signsTall: the same buildings in per cent of the tall picture (9:8), for markers; a building
// outside that picture is left out. Boards of full size do not fit there: on phones the signs are buttons beside the picture.
export const PORTS = {
	lisbon: { wide: 'port-lisbon-wide.webp', tall: 'port-lisbon-tall.webp', signs: { governor: [34.6, 38, 16], money: [45.2, 49.5, 30], market: [57, 64.2, 22], warehouse: [58.6, 49, 18], tavern: [70.4, 55.4, 18], shipyard: [81.6, 56, 18] }, signsTall: { governor: [10.7, 54.9, 14], money: [37, 58.2, 14], market: [62.8, 65.8, 14], warehouse: [61.2, 57, 14], tavern: [77.9, 60.3, 14] } },
	london: { wide: 'port-london-wide.webp', tall: 'port-london-tall.webp', signs: { governor: [81.2, 41, 22], money: [50.2, 53.5, 18], market: [60.6, 63.6, 18], warehouse: [73, 57.6, 16], tavern: [34.2, 51.5, 16], shipyard: [92.6, 61, 24] }, signsTall: { governor: [84, 51.7, 14], money: [50.2, 63.8, 14], market: [65.5, 71.6, 14], warehouse: [81.7, 67.3, 14], tavern: [28.8, 60.9, 14] } },
	seville: { wide: 'port-seville-wide.webp', tall: 'port-seville-tall.webp', signs: { governor: [64.4, 49, 14], money: [34.1, 54.2, 14], market: [58.8, 64.2, 14], warehouse: [47.4, 57.6, 14], tavern: [70.8, 59.4, 14], shipyard: [92.6, 60.6, 24] }, signsTall: { governor: [61, 54, 14], money: [16, 56.4, 14], market: [55.4, 64.8, 14], warehouse: [32, 59.7, 14], tavern: [69.9, 60.6, 14] } },
};

// Portraits. Inês has three moods; the governors are square heads for a round frame.
export const FACES = { ines: 'ines.webp', 'ines-amused': 'ines-amused.webp', 'ines-worried': 'ines-worried.webp', 'ines-medal': 'ines-medal.webp', rook: 'rook.webp', 'rook-medal': 'rook-medal.webp',
	'governor-lisbon': 'governor-lisbon.webp', 'governor-london': 'governor-london.webp', 'governor-seville': 'governor-seville.webp' };

// chart.webp has its four blank sheets painted in. For a chart that is uncovered during the game use chart-open.webp
// and lay the sheets on it: [x, y, width, height] in chart pixels (1280 x 760). Not needed for step 2.
export const CHART_SHEETS = {
	americasNorth: { file: 'sheet-1.webp', box: [0, 41.2, 296.5, 444.7] }, americasSouth: { file: 'sheet-2.webp', box: [64.7, 444.7, 333.5, 263.5] },
	asia: { file: 'sheet-3.webp', box: [950, 25.3, 330, 436.5] }, southernSea: { file: 'sheet-4.webp', box: [1010, 436.5, 270, 247.6] },
};

// ---- step 3 ---------------------------------------------------------------------------------------------------------

// ICONS2: icons2.webp, same cells of 176 px as ICONS. The last row is the six ship types as outlines with a pale rim.
export const ICONS2 = { file: 'icons2.webp', cols: 6, rows: 3, cell: {
	tobacco: [0, 0], emeralds: [1, 0], cocoa: [2, 0], sugar: [3, 0], licence: [4, 0], loan: [5, 0],
	key: [0, 1], rumour: [1, 1], passenger: [2, 1], target: [3, 1], officer: [4, 1], ledger: [5, 1],
	caravel: [0, 2], pinnace: [1, 2], fluyt: [2, 2], brigantine: [3, 2], frigate: [4, 2], galleon: [5, 2],
} };

// CHART_SHIPS: the ship on the chart, by type of the flagship; 200 px square, sailing right (mirror it to sail left).
export const CHART_SHIPS = { caravel: 'chart-caravel.webp', pinnace: 'chart-pinnace.webp', fluyt: 'chart-flute.webp', brigantine: 'chart-brigantine.webp', frigate: 'chart-frigate.webp', galleon: 'chart-galleon.webp' };

// FORMATIONS: where the hulls stand in a battle: [x, y, scale]; x and y in shares of the scene, y is the hull's water point (o in fleet.js).
// Pixels per sprite unit = min(width / unit[0], height / unit[1]) * scale of the shape * scale of the place * SPRITE_SIZE of the ship.
// Our first place is the flagship, the first enemy place is the leader. Draw by y, farthest first: hulls and gun rows then stay in sight
// (worst case found: two large ships against two on a phone, where about a quarter of the far enemy's hull is behind our second ship).
// One against one is as in battle.js, except a slightly smaller enemy on the phone. If a ship drops out, keep the places: moving the rest is confusing.
// Three name boards on a phone: put them in one row at y 58 px, 112 px wide, with a pointer; above the ships they would cover each other.
export const SPRITE_SIZE = { caravel: 1.22, pinnace: 1.29, fluyt: 1.1, brigantine: 1.18, frigate: 1.05, galleon: 1, sloop: 1.62, brig: 1.06, 'raider-near': 0.98, xebec: 1.05 };
export const FORMATIONS = {
	wide: { sky: 0.36, unit: [1280, 574], scale: 1,
		ours: { 1: [[0.235, 0.86, 1]], 2: [[0.2, 0.9, 0.8], [0.4, 0.66, 0.52]], 3: [[0.285, 0.93, 0.64], [0.1, 0.78, 0.46], [0.44, 0.63, 0.42]], 4: [[0.345, 0.93, 0.56], [0.115, 0.9, 0.46], [0.235, 0.6, 0.36], [0.46, 0.585, 0.35]] },
		foes: { 1: [[0.72, 0.8, 1.08]], 2: [[0.6, 0.89, 0.92], [0.86, 0.64, 0.74]], 3: [[0.635, 0.92, 0.72], [0.89, 0.8, 0.62], [0.77, 0.555, 0.5]] } },
	low: { sky: 0.34, unit: [660, 300], scale: 0.5,
		ours: { 1: [[0.215, 0.78, 1]], 2: [[0.18, 0.9, 0.84], [0.385, 0.66, 0.56]], 3: [[0.28, 0.93, 0.7], [0.09, 0.78, 0.5], [0.43, 0.63, 0.46]], 4: [[0.33, 0.94, 0.62], [0.11, 0.9, 0.5], [0.22, 0.6, 0.4], [0.44, 0.585, 0.38]] },
		foes: { 1: [[0.7, 0.76, 1.04]], 2: [[0.6, 0.88, 0.9], [0.86, 0.66, 0.78]], 3: [[0.62, 0.93, 0.76], [0.89, 0.82, 0.66], [0.76, 0.58, 0.54]] } },
	tall: { sky: 0.27, unit: [360, 440], scale: 0.52,
		ours: { 1: [[0.31, 0.83, 1]], 2: [[0.37, 0.93, 0.78], [0.215, 0.605, 0.5]], 3: [[0.53, 0.95, 0.68], [0.195, 0.86, 0.5], [0.32, 0.625, 0.46]], 4: [[0.6, 0.955, 0.6], [0.205, 0.93, 0.5], [0.43, 0.73, 0.44], [0.155, 0.655, 0.4]] },
		foes: { 1: [[0.65, 0.545, 1]], 2: [[0.7, 0.62, 0.8], [0.3, 0.395, 0.62]], 3: [[0.785, 0.69, 0.58], [0.72, 0.455, 0.52], [0.24, 0.42, 0.52]] } },
};

// Six more ports, in the same form as above. Boards up to 182 x 54 px do not touch at 1280 x 720. Veracruz: the warehouse is the store inside the
// island fortress. Amsterdam and Venice: the shipyard lies outside the tall picture.
Object.assign(PORTS, {
	amsterdam: { wide: 'port-amsterdam-wide.webp', tall: 'port-amsterdam-tall.webp', signs: { governor: [38.9, 41, 46], money: [28.4, 48.6, 14], market: [38, 60.9, 14], warehouse: [72.8, 44.8, 41], tavern: [63.5, 52.4, 14], shipyard: [92.6, 57.3, 14] }, signsTall: { governor: [28.4, 50.5, 14], money: [13.5, 53.3, 14], market: [26.7, 64.5, 14], warehouse: [77.3, 53.3, 14], tavern: [63.9, 56.8, 14] } },
	venice: { wide: 'port-venice-wide.webp', tall: 'port-venice-tall.webp', signs: { governor: [45.3, 44.7, 14], money: [72.6, 43.3, 93], market: [38.4, 61.7, 14], warehouse: [61.3, 52.8, 14], tavern: [83.9, 51.5, 53], shipyard: [92.5, 59.3, 14] }, signsTall: { governor: [44.7, 50.4, 14], money: [82, 58.6, 14], market: [35.4, 65, 14], warehouse: [66.4, 57.3, 14] } },
	havana: { wide: 'port-havana-wide.webp', tall: 'port-havana-tall.webp', signs: { governor: [52.4, 47.9, 30], money: [34.4, 47.6, 55], market: [26.2, 59.9, 17], warehouse: [60.7, 57.3, 14], tavern: [40.5, 55.5, 14], shipyard: [89.4, 58.1, 16] }, signsTall: { governor: [44.1, 53.7, 14], money: [17.9, 56.5, 14], market: [7, 63, 14], warehouse: [55.6, 60.2, 14], tavern: [26.7, 58.5, 14], shipyard: [95, 61.3, 14] } },
	cartagena: { wide: 'port-cartagena-wide.webp', tall: 'port-cartagena-tall.webp', signs: { governor: [29.8, 43.9, 44], money: [52, 52, 15], market: [54.1, 62.3, 14], warehouse: [35.4, 61.1, 14], tavern: [37.7, 51.6, 18], shipyard: [89.9, 59.9, 14] }, signsTall: { governor: [7, 52.3, 14], money: [39.2, 56.1, 14], market: [40.9, 65.4, 14], warehouse: [13.2, 64.4, 14], tavern: [20.9, 56.1, 14], shipyard: [91.8, 63.2, 14] } },
	veracruz: { wide: 'port-veracruz-wide.webp', tall: 'port-veracruz-tall.webp', signs: { governor: [29.5, 44.7, 64], money: [38.9, 52.3, 26], market: [41.3, 59.9, 14], warehouse: [92.6, 51.6, 14], tavern: [54.3, 48.7, 73], shipyard: [60.3, 56.6, 14] }, signsTall: { governor: [7, 56.6, 14], money: [18.4, 58.6, 14], market: [21.2, 63.7, 14], warehouse: [90.4, 56.7, 14], tavern: [37.4, 61.1, 14], shipyard: [45.7, 61, 14] } },
	salvador: { wide: 'port-salvador-wide.webp', tall: 'port-salvador-tall.webp', signs: { governor: [53.2, 29.5, 14], money: [31.8, 57.1, 14], market: [53.1, 64.1, 14], warehouse: [64.6, 56.4, 14], tavern: [45.9, 56, 40], shipyard: [83, 60.6, 14] }, signsTall: { governor: [46.5, 36.7, 14], money: [18.2, 60.8, 14], market: [43.9, 66.9, 14], warehouse: [60, 60.2, 14], tavern: [35.8, 63, 14], shipyard: [84.8, 63.9, 14] } },
});

// Faces of step 3. Governors, officers and everything ending in "-medal" are square heads of 304 px for a round frame; the others are busts of
// 880 x 1100 like rook.webp. The three pirates carry the names of their manners in data/battle.js.
Object.assign(FACES, {
	'governor-amsterdam': 'governor-amsterdam.webp', 'governor-venice': 'governor-venice.webp', 'governor-havana': 'governor-havana.webp',
	'governor-cartagena': 'governor-cartagena.webp', 'governor-veracruz': 'governor-veracruz.webp', 'governor-salvador': 'governor-salvador.webp',
	'officer-gunner': 'officer-gunner.webp', 'officer-carpenter': 'officer-carpenter.webp', 'officer-purser': 'officer-purser.webp',
	'officer-pilot': 'officer-pilot.webp', 'officer-boatswain': 'officer-boatswain.webp', 'officer-sailmaker': 'officer-sailmaker.webp',
	'merchant-veracruz': 'merchant-veracruz.webp', 'merchant-veracruz-medal': 'merchant-veracruz-medal.webp',
	'pirate-rammer': 'pirate-rammer.webp', 'pirate-rammer-medal': 'pirate-rammer-medal.webp', 'pirate-boarder': 'pirate-boarder.webp',
	'pirate-boarder-medal': 'pirate-boarder-medal.webp', 'pirate-mender': 'pirate-mender.webp', 'pirate-mender-medal': 'pirate-mender-medal.webp',
	'rook-amused': 'rook-amused.webp', 'rook-grave': 'rook-grave.webp',
});

// CHARTS: the chart by state. Same size, same projection, same ports; Europe, Africa and the open sea between are alike in all of them, so one can
// simply be faded into the next. To lift the American sheets one by one, lay sheet-1 and sheet-2 (CHART_SHEETS) on `atlantic` and move them away.
export const CHARTS = { europe: 'chart.webp', atlantic: 'chart-atlantic.webp', world: 'chart-open2.webp' };

// ---- step 4
// The other three captains, with the same three expressions as Ines and a medallion of 240 px each.
Object.assign(FACES, {
	hale: 'hale.webp', 'hale-amused': 'hale-amused.webp', 'hale-worried': 'hale-worried.webp', 'hale-medal': 'hale-medal.webp',
	annika: 'annika.webp', 'annika-amused': 'annika-amused.webp', 'annika-worried': 'annika-worried.webp', 'annika-medal': 'annika-medal.webp',
	marco: 'marco.webp', 'marco-amused': 'marco-amused.webp', 'marco-worried': 'marco-worried.webp', 'marco-medal': 'marco-medal.webp',
});

// ICONS3: icons3.webp, cells of 176 px as before; the last three cells of the second row are empty. pass = the pass or licence for Asia.
export const ICONS3 = { file: 'icons3.webp', cols: 6, rows: 2, cell: {
	pepper: [0, 0], nutmeg: [1, 0], tea: [2, 0], silk: [3, 0], porcelain: [4, 0], copperware: [5, 0],
	pass: [0, 1], music: [1, 1], deeds: [2, 1],
} };

// The five ports of Asia. Table Bay (capetown) has no town: only the elders' meeting place (governor), the market and the repair beach have a sign.
Object.assign(PORTS, {
	goa: { wide: 'port-goa-wide.webp', tall: 'port-goa-tall.webp', signs: { governor: [45.2, 49.6, 28], money: [30.9, 49.7, 56], market: [54.7, 60.7, 14], warehouse: [64.6, 53.1, 39], tavern: [37, 57.6, 14], shipyard: [85, 57.3, 14] }, signsTall: { governor: [34.7, 55.2, 14], money: [15.4, 58.6, 14], market: [47.4, 63.1, 14], warehouse: [61.5, 59.5, 14], tavern: [23.4, 60.4, 14], shipyard: [88.6, 60.1, 14] } },
	malacca: { wide: 'port-malacca-wide.webp', tall: 'port-malacca-tall.webp', signs: { governor: [51.5, 44.6, 52], money: [31.5, 44.5, 100], market: [29.1, 59.6, 14], warehouse: [59.1, 52.5, 14], tavern: [27, 52, 46], shipyard: [87.1, 56, 14] }, signsTall: { governor: [42.7, 54.2, 14], money: [14.9, 60, 14], market: [11.1, 62.8, 14], warehouse: [53.1, 56.5, 14], tavern: [8.6, 60, 14], shipyard: [90.3, 59.6, 14] } },
	macau: { wide: 'port-macau-wide.webp', tall: 'port-macau-tall.webp', signs: { governor: [39.9, 50.2, 59], money: [29.8, 57.7, 15], market: [55.6, 62.3, 17], warehouse: [62.3, 51.6, 64], tavern: [69.8, 59.1, 15], shipyard: [86.9, 59.5, 14] }, signsTall: { governor: [25.3, 60, 14], money: [11.4, 61.3, 14], market: [47.2, 65.5, 14], warehouse: [56, 61.9, 14], tavern: [66.3, 62.5, 14], shipyard: [89, 62.7, 14] } },
	nagasaki: { wide: 'port-nagasaki-wide.webp', tall: 'port-nagasaki-tall.webp', signs: { governor: [67, 38.2, 14], money: [48.8, 49.2, 14], market: [42.2, 41.4, 86], warehouse: [64.4, 64, 14], tavern: [33.8, 49.4, 14], shipyard: [85.2, 49.6, 14] }, signsTall: { governor: [70.9, 44.1, 14], money: [45.7, 53.6, 14], market: [36.7, 55.5, 14], warehouse: [65.7, 66.7, 14], tavern: [25.3, 53.8, 14], shipyard: [95, 54, 14] } },
	capetown: { wide: 'port-capetown-wide.webp', tall: 'port-capetown-tall.webp', signs: { governor: [35.1, 57, 37], market: [42.8, 64.6, 14], shipyard: [91.1, 63.4, 14] }, signsTall: { governor: [17.6, 62.8, 14], market: [26.1, 66.6, 14], shipyard: [88.9, 65.6, 14] } },
});

// Enemies of the Asian seas: a war junk of the China coast and a grab of the west coast of India. Mirror nothing: they face our side like raider-near.
Object.assign(SPRITE_SIZE, { junk: 1.02, grab: 1.1 });

// People of the Asian chapters. governor-*, siti and lin are heads of 304 px like the other governors; rui, rui-open, fell, agnese and children are
// busts of 880 x 1100 with a medallion of 304 px each. rui = closed, rui-open = opened up. children = Luzia (left) and Simao in one picture.
Object.assign(FACES, {
	'governor-goa': 'governor-goa.webp', 'governor-malacca': 'governor-malacca.webp', 'governor-macau': 'governor-macau.webp', 'governor-nagasaki': 'governor-nagasaki.webp', 'governor-tablebay': 'governor-tablebay.webp',
	siti: 'siti.webp', lin: 'lin.webp',
	rui: 'rui.webp', 'rui-open': 'rui-open.webp', 'rui-medal': 'rui-medal.webp', 'rui-open-medal': 'rui-open-medal.webp', fell: 'fell.webp', 'fell-medal': 'fell-medal.webp',
	agnese: 'agnese.webp', 'agnese-medal': 'agnese-medal.webp', children: 'children.webp', 'children-medal': 'children-medal.webp',
});

// The Atlantic chart with a larger sheet over Asia (India and the islands are wholly covered; the southern sea stays covered too).
// To lift the sheet: chart-open2.webp below, sheet-3b.webp in its box on top, and move it away.
CHARTS.atlantic2 = 'chart-atlantic2.webp';
CHART_SHEETS.asiaLarge = { file: 'sheet-3b.webp', box: [947.1, 0, 332.9, 541.8] };

// Fluyt and frigate drawn so that they differ at small size: tan sails and pale wood against white sails, a near black hull and a cream gun band.
// Use them in place of the older pictures: FLEET.fluyt2 / frigate2 in battle, CHART_SHIPS2 on the chart.
Object.assign(SPRITE_SIZE, { fluyt2: 1.17, frigate2: 1.05, 'caravel-hale': 1.22, 'caravel-annika': 1.22, 'caravel-marco': 1.22 });
export const CHART_SHIPS2 = { ...CHART_SHIPS, fluyt: 'chart-flute2.webp', frigate: 'chart-frigate2.webp', 'caravel-hale': 'chart-caravel-hale.webp', 'caravel-annika': 'chart-caravel-annika.webp', 'caravel-marco': 'chart-caravel-marco.webp' };

// TITLE: the background for the four captains (it holds no people). people: [face, centre x %, top y %, height %] of the view, farthest first; width = height * 0.8.
// wide is 16:9, tall 3:4 (show it with cover, bottom centre). The sky above 25 % (wide) or 40 % (tall) is kept quiet for the name.
// In the tall view the two at the back end at 90 %: let buttons or a panel cover everything below 88 %.
export const TITLE = { wide: 'title-wide.webp', tall: 'title-tall.webp',
	people: [['hale', 62, 41, 68], ['annika-amused', 38, 46, 62], ['ines-amused', 18, 39, 72], ['marco', 81, 46, 64]],
	peopleTall: [['hale', 65, 45, 45], ['annika-amused', 42, 50, 41], ['ines-amused', 25, 62, 42], ['marco', 81, 63, 40]] };

// Esperança de Jesus, Salvador (Annika's story): bust of 880 x 1100 and medallion of 304 px.
Object.assign(FACES, { esperanca: 'esperanca.webp', 'esperanca-grave': 'esperanca-grave.webp', 'esperanca-medal': 'esperanca-medal.webp' });
