// The names that chapter 2 had before the shared engine (story2.old.mjs), spoken by the engine and its data. For tests only.
import estrela from '../../../public/playable/crowns-cargo/data/tale.estrela.js';
import { tell } from '../../../public/playable/crowns-cargo/sys/story.js';

const s = tell({ ...estrela, moments: undefined });
/** Beats and the battle with Kalfas, in the words of old. */
export const BEATS = estrela.beats, FIRST = estrela.first, EUROPEAN = estrela.beats.chairs.task.goods;
const foe = estrela.beats.wake.task.foe;
export const KALFAS = { ship: foe.ships[0], escort: foe.ships[1], at: foe.at, hard: foe.hard, easier: foe.easier, least: foe.least };
export const newStory2 = s.newStory, read = s.read, sold = s.sold, arrived = s.arrived, business2 = s.business, accept2 = s.accept, stopped = s.stopped, pickVars = s.pickVars, rewardOf = s.rewardOf, choose = s.choose, report = s.report, meeting2 = s.meeting, fought = s.fought, turned = s.turned, show = s.show, keepsakes = s.keepsakes, step2 = s.step, readStory2 = s.readStory;
