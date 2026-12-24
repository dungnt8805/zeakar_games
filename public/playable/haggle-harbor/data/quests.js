// Quests and scenes. Stream 10. Source: story-quests sections 3-5, DIALOGUE_SCRIPT.
import { PORT_IDS } from '../core/ids.js';

const TU = 'npc_keeper_tu', SEN = 'npc_broker_sen', DONG = 'npc_heir_dong', WAVE = 'npc_wave_lord', BOOK = 'ledger';
/** lines('q_ch1_01', { l1: TU }) gives the lines of one scene in order. */
const lines = (questId, said) => Object.entries(said).map(([line, speaker]) => ({ key: `story.${questId}.${line}`, speaker }));
const deepFreeze = value => { if (typeof value === 'object' && value !== null) { Object.values(value).forEach(deepFreeze); Object.freeze(value); } return value; };

/**
 * steps: s1, s2 with type from STEP_TYPES. rewardT and rewardG are factors of T and G. scenes: scene -> lines in order.
 * rewardPorts get rewardG; opens = ports that open when the quest is done.
 * after: the ledger shows the step once that one is done. covers: finishing this step finishes that one too.
 * @type {Readonly<Record<string, {chapterId: string, turnInPortId: string, rewardT: number, rewardG: number, rewardPorts: string[], opens: string[],
 *   steps: Record<string, {type: string, target: number, goodId?: string, portId?: string, enemyId?: string, tierId?: string, after?: string, covers?: string}>,
 *   scenes: Record<string, {key: string, speaker: string}[]>}>>}
 */
export const QUESTS = deepFreeze({
  q_ch1_01: {
    chapterId: 'ch1', turnInPortId: 'lotus_float', rewardT: 0.75, rewardG: 0.5, rewardPorts: ['lotus_float'], opens: [],
    steps: { s1: { type: 'buy', target: 1, goodId: 'fish_sauce', portId: 'lantern_wharf' }, s2: { type: 'sell', target: 1, portId: 'lotus_float', covers: 's1' } },
    scenes: { start: lines('q_ch1_01', { l1: TU, l2: TU }), turnin: lines('q_ch1_01', { l3: SEN, l4: SEN, l5: BOOK, l6: SEN }) },
  },
  q_ch1_02: {
    chapterId: 'ch1', turnInPortId: 'salt_dune', rewardT: 2, rewardG: 0.5, rewardPorts: ['salt_dune'], opens: ['blue_kiln'],
    steps: { s1: { type: 'contract', target: 2 }, s2: { type: 'deliver', target: 6, goodId: 'sticky_rice', portId: 'salt_dune' } },
    scenes: { start: lines('q_ch1_02', { l1: SEN, l2: SEN }), turnin: lines('q_ch1_02', { l3: BOOK, l4: BOOK, l5: TU, l6: TU }) },
  },
  q_ch1_03: {
    chapterId: 'ch1', turnInPortId: 'blue_kiln', rewardT: 3, rewardG: 0.5, rewardPorts: ['blue_kiln'], opens: ['agar_bay'],
    steps: { s1: { type: 'arrive', target: 1, portId: 'blue_kiln' }, s2: { type: 'deliver', target: 6, goodId: 'sedge_mats', portId: 'blue_kiln', after: 's1' } },
    scenes: { arrive: lines('q_ch1_03', { l1: DONG, l2: DONG }), turnin: lines('q_ch1_03', { l3: DONG, l4: BOOK, l5: BOOK, l6: DONG }) },
  },
  q_ch2_01: {
    chapterId: 'ch2', turnInPortId: 'agar_bay', rewardT: 2, rewardG: 0.5, rewardPorts: ['agar_bay'], opens: [],
    // Only a cutter met on the way to portId counts.
    steps: { s1: { type: 'encounter', target: 1, enemyId: 'black_wave_cutter', portId: 'agar_bay' }, s2: { type: 'deliver', target: 4, goodId: 'blue_ceramics', portId: 'agar_bay' } },
    scenes: { start: lines('q_ch2_01', { l1: TU, l2: TU }), turnin: lines('q_ch2_01', { l3: BOOK, l4: DONG, l5: DONG, l6: TU }) },
  },
  q_ch2_02: {
    chapterId: 'ch2', turnInPortId: 'lotus_float', rewardT: 3, rewardG: 0.5, rewardPorts: ['lotus_float'], opens: [],
    steps: { s1: { type: 'trust', target: 3, tierId: 'trust_regular' } },
    scenes: { start: lines('q_ch2_02', { l1: SEN, l2: DONG }), turnin: lines('q_ch2_02', { l3: SEN, l4: BOOK, l5: BOOK, l6: SEN }) },
  },
  q_ch2_03: {
    chapterId: 'ch2', turnInPortId: 'lantern_wharf', rewardT: 5, rewardG: 0.25, rewardPorts: [...PORT_IDS], opens: [],
    steps: { s1: { type: 'defeat', target: 1, enemyId: 'black_wave_flagship' } },
    scenes: {
      boss_intro: lines('q_ch2_03', { l1: WAVE, l2: WAVE }), boss_win: lines('q_ch2_03', { l3: WAVE }),
      pact: lines('q_ch2_03', { p1: WAVE, p2: DONG, p3: WAVE }), ending: lines('q_ch2_03', { l4: BOOK, l5: WAVE }), turnin: lines('q_ch2_03', { l6: TU }),
    },
  },
});
