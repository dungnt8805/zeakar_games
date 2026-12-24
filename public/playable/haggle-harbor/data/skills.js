// Stances and skills. Stream 8. Numbers: COMBAT_TABLES sections 3, 4.
/** @type {Readonly<Record<string, {out: number, in: number}>>} */
export const STANCES = Object.freeze({ stance_close: { out: 1.4, in: 1.5 }, stance_range: { out: 1, in: 1 }, stance_withdraw: { out: 0.4, in: 0.65 } });
/** Ticks. mult = factor of the shot, heal = share of the full hull. @type {Readonly<Record<string, {cd: number, startDelay: number, duration: number, mult?: number, heal?: number}>>} */
export const SKILLS = Object.freeze({
  skill_volley: { cd: 120, startDelay: 30, duration: 0, mult: 1.8 },
  skill_quick_patch: { cd: 160, startDelay: 60, duration: 0, heal: 0.12 },
  skill_smoke_veil: { cd: 150, startDelay: 50, duration: 40 },
  skill_golden_shot: { cd: 180, startDelay: 60, duration: 0, mult: 1 },
  skill_borrow_wind: { cd: 150, startDelay: 50, duration: 60 },
});
