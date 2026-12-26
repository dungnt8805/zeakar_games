import { ASIA, ASIA_PRICE, ASIA_ROUTES, ASIA_SEA, ASIAN_GOODS, ASIAN_PRICE, BAY } from './asia.js';

// Goods, ports, prices and sea routes. Every number of the trade lives here; reasons are in docs/games/crowns-cargo/ECONOMY.md.

/** @typedef {'lisbon' | 'seville' | 'london' | 'amsterdam' | 'venice' | 'havana' | 'cartagena' | 'veracruz' | 'salvador' | 'capetown' | 'goa' | 'malacca' | 'macau' | 'nagasaki'} PortId */
/** @typedef {'wine' | 'salt' | 'oil' | 'saffron' | 'cloth' | 'clocks' | 'glass' | 'tobacco' | 'emeralds' | 'cocoa' | 'sugar' | 'pepper' | 'nutmeg' | 'tea' | 'silk' | 'porcelain' | 'copperware'} GoodId */

/** push = how much one unit bought or sold moves the price. far = known in Europe only when the Atlantic is open; asia = only with Asia (data/asia.js). @type {Record<GoodId, {maker: PortId, push: number, far?: boolean, asia?: boolean}>} */
export const GOODS = {
	wine: { maker: 'lisbon', push: 0.0095 },
	salt: { maker: 'lisbon', push: 0.007 },
	oil: { maker: 'seville', push: 0.01 },
	saffron: { maker: 'seville', push: 0.034 },
	cloth: { maker: 'london', push: 0.018 },
	clocks: { maker: 'london', push: 0.048 },
	glass: { maker: 'venice', push: 0.027 },
	tobacco: { maker: 'havana', push: 0.006, far: true },
	emeralds: { maker: 'cartagena', push: 0.03, far: true },
	cocoa: { maker: 'veracruz', push: 0.007, far: true },
	sugar: { maker: 'salvador', push: 0.005, far: true },
	...ASIAN_GOODS,
};
export const GOOD_IDS = /** @type {GoodId[]} */ (Object.keys(GOODS));
/** Ports by region. chapter = when they open: 1 at the start, 2 after the first chapter, 3 with the Atlantic, 4 with Asia (sys/ports.js). */
export const PORTS_BY = { 1: ['lisbon', 'seville', 'london'], 2: ['amsterdam', 'venice'], 3: ['havana', 'cartagena', 'veracruz', 'salvador'], 4: [BAY, ...ASIA] };
export const PORT_IDS = /** @type {PortId[]} */ (Object.values(PORTS_BY).flat());
export const AMERICAS = PORTS_BY[3];
const REGIONS = Object.fromEntries([...PORTS_BY[1], ...PORTS_BY[2]].map(p => [p, 'europe']).concat(AMERICAS.map(p => [p, 'americas']), ASIA.map(p => [p, 'asia']), [[BAY, 'bay']]));
/** @returns {'europe' | 'americas' | 'asia' | 'bay'} */
export const regionOf = port => REGIONS[port];
/** Where a good is at home. */
export const homeOf = good => (GOODS[good].asia ? 'asia' : GOODS[good].far ? 'americas' : 'europe');

/** Middle prices. A port sells its own goods cheap. */
export const PRICE = {
	lisbon: { wine: 14, salt: 9, oil: 20, saffron: 96, cloth: 55, clocks: 146, glass: 66, tobacco: 40, emeralds: 320, cocoa: 52, sugar: 30 },
	seville: { wine: 21, salt: 14, oil: 13, saffron: 70, cloth: 57, clocks: 142, glass: 46, tobacco: 38, emeralds: 330, cocoa: 50, sugar: 33 },
	london: { wine: 28, salt: 17, oil: 27, saffron: 116, cloth: 37, clocks: 98, glass: 70, tobacco: 45, emeralds: 345, cocoa: 58, sugar: 36 },
	amsterdam: { wine: 27, salt: 18, oil: 28, saffron: 120, cloth: 46, clocks: 95, glass: 72, tobacco: 47, emeralds: 360, cocoa: 60, sugar: 35 },
	venice: { wine: 22, salt: 13, oil: 17, saffron: 104, cloth: 62, clocks: 152, glass: 37, tobacco: 48, emeralds: 370, cocoa: 62, sugar: 38 },
	havana: { wine: 38, salt: 21, oil: 36, saffron: 172, cloth: 90, clocks: 214, glass: 106, tobacco: 18, emeralds: 205, cocoa: 34, sugar: 24 },
	cartagena: { wine: 40, salt: 19, oil: 38, saffron: 178, cloth: 94, clocks: 220, glass: 110, tobacco: 28, emeralds: 150, cocoa: 32, sugar: 27 },
	veracruz: { wine: 41, salt: 18, oil: 39, saffron: 170, cloth: 97, clocks: 226, glass: 113, tobacco: 28, emeralds: 210, cocoa: 21, sugar: 26 },
	salvador: { wine: 36, salt: 20, oil: 34, saffron: 165, cloth: 87, clocks: 210, glass: 102, tobacco: 29, emeralds: 225, cocoa: 36, sugar: 15 },
	...ASIA_PRICE,
};
for (const [port, row] of Object.entries(ASIAN_PRICE)) Object.assign(PRICE[port], row);

export const MARKET = {
	spread: 0.035, // buying costs this much more than the middle price, selling brings this much less
	across: { sold: 0.35, bought: 3 }, // goods from the other side of the ocean: how much of `push` one unit moves the price
	recover: 13, // days after which a price moved by the player has come back by about two thirds
	drift: 0.13, // slow daily wandering, at most this share up or down
	knot: 5, // days between two turns of the wandering
};

/** One event per port in each stretch of days, at most. */
export const EVENT = { slot: 26, first: 14, chance: 0.75, startWithin: 8, length: [18, 25], up: 1.5, down: 0.68, newsDelay: 3, farChance: 0.5 }; // farChance: events of American goods, a second row of events in every port

/**
 * The great fairs: every `every` days one port of Europe pays as in a shortage for one good of America, and one of Asia. Everybody hears of them `ahead` days before,
 * so that a captain on the far side of the ocean can still load for one, or keep goods in a warehouse until it opens.
 */
export const FAIR = { every: 80, first: 60, within: 30, length: 28, ahead: 90 };

/** Points of the open sea on the chart (1280 x 760 px), and which of them are joined. The way of a voyage is the shortest line through them (sys/ports.js). */
export const SEA = {
	at: { tagus: [547, 370], vincent: [545, 396], gibraltar: [588, 402], finisterre: [538, 324], ushant: [578, 262], dover: [668, 228], texel: [693, 213], alboran: [628, 396], sicily: [742, 372], otranto: [800, 356], adriatic: [790, 306], azores: [452, 356], canaries: [500, 452], guinea: [456, 548], caribbean: [300, 432], windward: [240, 408], gulf: [178, 404], main: [252, 452], guiana: [352, 480], recife: [440, 556], ...ASIA_SEA.at },
	links: ['tagus vincent', 'tagus finisterre', 'vincent gibraltar', 'finisterre ushant', 'ushant dover', 'dover texel', 'gibraltar alboran', 'alboran sicily', 'sicily otranto', 'otranto adriatic', 'tagus azores', 'vincent azores', 'finisterre azores', 'ushant azores', 'vincent canaries', 'azores caribbean', 'canaries caribbean', 'canaries guinea', 'guinea recife', 'caribbean windward', 'windward gulf', 'windward main', 'caribbean main', 'main guiana', 'guiana recife', 'azores guinea', ...ASIA_SEA.links],
	port: { lisbon: 'tagus', seville: 'gibraltar', london: 'dover', amsterdam: 'texel', venice: 'adriatic', havana: 'windward', veracruz: 'gulf', cartagena: 'main', salvador: 'recife', ...ASIA_SEA.port },
};
/** days = days at sea at the pace of a caravel, risk = chance of pirates. via only where the way was drawn by hand. */
export const ROUTES = {
	'lisbon-seville': { days: 3, risk: 0.08, via: [[547, 372], [547, 380], [553, 396], [572, 400], [586, 391]] },
	'lisbon-london': { days: 9, risk: 0.18, via: [[546, 366], [538, 340], [540, 308], [568, 270], [592, 252], [622, 246], [650, 240], [671, 231], [668, 222]] },
	'seville-london': { days: 11, risk: 0.24, via: [[586, 391], [572, 401], [550, 396], [538, 372], [535, 340], [540, 308], [568, 270], [592, 252], [622, 246], [650, 240], [671, 231], [668, 222]] },
	'lisbon-amsterdam': { days: 11, risk: 0.2 }, 'seville-amsterdam': { days: 13, risk: 0.24 }, 'london-amsterdam': { days: 3, risk: 0.08 },
	'lisbon-venice': { days: 14, risk: 0.26 }, 'seville-venice': { days: 12, risk: 0.24 }, 'london-venice': { days: 21, risk: 0.3 }, 'amsterdam-venice': { days: 23, risk: 0.3 },
	'havana-veracruz': { days: 6, risk: 0.22 }, 'havana-cartagena': { days: 7, risk: 0.24 }, 'cartagena-veracruz': { days: 9, risk: 0.26 },
	'cartagena-salvador': { days: 16, risk: 0.28 }, 'havana-salvador': { days: 18, risk: 0.28 }, 'veracruz-salvador': { days: 22, risk: 0.3 },
	'lisbon-havana': { days: 34, risk: 0.3 }, 'lisbon-cartagena': { days: 34, risk: 0.3 }, 'lisbon-veracruz': { days: 38, risk: 0.32 }, 'lisbon-salvador': { days: 28, risk: 0.26 },
	'seville-havana': { days: 33, risk: 0.3 }, 'seville-cartagena': { days: 33, risk: 0.3 }, 'seville-veracruz': { days: 37, risk: 0.32 }, 'seville-salvador': { days: 29, risk: 0.26 },
	'london-havana': { days: 36, risk: 0.3 }, 'london-cartagena': { days: 37, risk: 0.3 }, 'london-veracruz': { days: 40, risk: 0.32 }, 'london-salvador': { days: 34, risk: 0.28 },
	'amsterdam-havana': { days: 37, risk: 0.3 }, 'amsterdam-cartagena': { days: 38, risk: 0.3 }, 'amsterdam-veracruz': { days: 40, risk: 0.32 }, 'amsterdam-salvador': { days: 35, risk: 0.28 },
	'venice-havana': { days: 40, risk: 0.34 }, 'venice-cartagena': { days: 40, risk: 0.34 }, 'venice-veracruz': { days: 40, risk: 0.36 }, 'venice-salvador': { days: 37, risk: 0.32 },
	...ASIA_ROUTES,
};
/** The hunt for the Magpie: out to Cape St Vincent, and in to Seville afterwards. */
export const HUNT = { days: 4, end: 'seville', via: { lisbon: [[547, 372], [545, 382], [538, 394]], seville: [[586, 391], [572, 401], [552, 402], [538, 394]] }, home: [[538, 394], [552, 402], [572, 401], [586, 391]] };

/** Places on the chart. side = where the name stands. */
export const CHART = {
	lisbon: [558, 369, 'l'], seville: [588, 387, 'r'], london: [660, 219, 'l'],
	amsterdam: [704, 208, 'r', 'later'], venice: [781, 296, 'r', 'later'],
	havana: [196, 411, 'r', 'far'], cartagena: [231, 467, 'r', 'far'], veracruz: [161, 418, 'l', 'far'], salvador: [421, 583, 'r', 'far'],
	capetown: [742, 651, 'r', 'far'], goa: [1050, 445, 'l', 'far'], malacca: [1118, 471, 'r', 'far'],
	cape: [538, 394, 'l', 'hunt'],
};

export const START = { year: 1650, month: 4, date: 14, port: 'lisbon', coins: 400 };
/** Way out for a captain without money: a few days of work ashore bring the purse up to `purse`. */
export const WORK = { below: 60, purse: 140, days: 4, crews: 12 }; // crews: with an empty hold there is work as soon as the coins do not pay so many days at sea
/** What opens the Atlantic, together with the end of chapter 1 and one ocean-going ship: a licence, sold by one governor. */
/** Where a cargo for the ocean is bought best, and from which ports it is worth going there first. */
/** What a captain needs to stand on her own feet after chapter 1. poor = with less capital than so many days of wages one ship has to go; days and coins = capital for the way to the East; crew = share of the wages that counts when ports are compared. */
export const RESERVE = { poor: 60, days: 30, coins: 300, crew: 0.7 };
export const LOADING = { port: 'seville', from: ['london', 'amsterdam'] };
export const LICENCE = { port: 'seville', cost: 600 };
