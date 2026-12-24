// One requestAnimationFrame loop for voyage and battle. Stops when paused, hidden or idle. Stream 1.

/**
 * dt is capped at 500 ms; start returns stop(). The first frame after a start or a pause has dt 0, so no time passes while paused.
 * wake: main.js calls it when a pause may be over. advance: __hh.stepBattle feeds time by hand, paused or not.
 * @typedef {{start: (tick: (dtMs: number) => void) => () => void, running: () => boolean, wake: () => void, advance: (ms: number) => void}} Loop
 */
/** @param {() => boolean} isPaused @returns {Loop} */
export function createLoop(isPaused) {
  const ticks = new Set();
  let frame = 0, last = null;
  const advance = ms => {
    for (const tick of [...ticks]) {
      if (!ticks.has(tick)) continue;
      // A tick that throws is dropped: failing once is visible, failing 60 times a second is not useful.
      try { tick(ms); } catch (error) { ticks.delete(tick); console.error(error); }
    }
  };
  const step = now => {
    frame = 0;
    if (isPaused()) { last = null; return; }
    const dt = last === null ? 0 : Math.min(500, Math.max(0, now - last));
    last = now;
    advance(dt);
    wake();
  };
  function wake() {
    if (!ticks.size) last = null;
    if (!frame && ticks.size && !isPaused()) frame = requestAnimationFrame(step);
  }
  return {
    start(tick) {
      ticks.add(tick);
      wake();
      return () => { ticks.delete(tick); };
    },
    running: () => ticks.size > 0 && !isPaused(),
    wake, advance,
  };
}
