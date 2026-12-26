// What is heard where. Watches which screen is on stage, so the screens need not know about the music.
import { music } from './music.js';
import { regionOf } from '../data/world.js';
import { stillNow } from '../sys/saga.js';

/** Table Bay belongs to the long way east. */
const PIECE = { europe: 'europe', americas: 'americas', bay: 'asia', asia: 'asia' };
/** Softer here: there is something to read. The same for the sheets of a port in which somebody speaks. */
const READING = new Set(['story', 'tale', 'lin', 'end', 'meeting', 'result']), SPEAKING = new Set(['governor', 'tavern', 'money']);

/** The piece for a screen, or undefined: whatever plays goes on. */
export function pieceFor(screen, state, playing = null) {
  if (screen === 'title') return 'title';
  if (screen === 'battle') return 'battle';
  if (!state || (READING.has(screen) && playing && playing !== 'battle')) return undefined;
  return PIECE[regionOf(state.sea?.to)] ?? PIECE[regionOf(state.at)]; // 'cape' is no port
}
/** @param {HTMLElement} root the game: data-screen on it, data-sheet on the screen of a port @param {() => object | null} state */
export function listen(root, state) {
  let last = '';
  const look = () => {
    const screen = root.dataset.screen, piece = pieceFor(screen, state(), music.wanted), sheet = root.querySelector('[data-sheet]')?.dataset.sheet;
    const s = state(), still = !!s && stillNow(s) && (screen === 'tale' || sheet === 'governor'); // the heaviest scenes: the music fades out, page sounds stay
    if (still) music.play(null); else if (piece) music.play(piece);
    if (screen !== 'battle') music.hush(READING.has(screen) || SPEAKING.has(sheet)); // the battle does it itself
    if (screen === 'end' && last !== 'end') music.phrase('chapter');
    last = screen;
  };
  new MutationObserver(look).observe(root, { attributes: true, subtree: true, attributeFilter: ['data-screen', 'data-sheet'] });
  look();
}
