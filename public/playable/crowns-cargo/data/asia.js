// The third world: Table Bay, Goa, Malacca, Macau, Nagasaki. Only numbers; reasons and measurements are in docs/games/crowns-cargo/ECONOMY.md.
// Nothing here can be seen before state.asia is true (sys/ports.js).

export const BAY = 'capetown';
/** Table Bay is a beach: the elders, a market, and sand to mend a ship on. No moneylender, warehouse or tavern. */
export const BAY_PLACES = ['governor', 'market', 'shipyard'];
export const ASIA = ['goa', 'malacca', 'macau', 'nagasaki'];
/** region = where a good is at home; the same push rules as for the other goods (data/world.js). */
export const ASIAN_GOODS = {
	pepper: { maker: 'goa', push: 0.004, asia: true },
	nutmeg: { maker: 'malacca', push: 0.009, asia: true },
	tea: { maker: 'macau', push: 0.0075, asia: true },
	silk: { maker: 'macau', push: 0.017, asia: true },
	porcelain: { maker: 'nagasaki', push: 0.01, asia: true },
	copperware: { maker: 'nagasaki', push: 0.007, asia: true },
};
/** Middle prices of the new ports. Europe has little that Asia wants: clocks and glass, a few of each. America has more: emeralds and tobacco. */
export const ASIA_PRICE = {
	capetown: { wine: 30, salt: 17, oil: 27, saffron: 118, cloth: 68, clocks: 130, glass: 72, tobacco: 48, emeralds: 260, cocoa: 38, sugar: 28, pepper: 30, nutmeg: 88, tea: 70, silk: 190, porcelain: 100, copperware: 66 },
	goa: { wine: 36, salt: 13, oil: 27, saffron: 122, cloth: 58, clocks: 238, glass: 112, tobacco: 58, emeralds: 520, cocoa: 38, sugar: 26, pepper: 16, nutmeg: 66, tea: 62, silk: 168, porcelain: 98, copperware: 72 },
	malacca: { wine: 37, salt: 15, oil: 30, saffron: 126, cloth: 62, clocks: 230, glass: 116, tobacco: 62, emeralds: 470, cocoa: 40, sugar: 20, pepper: 22, nutmeg: 46, tea: 54, silk: 152, porcelain: 86, copperware: 60 },
	macau: { wine: 38, salt: 16, oil: 31, saffron: 130, cloth: 60, clocks: 262, glass: 124, tobacco: 66, emeralds: 455, cocoa: 42, sugar: 24, pepper: 31, nutmeg: 76, tea: 38, silk: 118, porcelain: 70, copperware: 50 },
	nagasaki: { wine: 40, salt: 18, oil: 33, saffron: 140, cloth: 78, clocks: 280, glass: 136, tobacco: 74, emeralds: 440, cocoa: 43, sugar: 38, pepper: 37, nutmeg: 90, tea: 56, silk: 205, porcelain: 50, copperware: 32 },
};
/** What the old ports pay for Asian goods. */
export const ASIAN_PRICE = {
	lisbon: { pepper: 70, nutmeg: 190, tea: 134, silk: 386, porcelain: 194, copperware: 72 },
	seville: { pepper: 72, nutmeg: 194, tea: 137, silk: 401, porcelain: 199, copperware: 73 },
	london: { pepper: 82, nutmeg: 214, tea: 168, silk: 415, porcelain: 211, copperware: 77 },
	amsterdam: { pepper: 77, nutmeg: 204, tea: 163, silk: 408, porcelain: 216, copperware: 70 },
	venice: { pepper: 79, nutmeg: 216, tea: 142, silk: 382, porcelain: 206, copperware: 74 },
	havana: { pepper: 78, nutmeg: 201, tea: 138, silk: 423, porcelain: 205, copperware: 76 },
	cartagena: { pepper: 79, nutmeg: 205, tea: 136, silk: 430, porcelain: 210, copperware: 78 },
	veracruz: { pepper: 81, nutmeg: 203, tea: 140, silk: 443, porcelain: 216, copperware: 80 },
	salvador: { pepper: 71, nutmeg: 192, tea: 134, silk: 402, porcelain: 197, copperware: 73 },
};
/** Table Bay has few people to trade with: every unit moves its prices this many times as much. */
export const BAY_PUSH = 4;

/** There is no way past Table Bay without calling there: a voyage to Asia is two voyages, with a beach in the middle. */
export const ASIA_ROUTES = {
	'lisbon-capetown': { days: 40, risk: 0.28 }, 'seville-capetown': { days: 41, risk: 0.28 }, 'london-capetown': { days: 44, risk: 0.3 }, 'amsterdam-capetown': { days: 45, risk: 0.3 }, 'venice-capetown': { days: 48, risk: 0.32 },
	'salvador-capetown': { days: 24, risk: 0.22 }, 'cartagena-capetown': { days: 37, risk: 0.28 }, 'havana-capetown': { days: 38, risk: 0.28 }, 'veracruz-capetown': { days: 42, risk: 0.3 },
	'capetown-goa': { days: 30, risk: 0.3 }, 'capetown-malacca': { days: 35, risk: 0.32 }, 'capetown-macau': { days: 43, risk: 0.34 }, 'capetown-nagasaki': { days: 49, risk: 0.36 },
	'goa-malacca': { days: 14, risk: 0.34 }, 'goa-macau': { days: 22, risk: 0.36 }, 'goa-nagasaki': { days: 28, risk: 0.38 },
	'malacca-macau': { days: 10, risk: 0.36 }, 'malacca-nagasaki': { days: 16, risk: 0.38 }, 'macau-nagasaki': { days: 8, risk: 0.34 },
};
export const ASIA_SEA = {
	at: { helena: [604, 634], hope: [752, 676], agulhas: [816, 668], reunion: [944, 636], indian: [1010, 540], malabar: [1036, 452], ceylon: [1066, 494], strait: [1106, 482], singapore: [1132, 488], cochin: [1150, 440], pearl: [1156, 402], formosa: [1186, 384], kyushu: [1200, 352] },
	links: ['guinea helena', 'recife helena', 'helena hope', 'recife hope', 'hope agulhas', 'agulhas reunion', 'reunion indian', 'indian malabar', 'indian ceylon', 'malabar ceylon', 'ceylon strait', 'strait singapore', 'singapore cochin', 'cochin pearl', 'pearl formosa', 'formosa kyushu'],
	port: { capetown: 'hope', goa: 'malabar', malacca: 'strait', macau: 'pearl', nagasaki: 'kyushu' },
};
/** For the chart, once Asia is open. The first three stand in CHART of data/world.js today, as names of the far world. */
export const ASIA_CHART = { capetown: [742, 651, 'l'], goa: [1050, 445, 'l'], malacca: [1118, 471, 'r'], macau: [1150, 388, 'r'], nagasaki: [1207, 344, 'l'] };

/** Yards that open with Asia, by type. Table Bay has none: there our own crew mends, for the usual price. */
export const ASIA_YARDS = { goa: ['caravel', 'galleon'], malacca: ['fluyt', 'pinnace'], macau: ['brigantine', 'pinnace'], nagasaki: [] };

/**
 * Fresh water and meat at Table Bay: the next voyage of at least `long` days costs `share` of the usual wages. Paid in goods, never in coins.
 * worth = what the deal costs, in days of our crews' wages; it is counted in units of the good at `price`. rest = one day in so many she does not feel like selling.
 */
export const WATER = { long: 20, share: 0.55, worth: 6, price: { copperware: 40, tobacco: 30, cloth: 45 }, rest: 6 };
/** Lin Shouyi carries our cargo into Nagasaki and keeps 1 coin in 20 of what it brings. */
export const LIN = { port: 'nagasaki', share: 0.05 };

export const ASIA_PIRATES = { fleet: ['caravel', 'frigate'] }; // see PIRATES of data/ship.js: hard, bolder, ocean
/** A voyage on the screen takes at most this long, however many days it has; the older voyages keep their own time. */
export const PACE = { most: 14 };
