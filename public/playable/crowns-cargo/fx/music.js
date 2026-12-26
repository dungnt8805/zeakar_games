// The music, written for this game and played with Web Audio. Which piece plays where: fx/listen.js. Loudness of each piece: LOUD.
import { audio } from './audio.js';
// 1. SCORES: melody, chords and bass as notes. 2. arrange(): turns a score into single notes, pure and without a browser.
// 3. Instruments. 4. music: what the game calls.

// ---- 1. The scores --------------------------------------------------------------------------------------------------
// Melodies: note:length in eighths, r = rest. Chords: one entry for each bar; two chords share a bar as 'Gm:4 A:2'. 'C/E' = E in the bass.
const TITLE = { // 3/4, D dorian: a call that rises and comes home
  beat: 0.36, bar: 6, strong: [0, 4], scale: 'D E F G A B C',
  parts: {
    I: { chords: 'Dm|Bb|C|Am', tune: 'r:6|r:6|r:6|r:6' },
    A: { chords: 'Dm|Bb|C|Am|Dm|F|Gm:4 A:2|Dm', tune: 'a4:3 d5:1 e5:2|f5:4 e5:1 d5:1|e5:3 d5:1 c5:2|c5:3 b4:1 a4:2|a4:3 d5:1 f5:2|a5:4 g5:1 f5:1|g5:3 f5:1 e5:2|d5:6' },
    B: { chords: 'F|C/E|Dm|A|Bb|F/A|Gm:4 A:2|Dm', tune: 'c5:2 f5:2 a5:2|g5:3 e5:1 c5:2|d5:2 f5:2 a5:2|a5:3 g5:1 e5:2|f5:3 d5:1 bb4:2|c5:3 d5:1 f5:2|bb4:2 d5:2 c#5:2|d5:6' },
    C: { chords: 'Bb|F/A|Gm|F|Eb|Bb/D|C|A', tune: 'd5:4 f5:2|c5:4 a4:2|bb4:4 d5:2|a4:4 c5:2|g4:4 bb4:2|f4:3 bb4:1 d5:2|e5:3 d5:1 c5:2|c#5:6' },
    D: { chords: 'Dm|G|C|F|Bb|Gm|A|Dm', tune: 'f5:2 e5:2 d5:2|d5:3 b4:1 g4:2|e5:2 d5:2 c5:2|c5:3 a4:1 f4:2|d5:2 f5:3 d5:1|g5:3 bb5:1 g5:2|a5:2 g5:1 f5:1 e5:2|d5:6' },
  },
  form: [['I', { acc: 1 }], ['A', { lead: 'lute', acc: 0 }], ['A', { lead: 'recorder', alto: 'viol', acc: 1 }], ['B', { lead: 'recorder', alto: 'viol', acc: 2, bassViol: 1 }], ['C', { lead: 'viol', acc: 1 }], ['D', { lead: 'recorder', acc: 2, bassViol: 1 }], ['A', { lead: 'recorder', alto: 'viol', acc: 2, divide: 1, drum: 1 }], ['B', { lead: 'viol', alto: 'recorder', acc: 1, bassViol: 1, drum: 1 }], ['I', { acc: 2 }],
    ['C', { lead: 'recorder', alto: 'viol', acc: 2 }], ['D', { lead: 'viol', acc: 1, divide: 1 }], ['A', { lead: 'viol', alto: 'recorder', acc: 1, bassViol: 1 }]],
  acc: ['0 . 1 . 2 .', '0 1 2 3 2 1', '0 2 1 3 2 1'], drums: ['', 'D . . . t .'], echo: 0.5,
};
const EUROPE = { // 4/4, G major: harbour towns, brisk and polite
  beat: 0.3, bar: 8, strong: [0, 4], scale: 'G A B C D E F#',
  parts: {
    I: { chords: 'G|C|G/B|D', tune: 'r:8|r:8|r:8|r:8' },
    A: { chords: 'G|C:4 G/B:4|Am|D|G|Em:4 C:4|Am:4 D:4|G', tune: 'd5:3 b4:1 g4:2 a4:2|c5:2 e5:2 d5:4|c5:3 b4:1 a4:2 c5:2|a4:6 b4:1 c5:1|d5:3 e5:1 d5:2 b4:2|g5:3 f#5:1 e5:2 c5:2|c5:3 b4:1 a4:3 f#4:1|g4:8' },
    B: { chords: 'D|G|C|G/B|Am|Em|C:4 D:4|G', tune: 'a4:2 d5:2 f#5:3 e5:1|d5:4 b4:4|e5:3 d5:1 c5:2 e5:2|d5:6 b4:2|c5:2 e5:2 a5:3 g5:1|g5:2 e5:2 b4:4|c5:2 e5:2 d5:2 f#5:2|g5:8' },
    C: { chords: 'Em|Bm|C|G|F|C/E|Am:4 D:4|D', tune: 'g4:2 b4:2 e5:4|d5:3 b4:1 f#4:4|g4:2 c5:2 e5:3 d5:1|d5:6 b4:2|a4:2 c5:2 f5:3 e5:1|e5:4 c5:4|a4:2 e5:2 d5:3 c5:1|a4:6 r:2' },
    D: { chords: 'G|C|G/B|D|Em|Am|D|G', tune: 'b4:1 c5:1 d5:2 g5:2 d5:2|e5:1 d5:1 c5:2 e5:4|d5:1 c5:1 b4:2 d5:2 g4:2|a4:4 f#4:4|g4:1 a4:1 b4:2 e5:2 b4:2|c5:1 b4:1 a4:2 c5:4|d5:2 c5:1 b4:1 a4:2 f#4:2|g4:8' },
  },
  form: [['I', { acc: 1 }], ['A', { lead: 'cittern', acc: 0 }], ['A', { lead: 'recorder', alto: 'viol', acc: 1, drum: 1 }], ['B', { lead: 'recorder', acc: 2, drum: 1, bassViol: 1 }], ['C', { lead: 'viol', acc: 1 }], ['D', { lead: 'cittern', alto: 'recorder', acc: 2, drum: 2 }], ['A', { lead: 'recorder', alto: 'viol', acc: 2, divide: 1, drum: 1 }],
    ['C', { lead: 'recorder', alto: 'viol', acc: 2, bassViol: 1 }], ['B', { lead: 'cittern', alto: 'viol', acc: 1, divide: 1 }], ['D', { lead: 'recorder', acc: 1, drum: 2, bassViol: 1 }]],
  acc: ['0 . 1 . 2 . 1 .', '0 1 2 3 0 1 2 3', '0 . 2 1 3 . 2 1'], drums: ['', 'D . . . t . t .', 'D . . t D . t .'], echo: 0.38,
};
const AMERICAS = { // 6/8 that likes to turn into 3/4, C with a lowered seventh now and then: warm evenings
  beat: 0.29, bar: 6, strong: [0, 3], scale: 'C D E F G A B',
  parts: {
    I: { chords: 'C|F|C/G|G', tune: 'r:6|r:6|r:6|r:6' },
    A: { chords: 'C|F|G|C|Am|Dm|G|C', tune: 'g4:1 c5:2 e5:3|f5:2 e5:1 c5:3|d5:1 b4:2 g4:3|c5:2 d5:1 e5:3|e5:1 a5:2 e5:3|f5:2 e5:1 d5:3|d5:2 g5:2 b4:2|c5:6' },
    B: { chords: 'C|Bb|F/A|C/G|F|C/E|Dm:3 G:3|C', tune: 'e5:2 g5:1 e5:3|d5:2 f5:1 d5:3|c5:2 a4:1 f5:3|e5:4 d5:1 c5:1|a4:2 c5:1 f5:3|g5:2 e5:1 c5:3|f5:2 d5:1 b4:3|c5:6' },
    C: { chords: 'Am|E|Am|Dm|F|C|Dm|G', tune: 'c5:3 e5:3|b4:3 g#4:3|a4:2 b4:1 c5:3|d5:3 f5:3|c5:3 a4:3|g4:2 c5:1 e5:3|f5:2 d5:2 a4:2|b4:3 d5:3' },
    D: { chords: 'F|C|Bb|F|Dm|Am|G|C', tune: 'a5:1 g5:1 f5:1 c5:3|g5:1 f5:1 e5:1 c5:3|f5:1 e5:1 d5:1 bb4:3|a4:2 c5:1 f5:3|a5:1 g5:1 f5:1 d5:3|c5:2 e5:1 a5:3|g5:2 d5:2 b4:2|e5:3 c5:3' },
  },
  form: [['I', { acc: 1, drum: 1 }], ['A', { lead: 'cittern', acc: 0, drum: 1 }], ['A', { lead: 'recorder', alto: 'viol', acc: 1, drum: 1 }], ['B', { lead: 'cittern', alto: 'recorder', acc: 2, drum: 2 }], ['C', { lead: 'viol', acc: 0 }], ['C', { lead: 'recorder', alto: 'viol', acc: 1, bassViol: 1 }], ['D', { lead: 'recorder', acc: 2, drum: 2 }], ['I', { acc: 0 }], ['A', { lead: 'cittern', alto: 'viol', acc: 1, divide: 1, drum: 1 }], ['D', { lead: 'cittern', alto: 'recorder', acc: 1, drum: 2, bassViol: 1 }],
    ['B', { lead: 'viol', acc: 1 }], ['C', { lead: 'cittern', alto: 'viol', acc: 0, divide: 1 }]],
  acc: ['0 . . 2 . 1', '0 . s 2 . s', '0 s . 1 s s'], drums: ['', 'D . t D . .', 'D . t . t t'], echo: 0.42,
};
const ASIA = { // slow five in F with a raised fourth: distance, light on water, patience
  beat: 0.45, bar: 10, strong: [0, 6], scale: 'F G A B C D E',
  parts: {
    I: { chords: 'F|Am/E', tune: 'r:10|r:10' },
    A: { chords: 'F|G/B|Am|Em|F|C/E|Dm|F', tune: 'c5:4 d5:2 a4:4|b4:4 d5:2 g5:4|e5:4 d5:2 c5:4|b4:6 g4:4|a4:4 c5:2 f5:4|e5:4 d5:2 c5:4|d5:4 f5:2 a4:4|c5:6 a4:4' },
    B: { chords: 'Dm|Am|G|F|Em|Am|G|Am', tune: 'a4:2 d5:4 f5:4|e5:6 c5:4|d5:2 g5:4 d5:4|c5:6 a4:4|b4:2 e5:4 g5:4|a5:6 e5:4|g5:4 d5:2 b4:4|c5:6 a4:4' },
    C: { chords: 'F|C|Dm|Em|F|G|Am|G', tune: 'f4:6 a4:4|g4:4 e4:2 c5:4|d5:6 a4:4|b4:4 g4:2 e4:4|a4:4 c5:2 a4:4|b4:4 d5:2 b4:4|c5:4 e5:2 a5:4|g5:6 d5:4' },
  },
  form: [['I', { acc: 1 }], ['A', { lead: 'flute', acc: 1 }], ['B', { lead: 'psaltery', alto: 'viol', acc: 0, drum: 1 }], ['C', { lead: 'viol', acc: 2 }], ['A', { lead: 'flute', alto: 'viol', acc: 2, divide: 1, drum: 1 }], ['B', { lead: 'flute', acc: 1, bassViol: 1 }], ['C', { lead: 'psaltery', alto: 'flute', acc: 0, bassViol: 1 }]],
  acc: ['0 . . . 2 . 1 . . .', '0 . 1 2 . 3 0 . 2 .', '0 1 2 . 3 . 2 . 1 .'], drums: ['', 'D . . . . . . . t .'], harp: 'psaltery', echo: 0.75,
};
const BATTLE = { // 4/4, D minor. Layers: base always; warn while a warning runs; end when the fight is nearly decided
  beat: 0.235, bar: 8, strong: [0, 4], scale: 'D E F G A Bb C',
  parts: {
    I: { chords: 'Dm|Dm|C|C|Bb|Bb|A|A', tune: 'r:8|r:8|r:8|r:8|r:8|r:8|r:8|r:8' },
    A: { chords: 'Dm|Bb|Gm|A|Dm|C|Gm:4 A:4|Dm', tune: 'd4:3 e4:1 f4:4|f4:3 e4:1 d4:4|g4:3 a4:1 bb4:4|a4:6 e4:2|d5:3 c5:1 a4:4|g4:3 e4:1 c5:4|bb4:4 a4:2 c#5:2|d5:8' },
    B: { chords: 'F|C|Dm|Am|Bb|Gm|A|A', tune: 'c5:3 a4:1 f4:4|g4:4 e4:4|f4:3 g4:1 a4:4|c5:4 e5:4|d5:3 c5:1 bb4:4|g4:4 bb4:4|a4:3 g4:1 e4:4|c#5:8' },
    C: { chords: 'Gm|Dm/F|Eb|Bb/D|C|Am|Bb:4 A:4|Dm', tune: 'r:8|a4:4 f4:4|r:8|f4:4 d4:4|r:8|e4:4 a4:4|bb4:4 a4:4|d4:8' },
  },
  form: [['I', { acc: 0, drum: 1 }], ['A', { lead: 'viol', acc: 1, drum: 1 }], ['I', { acc: 1, drum: 2 }], ['B', { lead: 'viol', acc: 0, drum: 1 }], ['C', { lead: 'recorder', acc: 1, drum: 3 }], ['A', { lead: 'lute', alto: 'viol', acc: 0, drum: 2 }], ['C', { lead: 'viol', acc: 1, drum: 1 }], ['I', { acc: 0, drum: 3 }], ['B', { lead: 'recorder', alto: 'viol', acc: 1, drum: 2 }]],
  acc: ['0 . . 0 . . 1 .', '0 . 1 . 0 1 . 2'], drums: ['', 'D . . t . . D .', 'D . t . D . t t', 'D . . . . t D .'], layers: true, echo: 0.28,
};
const VICTORY = { beat: 0.21, bar: 8, strong: [0, 4], scale: 'D E F# G A B C#', parts: { A: { chords: 'D|G:4 A:4|D', tune: 'a4:2 d5:2 f#5:3 e5:1|g5:3 b4:1 e5:2 c#5:2|d5:8' } }, form: [['A', { lead: 'cittern', alto: 'viol', acc: 0, drum: 1, bassViol: 1 }]], acc: ['0 1 2 3 0 1 2 3'], drums: ['', 'D . t . D . t t'], echo: 0.5, once: true };
const LOSS = { beat: 0.31, bar: 8, strong: [0, 4], scale: 'D E F G A Bb C', parts: { A: { chords: 'Dm|Bb|Gm:4 A:4|Dm', tune: 'f5:3 e5:1 d5:4|d5:3 c5:1 bb4:4|bb4:2 g4:2 a4:4|d4:8' } }, form: [['A', { lead: 'viol', acc: 0, bassViol: 1 }]], acc: ['0 . 1 . 2 . 1 .'], drums: [''], echo: 0.6, once: true };
const CHAPTER = { beat: 0.34, bar: 6, strong: [0, 4], scale: 'D E F# G A B C#', parts: { A: { chords: 'D|G|Em:4 A:2|G|A|D', tune: 'a4:3 d5:1 f#5:2|g5:3 f#5:1 d5:2|e5:2 g5:2 c#5:2|d5:4 b4:2|a4:2 c#5:2 e5:2|d5:6' } }, form: [['A', { lead: 'recorder', alto: 'viol', acc: 0, bassViol: 1 }]], acc: ['0 1 2 3 2 1'], drums: [''], echo: 0.6, once: true };
export const SCORES = { title: TITLE, europe: EUROPE, americas: AMERICAS, asia: ASIA, battle: BATTLE, victory: VICTORY, loss: LOSS, chapter: CHAPTER };
/** Set from measurement so that every piece is equally loud. */
const LOUD = { title: 0.62, europe: 0.67, americas: 0.62, asia: 0.67, battle: 0.68, victory: 0.56, loss: 0.7, chapter: 0.64 };

// ---- 2. From score to notes -----------------------------------------------------------------------------------------
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitchClass = s => (STEP[s[0].toUpperCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
const midi = s => pitchClass(s) + 12 * (+s.at(-1) + 1);
/** 'Gm:4 A:2' -> chords with their place in the bar. */
function chordsOf(bar, length) {
  let at = 0;
  return bar.split(' ').map(item => {
    const [name, long] = item.split(':'), [top, low] = name.split('/'), root = pitchClass(top), third = root + (top.endsWith('m') ? 3 : 4), d = long ? +long : length, chord = { at, d, tones: [root, third % 12, (root + 7) % 12], bass: low ? pitchClass(low) : root };
    at += d; return chord;
  });
}
const nearest = (pc, to) => { const m = to - ((to - pc) % 12 + 12) % 12; return to - m > 6 ? m + 12 : m; };
function chance(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** The tune of a part as notes with absolute places in eighths. */
export const tuneOf = (score, part) => score.parts[part].tune.split('|').flatMap((bar, b) => { let at = b * score.bar; return bar.split(' ').map(x => { const [name, d] = x.split(':'), note = { at, d: +d, m: name === 'r' ? null : midi(name) }; at += +d; return note; }); });

/**
 * The second voice: chord notes below (or above) the tune, chosen for the whole part at once:
 * small steps, no crossing, no parallel fifths or octaves with tune or bass.
 */
function secondVoice(slots, low, high) {
  let paths = [{ cost: 0, line: [] }];
  for (const s of slots) {
    const next = [];
    for (let m = low; m <= high; m++) {
      if (!s.tones.includes(m % 12)) continue;
      const gap = s.tune === null ? 5 : Math.abs(s.tune - m); let own = gap < 3 ? 9 : gap > 14 ? 4 : 0; if (s.tune !== null && m > s.tune && low < 60) own += 6; if (s.tune !== null && (s.tune - m) % 12 === 0) own += 2.5; if (![1, 2].includes(s.tones.indexOf(m % 12))) own += 0.6;
      let best = null;
      for (const p of paths) {
        const was = p.line.at(-1); let c = p.cost + own;
        if (was) {
          const move = Math.abs(m - was.m); c += move * 0.45 + (move > 5 ? 3 : 0) + (move === 0 ? 0.5 : 0);
          for (const other of ['tune', 'bass']) if (s[other] !== null && was.s[other] !== null && s[other] !== was.s[other] && move) { const a = Math.abs(was.s[other] - was.m) % 12, b = Math.abs(s[other] - m) % 12; if (a === b && (a === 0 || a === 7)) c += 8; }
        }
        if (!best || c < best.cost) best = { cost: c, line: [...p.line, { m, s }] };
      }
      next.push(best);
    }
    paths = next;
  }
  return paths.sort((a, b) => a.cost - b.cost)[0].line;
}

/** Divisions, the old art of filling long notes: steps of the scale lead into the next note. */
function divide(notes, scale) {
  return notes.flatMap((n, i) => {
    const next = notes[i + 1]; if (n.m === null || !next || next.m === null || n.d < 2) return [n];
    const way = Math.sign(next.m - n.m), far = Math.abs(next.m - n.m), out = []; let m = next.m;
    const step = (from, dir) => { let x = from; do x += dir; while (!scale.includes((x % 12 + 12) % 12)); return x; };
    if (far >= 3) { const before = step(m, -way); out.push({ at: n.at, d: n.d - 1, m: n.m }, { at: n.at + n.d - 1, d: 1, m: before }); if (n.d >= 4 && far >= 5) { const two = step(before, -way); out[0].d -= 1; out.splice(1, 0, { at: n.at + n.d - 2, d: 1, m: two }); } }
    else if (n.d >= 4) { const up = step(n.m, 1); out.push({ at: n.at, d: n.d - 2, m: n.m }, { at: n.at + n.d - 2, d: 1, m: up }, { at: n.at + n.d - 1, d: 1, m: n.m }); }
    return out.length ? out : [n];
  });
}

/** How many bars and eighths a piece has, and where each part of its form begins. */
export function planOf(name) { const s = SCORES[name]; let at = 0; const parts = s.form.map(([part, how], i) => { const bars = s.parts[part].chords.split('|').length, p = { i, part, how, at, bars, length: bars * s.bar }; at += p.length; return p; }); return { parts, length: at, seconds: at * s.beat }; }

/**
 * One part of the form as single notes: { t, d (seconds from the start of the part), m, by, v (0 to 1), layer }.
 * Second time round the seed differs, so small things change.
 */
export function arrange(name, index, round = 0) {
  const s = SCORES[name], { part, how, bars, length } = planOf(name).parts[index], r = chance(index * 977 + round * 7919 + name.length * 31), scale = s.scale.split(' ').map(pitchClass), out = [], B = s.beat;
  const chords = s.parts[part].chords.split('|').flatMap((bar, b) => chordsOf(bar, s.bar).map(c => ({ ...c, at: c.at + b * s.bar }))), at = e => chords.findLast(c => c.at <= e);
  const last = index === s.form.length - 1 && s.once, arch = e => 0.86 + 0.16 * Math.sin(Math.PI * Math.min(1, e / length * 1.15)), accent = e => (e % s.bar === 0 ? 1.06 : s.strong.includes(e % s.bar) ? 1 : 0.9);
  const put = (e, d, m, by, v, layer = 'base') => out.push({ t: Math.max(0, e * B + (r() - 0.5) * 0.012), d: d * B, m, by, v: v * arch(e) * accent(e) * (0.96 + r() * 0.08), layer });
  let tune = tuneOf(s, part); if (how.divide || (round % 2 && how.lead && !how.alto && !s.layers)) tune = divide(tune, scale);
  const shift = { viol: -12, lute: 0, cittern: 0, recorder: 0, flute: 0, psaltery: 0 }[how.lead] ?? 0, sung = tune.map(n => ({ ...n, m: n.m === null ? null : n.m + shift }));
  if (how.lead) for (const n of sung) if (n.m !== null) put(n.at, n.d * (['viol', 'recorder', 'flute'].includes(how.lead) ? 0.94 : 1), n.m, how.lead, 0.85);
  // The bass: the root (or the written bass note) with the chord, then the fifth or a step that leads on.
  const bass = []; let was = 45; chords.forEach((c, i) => { let m = nearest(c.bass, was); while (m > 52) m -= 12; while (m < 38) m += 12; was = m; bass.push({ at: c.at, d: c.d, m }); });
  const long = how.bassViol ? 'viol' : null;
  if (!s.layers) bass.forEach((b, i) => {
    const c = chords[i], next = bass[(i + 1) % bass.length], turn = s.strong[1]; put(b.at, b.d, b.m, 'theorbo', 0.8); if (long) put(b.at, b.d * 0.97, b.m, 'viol', 0.42);
    if (b.d === s.bar && !last && s.bar > 5) { const fifth = c.tones[2], gap = next.m - b.m, lead = Math.abs(gap) >= 3 && Math.abs(gap) <= 5 && (i + round) % 2 ? null : nearest(fifth, b.m + 3); if (lead !== null && lead <= 55 && how.acc !== undefined) put(b.at + turn, b.d - turn, lead, 'theorbo', 0.55); else if (lead === null) { let m = next.m - Math.sign(gap); while (!scale.includes((m % 12 + 12) % 12)) m -= Math.sign(gap); put(b.at + b.d - 1, 1, m, 'theorbo', 0.5); } }
  });
  // The second voice.
  const places = [...new Set([...chords.map(c => c.at), ...Array.from({ length: bars }, (_, b) => s.strong.map(x => b * s.bar + x)).flat()])].sort((a, b) => a - b);
  const slots = places.map((e, i) => ({ at: e, d: (places[i + 1] ?? length) - e, tones: at(e).tones, tune: sung.findLast(n => n.at <= e)?.m ?? null, bass: bass.findLast(b => b.at <= e).m }));
  if (how.alto) { const line = how.alto === 'viol' ? secondVoice(slots, 50, 69) : secondVoice(slots, 62, 81), joined = []; for (const x of line) { const p = joined.at(-1); if (p && p.m === x.m && x.s.at % s.bar) p.d += x.s.d; else joined.push({ at: x.s.at, d: x.s.d, m: x.m }); } for (const n of joined) put(n.at, n.d * 0.95, n.m, how.alto, 0.5); }
  // Broken chords. '0'..'3' = the chord notes from below, 's' = a light strum.
  const pattern = how.acc === undefined ? null : s.acc[how.acc].split(' '), hand = s.layers ? 'theorbo' : s.harp ?? 'lute';
  if (pattern) for (let e = 0; e < length; e++) {
    const p = pattern[e % s.bar], c = at(e); if (p === '.' || (last && e >= length - s.bar && e % s.bar)) continue;
    const base = s.layers ? 43 : 53, notes = []; let m = base; while (notes.length < 4) { if (c.tones.includes(m % 12)) notes.push(m); m++; }
    if (p === 's') notes.slice(1).forEach((n, i) => out.push({ t: e * B + i * 0.014, d: B * 0.8, m: n, by: 'cittern', v: 0.26 * arch(e), layer: 'base' }));
    else if (s.layers) { const low = bass.findLast(b => b.at <= e).m; put(e, 1, p === '0' ? low : p === '1' ? low + 12 : nearest(c.tones[2], low + 10), 'theorbo', p === '0' ? 0.75 : 0.5); }
    else if (!(+p === 0 && e % s.bar === 0 && how.lead === 'lute')) put(e, Math.min(3, c.at + c.d - e), notes[+p], hand, 0.42);
  }
  if (last) for (const [i, m] of [50, 57, 62, 66].entries()) out.push({ t: (length - s.bar) * B + i * 0.03, d: s.bar * B * 1.4, m: name === 'loss' && m === 66 ? 65 : m, by: 'lute', v: 0.45, layer: 'base' });
  const beat = s.drums[how.drum ?? 0]?.split(' ') ?? []; if (beat.length > 1) for (let e = 0; e < length; e++) { const d = beat[e % s.bar]; if (d === 'D') put(e, 1, 38, 'drum', s.layers ? 0.7 : 0.5); if (d === 't' && r() > 0.12) put(e, 1, 50, 'drum', s.layers ? 0.36 : 0.26); }
  if (s.layers) for (let e = 0; e < length; e++) {
    const c = at(e), high = nearest(c.tones[2], 69);
    if (e % 2 === 0) { put(e, 0.5, high - 12, 'lute', 0.5, 'warn'); put(e + 0.5, 0.5, high - 12, 'lute', 0.3, 'warn'); put(e, 1, 45, 'drum', e % 4 ? 0.3 : 0.55, 'warn'); }
    if (e === c.at) put(e, c.d * 0.95, nearest(c.tones[1], 64), 'viol', 0.42, 'warn');
    if (e === c.at) { put(e, c.d * 0.95, nearest(c.tones[0], 74), 'recorder', 0.34, 'end'); put(e, c.d * 0.95, nearest(c.tones[2], 57), 'viol', 0.45, 'end'); }
    if (e % 4 === 3) put(e, 1, 50, 'drum', 0.34, 'end'); if (e % 8 === 4) put(e, 1, 38, 'drum', 0.5, 'end');
  }
  return out.sort((a, b) => a.t - b.t);
}

// ---- 3. The instruments ---------------------------------------------------------------------------------------------
// Quarter-comma meantone, the tuning of the time: pure thirds, so chords stand still and sound warm. Eb to G#. a' = 415.
const MEANTONE = [10.3, -13.7, 3.4, 20.5, -3.4, 13.7, -10.3, 6.8, -17.1, 0, 17.1, -6.8];
export const hertz = m => 415 * 2 ** ((m - 69) / 12 + MEANTONE[(m % 12 + 12) % 12] / 1200);

// bright: colour of the pluck; ring: seconds until it has died away; where: place of the finger on the string; loud: weight in the ensemble; side: left -1, right 1
const STRINGS = { lute: { bright: 0.3, ring: 2.2, where: 0.17, loud: 0.95, side: -0.14, double: 1.6 }, cittern: { bright: 0.42, ring: 1.9, where: 0.12, loud: 0.8, side: 0.26, double: 2.4 }, theorbo: { bright: 0.2, ring: 3, where: 0.2, loud: 0.95, side: 0, double: 0 }, psaltery: { bright: 0.42, ring: 3.4, where: 0.24, loud: 0.85, side: -0.12, double: 1.2 } };
const BLOWN = { // overtones, attack, vibrato (cents), breath
  recorder: { waves: [1, 0.13, 0.2, 0.05, 0.05, 0.015], attack: 0.05, fall: 0.09, sway: 9, rate: 5.1, breath: 0.05, loud: 0.135, side: 0.2, dark: 3600 },
  flute: { waves: [1, 0.3, 0.1, 0.05, 0.02], attack: 0.1, fall: 0.16, sway: 12, rate: 4.4, breath: 0.08, loud: 0.15, side: 0.16, dark: 2600 },
  viol: { waves: [1, 0.72, 0.5, 0.36, 0.3, 0.2, 0.14, 0.11, 0.08, 0.06, 0.04], attack: 0.11, fall: 0.15, sway: 7, rate: 5.4, breath: 0.012, loud: 0.12, side: -0.24, dark: 1700 },
};

/** A plucked string after Karplus and Strong: a short noise runs round a loop as long as the string and loses its high tones first. */
function pluckedString(rate, f, how, seed) {
  const length = Math.floor(rate * Math.min(how.ring, 3.2)), out = new Float32Array(length), r = chance(seed);
  for (const [tune, late, share] of how.double ? [[1, 0, 0.6], [2 ** (how.double / 1200), 0.007, 0.5]] : [[1, 0, 1]]) {
    const period = rate / (f * tune), n = Math.floor(period - 0.5), slip = period - 0.5 - n, c = (1 - slip) / (1 + slip), line = new Float32Array(n), keep = 10 ** (-3 * period / rate / (how.ring * 0.9)), first = Math.floor(late * rate);
    let low = 0; const soft = Math.min(0.95, how.bright + f / 2600); for (let i = 0; i < n; i++) { low += soft * (r() * 2 - 1 - low); line[i] = low; }
    const comb = Math.max(1, Math.floor(n * how.where)), start = line.slice(); for (let i = 0; i < n; i++) line[i] = start[i] - 0.9 * start[(i - comb + n) % n];
    let mean = 0; for (const x of line) mean += x / n; for (let i = 0; i < n; i++) line[i] -= mean;
    let at = 0, old = 0, ax = 0, ay = 0; for (let i = first; i < length; i++) { const x = line[at], half = keep * (0.5 * x + 0.5 * old); old = x; const y = c * (half - ay) + ax; ax = half; ay = y; line[at] = y; at = (at + 1) % n; out[i] += y * share; }
  }
  let power = 0; const m = Math.min(length, Math.floor(rate * 0.25)), fade = Math.floor(rate * 0.12), rise = Math.floor(rate * 0.002); for (let i = 0; i < m; i++) power += out[i] ** 2; const k = 0.16 / Math.sqrt(power / m || 1);
  for (let i = 0; i < length; i++) out[i] *= k * Math.min(1, i / rise) * Math.min(1, (length - i) / fade);
  return out;
}
function drumSkin(rate, high) {
  const length = Math.floor(rate * (high ? 0.28 : 0.5)), out = new Float32Array(length), r = chance(high ? 5 : 3); let low = 0, turn = 0;
  for (let i = 0; i < length; i++) { const t = i / rate, f = high ? 190 + 60 * Math.exp(-t * 50) : 82 + 46 * Math.exp(-t * 30); turn += 2 * Math.PI * f / rate; low += (high ? 0.22 : 0.09) * (r() * 2 - 1 - low); out[i] = (Math.sin(turn) * Math.exp(-t * (high ? 20 : 9)) * 0.5 + Math.sin(turn * 1.59) * Math.exp(-t * (high ? 30 : 18)) * 0.16 + low * Math.exp(-t * (high ? 45 : 60)) * 0.9) * Math.min(1, i / (rate * 0.002)) * Math.min(1, (length - i) / (rate * 0.05)); }
  return out;
}
const ROOM = 0.9; // seconds; every second of echo costs processor time
function roomOf(rate) { // the answer of a panelled cabin: short, dark, two different walls
  return [11, 23].map(seed => { const length = Math.floor(rate * ROOM), out = new Float32Array(length), r = chance(seed); let low = 0, power = 0; for (let i = 0; i < length; i++) { const t = i / rate; low += (0.42 * Math.exp(-t * 1.6) + 0.05) * (r() * 2 - 1 - low); out[i] = low * Math.exp(-t * 4.2) * Math.min(1, i / (rate * 0.012), (length - i) / (rate * 0.1)); power += out[i] ** 2; } for (let i = 0; i < length; i++) out[i] /= Math.sqrt(power); return out; });
}

/** Everything that makes sound in one audio context. Strings are computed once for each pitch, shortly before they are first needed. */
function orchestra(ctx, out) {
  const rate = ctx.sampleRate, kept = new Map(), room = ctx.createConvolver(), wall = ctx.createBuffer(2, Math.floor(rate * ROOM), rate); roomOf(rate).forEach((d, i) => wall.copyToChannel(d, i)); room.normalize = false; room.buffer = wall; room.connect(out);
  const buffer = data => { const b = ctx.createBuffer(1, data.length, rate); b.copyToChannel(data, 0); return b; }, once = (key, get) => { let x = kept.get(key); if (!x) kept.set(key, x = get()); return x; };
  const wave = by => once(`w${by}`, () => { const w = BLOWN[by].waves, re = new Float32Array(w.length + 1), im = new Float32Array(w.length + 1); w.forEach((v, i) => { im[i + 1] = v; }); return ctx.createPeriodicWave(re, im, { disableNormalization: true }); });
  const hiss = () => once('hiss', () => { const r = chance(77); return buffer(Float32Array.from({ length: rate }, () => r() * 2 - 1)); });
  return {
    room,
    /** A place for one piece: an own fader, and one channel for each instrument (a filter and a direction). */
    stage(name) {
      const all = ctx.createGain(), send = ctx.createGain(), layers = {}, seats = new Map(); all.gain.value = 0; send.gain.value = SCORES[name].echo * 0.5; all.connect(out); all.connect(send); send.connect(room);
      for (const l of ['base', 'warn', 'end']) { layers[l] = ctx.createGain(); layers[l].gain.value = l === 'base' ? 1 : 0; layers[l].connect(all); }
      const seat = (by, layer) => { const key = by + layer; if (!seats.has(key)) { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = BLOWN[by]?.dark ?? (by === 'drum' ? 1500 : 4200); if (p.pan) p.pan.value = (BLOWN[by] ?? STRINGS[by])?.side ?? 0; f.connect(p); p.connect(layers[layer]); seats.set(key, f); } return seats.get(key); };
      return { all, layers, end() { all.disconnect(); send.disconnect(); }, note: (n, at) => this.note(n, at, seat(n.by, n.layer)) };
    },
    note({ m, by, v, d }, at, to) {
      const g = ctx.createGain(); g.connect(to);
      if (BLOWN[by]) {
        const how = BLOWN[by], f = hertz(m), o = ctx.createOscillator(), level = v * how.loud * (by === 'viol' ? 1.15 : 1), rise = Math.min(how.attack, d * 0.35), end = at + Math.max(d, 0.12);
        o.setPeriodicWave(wave(by)); o.frequency.setValueAtTime(f * 0.994, at); o.frequency.exponentialRampToValueAtTime(f, at + rise);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level * 0.86, at + rise); g.gain.linearRampToValueAtTime(level, at + Math.max(rise + 0.02, d * 0.45)); g.gain.setTargetAtTime(0, end - how.fall * 0.5, how.fall * 0.32);
        const stop = end + how.fall * 1.7; o.connect(g);
        if (d > 0.45) { const sway = ctx.createOscillator(), deep = ctx.createGain(); sway.frequency.value = how.rate; deep.gain.setValueAtTime(0, at); deep.gain.setValueAtTime(0, at + 0.22); deep.gain.linearRampToValueAtTime(how.sway, at + Math.min(d, 0.8)); sway.connect(deep); deep.connect(o.detune); sway.start(at); sway.stop(stop); }
        if (by !== 'viol') { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), q = ctx.createGain(); s.buffer = hiss(); s.loop = true; b.type = 'bandpass'; b.frequency.value = Math.min(3200, f * 2); b.Q.value = 1.1; q.gain.value = how.breath; s.connect(b); b.connect(q); q.connect(g); s.start(at, (m * 0.137) % 1); s.stop(stop); }
        o.start(at); o.stop(stop); return;
      }
      const s = ctx.createBufferSource();
      if (by === 'drum') { s.buffer = once(`d${m > 44}`, () => buffer(drumSkin(rate, m > 44))); g.gain.value = v * 0.8; s.connect(g); s.start(at); return; }
      const how = STRINGS[by]; s.buffer = once(by + m, () => buffer(pluckedString(rate, hertz(m), how, m * 131 + by.length))); g.gain.setValueAtTime(v * how.loud, at); g.gain.setTargetAtTime(0, at + Math.max(d, 0.1), 0.05); s.connect(g); s.start(at); s.stop(at + Math.max(d, 0.1) + 0.4);
    },
    /** Makes one string that will be needed soon. False when all are there. */
    prepare(notes) { const n = notes.find(x => STRINGS[x.by] && !kept.has(x.by + x.m)); if (!n) return false; once(n.by + n.m, () => buffer(pluckedString(rate, hertz(n.m), STRINGS[n.by], n.m * 131 + n.by.length))); return true; },
    /** How many sounds are kept ready, for the tests. */
    get kept() { return kept.size; },
  };
}

// ---- 4. What the game calls -----------------------------------------------------------------------------------------
const PHRASES = ['victory', 'loss', 'chapter'];
export const PLACES = Object.keys(SCORES).filter(n => !PHRASES.includes(n)); export { PHRASES };
const FULL = 0.8, HUSH = 0.42, CHANGE = 1.6, SILENCE = 2.2, AHEAD = 0.5, MOODS = { calm: [1, 0, 0], warning: [0.9, 1, 0], end: [1, 0, 1] };
let ctx = null, out = null, band = null, quiet = null, now = null, timer = 0, level = 0.7, muted = false, hushed = false, mood = 'calm', wanted = null, away = false, phraseUntil = 0;
const places = {}; // where each piece goes on when we come back: { part, round }
const glide = (param, value, seconds) => { const t = ctx.currentTime; if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t); else { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); } param.linearRampToValueAtTime(value, t + seconds); };
const loudness = () => (muted ? 0 : level * FULL);
const applyMood = seconds => { if (now && SCORES[now.name].layers) ['base', 'warn', 'end'].forEach((l, i) => glide(now.stage.layers[l].gain, MOODS[mood][i], seconds)); };

/** Starts a piece. Its parts are written into the future one by one by feed(). */
function begin(name, seconds, wait = 0) {
  const p = PHRASES.includes(name) ? { part: 0, round: 0 } : places[name] ??= { part: 0, round: 0 }, stage = band.stage(name);
  now = { name, stage, part: p.part, round: p.round, at: ctx.currentTime + 0.12 + wait, notes: null, i: 0, over: false, done: new Set() }; applyMood(0.05); stage.all.gain.setValueAtTime(0, ctx.currentTime + wait); stage.all.gain.linearRampToValueAtTime(LOUD[name], ctx.currentTime + wait + Math.max(0.03, seconds));
}
function leave(seconds) {
  if (!now) return; const old = now; now = null; glide(old.stage.all.gain, 0, seconds); setTimeout(() => old.stage.end(), (seconds + 1.2) * 1000);
}
/** Silent layers and music that is off are not computed: on a phone they would cost as much as the music itself. */
const heard = n => loudness() > 0 && MOODS[mood][['base', 'warn', 'end'].indexOf(n.layer)] > 0;
/** After a change of mood: the notes of the new layer that were passed over, from now on. */
function fetch() { const p = now; if (!p?.notes || !SCORES[p.name].layers) return; for (const n of p.notes.slice(0, p.i)) { const t = p.at + n.t; if (n.layer !== 'base' && heard(n) && t > ctx.currentTime && !p.done.has(n)) { p.done.add(n); p.stage.note(n, t); } } }
/** One string at a time, so that no picture waits for the music. */
function feed() {
  if (!ctx || ctx.state !== 'running') return;
  if (now?.notes) band.prepare(now.notes.slice(now.i));
  if (now?.over && ctx.currentTime > now.at) { const old = now; now = null; setTimeout(() => old.stage.end(), 2500); if (wanted) begin(wanted, 2.2, 0.4); }
  const p = now; if (!p || p.over) return;
  while (true) {
    if (!p.notes) { p.notes = arrange(p.name, p.part, p.round); p.i = 0; p.done.clear(); if (!SCORES[p.name].once) places[p.name] = { part: p.part, round: p.round }; }
    while (p.i < p.notes.length) {
      const n = p.notes[p.i], t = p.at + n.t; if (t > ctx.currentTime + AHEAD) return;
      if (t < ctx.currentTime - 0.6) { p.at += ctx.currentTime - t + 0.05; continue; } // the page was busy: go on here instead of rushing after it
      if (heard(n)) { p.done.add(n); p.stage.note(n, Math.max(t, ctx.currentTime + 0.005)); } p.i++;
    }
    const { parts } = planOf(p.name); p.at += parts[p.part].length * SCORES[p.name].beat; p.notes = null;
    if (++p.part >= parts.length) { if (SCORES[p.name].once) { p.over = true; p.at += 1.1; return; } p.part = SCORES[p.name].layers ? 0 : 1; p.round++; }
    places[p.name] = { part: p.part, round: p.round };
  }
}
function wake() { if (away || !ctx) return; if (ctx.state !== 'running') ctx.resume().then(feed).catch(() => {}); if (!timer) timer = setInterval(feed, 120); }

export const music = {
  /** Can it be heard now? Then the end of a battle is told by a phrase, otherwise by an effect. */
  get audible() { return ctx?.state === 'running' && !muted && level > 0; },
  /** Call it from a press. Browsers allow sound only after one; whatever play() asked for before starts now. */
  unlock() {
    try {
      if (!ctx) {
        audio.unlock(); if (!audio.context) return;
        ctx = audio.context; out = ctx.createGain(); out.gain.value = loudness(); quiet = ctx.createGain(); quiet.gain.value = hushed ? HUSH : 1; quiet.connect(out); out.connect(ctx.destination); band = orchestra(ctx, quiet);
        if (wanted) begin(wanted, 0.8);
      }
      wake();
    } catch { ctx = null; }
  },
  /** The music of a place: one of PLACES, or null for silence. The same place again changes nothing. A piece goes on where it was left. */
  play(name) {
    try {
      const next = PLACES.includes(name) ? name : null; if (next === wanted) return; wanted = next; if (name === 'battle') { mood = 'calm'; places.battle = { part: 0, round: Math.floor((places.battle?.round ?? -1) + 1) }; }
      if (!ctx || (now && PHRASES.includes(now.name) && next)) return; // a phrase is heard to its end
      if (!next && now) { const old = now; glide(old.stage.all.gain, 0, SILENCE); setTimeout(() => { if (now === old) leave(0.05); }, SILENCE * 1000); return; } // plays on while it fades, or it would break off with the last note
      leave(CHANGE); if (next) begin(next, CHANGE, 0.35);
    } catch { /* a game without music is still a game */ }
  },
  /** A short phrase: one of PHRASES. The music steps back for it and returns by itself. */
  phrase(name) { try { if (!ctx || !PHRASES.includes(name) || ctx.state !== 'running') return; leave(0.35); begin(name, 0.02, 0.25); } catch { /* silent */ } },
  /** For the listening page: on to the next part, with a short breath between. */
  skip() { try { if (!now || SCORES[now.name].once) return; const { name, part, round } = now, more = part + 1 < planOf(name).parts.length; places[name] = more ? { part: part + 1, round } : { part: 0, round: round + 1 }; leave(0.4); begin(name, 0.2, 0.3); } catch { /* silent */ } },
  /** The state of the fight: 'calm', 'warning' or 'end' (nearly decided). Heard only in the battle. */
  mood(value) { if (!Object.hasOwn(MOODS, value) || value === mood) return; mood = value; try { if (ctx) { applyMood(value === 'warning' ? 0.25 : 1.2); fetch(); } } catch { /* silent */ } },
  /** Softer while there is something to read. */
  hush(on) { if (!!on === hushed) return; hushed = !!on; try { if (ctx) glide(quiet.gain, hushed ? HUSH : 1, hushed ? 0.5 : 1.1); } catch { /* silent */ } },
  /** 0 to 1 */
  setLevel(value) { level = Math.min(1, Math.max(0, +value || 0)); try { if (ctx) glide(out.gain, loudness(), 0.08); } catch { /* silent */ } },
  setMuted(value) { muted = !!value; try { if (ctx) glide(out.gain, loudness(), 0.15); } catch { /* silent */ } },
  get muted() { return muted; }, get playing() { return now?.name ?? null; }, get wanted() { return wanted; }, get debug() { return { ctx, state: ctx?.state, part: now?.part, round: now?.round, mood, hushed, kept: band?.kept, out }; },
};
function hide() { away = document.hidden; try { if (!ctx) return; if (away) { clearInterval(timer); timer = 0; ctx.suspend().catch(() => {}); } else wake(); } catch { /* silent */ } }
if (globalThis.document) { for (const type of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(type, () => { if (ctx ? ctx.state !== 'running' : wanted) music.unlock(); }, { capture: true, passive: true }); document.addEventListener('visibilitychange', hide); addEventListener('pageshow', hide); }

/** For the tests: some parts of a piece into a stereo buffer. mood: a fixed one, or a list of [seconds, mood]. */
export async function renderMusic(name, { from = 0, parts = 99, round = 0, mood: moods = 'calm', rate = 44100, only = null } = {}) {
  const plan = planOf(name).parts.slice(from, from + parts), beat = SCORES[name].beat, seconds = plan.reduce((n, p) => n + p.length, 0) * beat + 2.5, c = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), end = c.createGain(); end.gain.value = FULL; end.connect(c.destination);
  const o = orchestra(c, end), stage = o.stage(name); stage.all.gain.value = LOUD[name]; for (const [t, m] of Array.isArray(moods) ? moods : [[0, moods]]) ['base', 'warn', 'end'].forEach((l, i) => stage.layers[l].gain.setTargetAtTime(MOODS[m][i], t, t ? 0.1 : 0.0001));
  let at = 0.1; for (const p of plan) { for (const n of arrange(name, p.i, round)) if ((!only || only.includes(n.by)) && (Array.isArray(moods) || MOODS[moods][['base', 'warn', 'end'].indexOf(n.layer)] > 0)) stage.note(n, at + n.t); at += p.length * beat; }
  const b = await c.startRendering(); return [b.getChannelData(0), b.getChannelData(1)];
}
