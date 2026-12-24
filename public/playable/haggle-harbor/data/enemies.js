// Enemies, stage constants, encounter odds. Stream 8. Numbers: COMBAT_TABLES sections 1, 2, 5, 6, 7.
/** Columns in the order of the tables of sections 5 and 7. */
const enemy = (factionId, hull, speed, firepower, reload, heavyEvery, telegraph, heavyMul, exposed, armor, reedEase, tollRate, tollMin, loot, lootGoods, trait) =>
  Object.freeze({ factionId, hull, speed, firepower, reload, heavyEvery, telegraph, heavyMul, exposed, armor, reedEase, tollRate, tollMin, loot, lootGoods, ...trait });

/** Trait fields (fleeBelow, rageBelow, rageReload, phase2Below, heavyEvery2) are absent when the enemy lacks the trait. reedEase: hull and firepower against a reed_skiff.
 * @type {Readonly<Record<string, {factionId: string, hull: number, speed: number, firepower: number, reload: number, heavyEvery: number, telegraph: number, heavyMul: number, exposed: number, armor: number, reedEase: number, tollRate: number, tollMin: number, loot: number, lootGoods: string[], fleeBelow?: number, rageBelow?: number, rageReload?: number, phase2Below?: number, heavyEvery2?: number}>>} */
export const ENEMIES = Object.freeze({
  reef_raider: enemy('black_wave_band', 65, 11, 6, 26, 90, 20, 3.2, 25, 0, 1, 0.1, 0.1, 0.25, ['sea_salt', 'sticky_rice'], { fleeBelow: 0.25 }),
  black_wave_cutter: enemy('black_wave_band', 150, 12, 10, 26, 80, 18, 3.6, 25, 0, 0.68, 0.18, 0.3, 0.5, ['cinnamon_bark', 'white_pepper'], { rageBelow: 0.5, rageReload: 0.8 }),
  copper_star_enforcer: enemy('copper_star_house', 135, 9, 10, 32, 80, 22, 4, 35, 0.25, 0.78, 0.14, 0.25, 0.45, ['sedge_mats', 'blue_ceramics']),
  black_wave_flagship: enemy('black_wave_band', 255, 10, 12, 28, 80, 20, 4, 30, 0, 1, 0, 0, 0, [], { phase2Below: 0.5, heavyEvery2: 55 }),
});
/** t = T, the reference profit of one trip. Quest rewards use it too. @type {Readonly<Record<string, {t: number, threat: number}>>} */
export const STAGES = Object.freeze({ ch1: { t: 80, threat: 1 }, ch2: { t: 250, threat: 1 }, free_trade: { t: 600, threat: 1.25 } });

/** @type {(risk: number, group: 'south' | 'northwest' | 'northeast') => {risk: number, group: 'south' | 'northwest' | 'northeast'}} */
const route = (risk, group) => ({ risk, group });
/** @type {Readonly<Record<string, ReturnType<typeof route>>>} */
export const ROUTE_RISK = Object.freeze({
  lantern_wharf__lotus_float: route(0.10, 'south'), lantern_wharf__salt_dune: route(0.12, 'south'), lantern_wharf__blue_kiln: route(0.22, 'northwest'),
  lantern_wharf__agar_bay: route(0.30, 'northeast'), lotus_float__salt_dune: route(0.08, 'south'), lotus_float__blue_kiln: route(0.20, 'northwest'),
  salt_dune__agar_bay: route(0.32, 'northeast'),
});
export const PHASE_RISK = Object.freeze({ phase_south_wind: 1, phase_north_wind: 1.1, phase_storm: 1.4 });
/** Weights of reef_raider, black_wave_cutter, copper_star_enforcer. In ch1 no northeast route is open.
 * @type {Readonly<Record<string, Record<string, number[]>>>} */
export const ENCOUNTER_TABLE = Object.freeze({
  ch1: { south: [100, 0, 0], northwest: [75, 0, 25] },
  ch2: { south: [80, 20, 0], northwest: [35, 20, 45], northeast: [20, 55, 25] },
  free_trade: { south: [50, 40, 10], northwest: [15, 35, 50], northeast: [10, 60, 30] },
});
