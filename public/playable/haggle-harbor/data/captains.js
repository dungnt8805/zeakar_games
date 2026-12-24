// Captains. Stream 10. Numbers: captains section 3.
const captain = (skillId, percent, factors) => Object.freeze({
  skillId, contractRewardMul: 1, tollMul: 1, firepowerMul: 1, upkeepMul: 1, encounterMul: 1, ...factors, percent,
});

/** Factors default to 1. percent fills {n} of story.captain.<id>.
 * @type {Readonly<Record<string, {skillId: string, contractRewardMul: number, tollMul: number, firepowerMul: number, upkeepMul: number, encounterMul: number, percent: number}>>} */
export const CAPTAINS = Object.freeze({
  captain_mai: captain('skill_smoke_veil', 10, { contractRewardMul: 1.1, tollMul: 0.9 }),
  captain_khoi: captain('skill_golden_shot', 6, { firepowerMul: 1.06 }),
  captain_ba_sau: captain('skill_borrow_wind', 10, { upkeepMul: 0.9, encounterMul: 0.9 }),
});
