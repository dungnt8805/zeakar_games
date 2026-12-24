// Monsoon calendar. Stream 2. Numbers: ECONOMY_TABLES section 4.

/** In calendar order. @type {Readonly<Record<string, {days: number}>>} */
export const PHASES = Object.freeze({
  phase_south_wind: Object.freeze({ days: 10 }),
  phase_north_wind: Object.freeze({ days: 10 }),
  phase_storm: Object.freeze({ days: 8 }),
});

const fair = (phaseId, catId) => Object.freeze({ phaseId, catId });
/** Great fair of each port. @type {Readonly<Record<string, {phaseId: string, catId: string}>>} */
export const FAIRS = Object.freeze({
  lantern_wharf: fair('phase_storm', 'cat_provisions'),
  lotus_float: fair('phase_north_wind', 'cat_spices'),
  salt_dune: fair('phase_south_wind', 'cat_fine'),
  blue_kiln: fair('phase_south_wind', 'cat_provisions'),
  agar_bay: fair('phase_storm', 'cat_fine'),
});
