// overlay_tutorial. Stream 10. Layout: design/SCREEN_SPECS.md section 14, UI_COMPONENTS section 3.13.
// The bubble only points: it lets every press through except on its Skip button, and it never takes the focus.
import { fx } from '../fx/fx.js';
import { tutorialAnchor, tutorialFits, tutorialStep } from '../sys/tutorial.js';
import { moved } from '../ui/frame.js';
import { button, h, newId, reveal } from '../ui/widgets.js';

const GAP = 14, EDGE = 4, STEPS = 6, DOUBLE_MS = 350;
/** What the player reads and works with: the status bar, the market and the map. A bubble never hides it, whatever it points at; a button counts with the whole panel it belongs to. */
const WORK = ['coins', 'hold', 'wind', 'market-row', 'market-qty', 'market-action', 'map-port', 'map-depart'];

/** soft: a card that may be hidden in part. @typedef {{x: number, y: number, w: number, h: number, soft?: boolean}} Box */
const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const apart = (a, b) => Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w) + Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h);
/**
 * Pure: where the bubble goes. Never over the target or a kept box when there is room anywhere next to one of them, then over no other button when that is possible, then beside the target, then over as little as possible of the soft boxes, then the nearer and the roomier place.
 * @param {Box} target @param {{w: number, h: number}} bubble @param {{w: number, h: number}} area @param {Box[]} others @param {Box[]} [keep] controls the player works with now
 * @returns {{side: 'above' | 'below' | 'right' | 'left', x: number, y: number, aimed: boolean, clear: boolean}} aimed: it stands right beside the target; clear: it hides nothing that must be seen and no button
 */
export function placeBubble(target, bubble, area, others, keep = []) {
  const fitX = x => Math.max(EDGE, Math.min(area.w - bubble.w - EDGE, x)), fitY = y => Math.max(EDGE, Math.min(area.h - bubble.h - EDGE, y)), must = [target, ...keep];
  const spots = must.flatMap((o, i) => {
    const aimed = i === 0, gap = aimed ? GAP : EDGE, x = fitX(o.x + (o.w - bubble.w) / 2), y = fitY(o.y + (o.h - bubble.h) / 2);
    return /** @type {{side: 'above' | 'below' | 'right' | 'left', x: number, y: number, room: number}[]} */ ([
      { side: 'above', x, y: fitY(o.y - gap - bubble.h), room: o.y },
      { side: 'below', x, y: fitY(o.y + o.h + gap), room: area.h - o.y - o.h },
      // Level with the middle, else with the top or the bottom edge.
      ...[y, fitY(o.y), fitY(o.y + o.h - bubble.h)].flatMap(level => [{ side: 'right', x: fitX(o.x + o.w + gap), y: level, room: 0 }, { side: 'left', x: fitX(o.x - gap - bubble.w), y: level, room: 0 }]),
      // Beside the target too, but past the box that is in the way there.
      ...(aimed ? [] : [fitY(o.y - gap - bubble.h), fitY(o.y + o.h + gap)].flatMap(level => [{ side: 'right', x: fitX(target.x + target.w + GAP), y: level, room: 0 }, { side: 'left', x: fitX(target.x - GAP - bubble.w), y: level, room: 0 }])),
    ]).map(spot => {
      const box = { ...spot, w: bubble.w, h: bubble.h }, hidden = list => list.reduce((n, k) => n + shared(box, k) / (k.w * k.h || 1), 0), lost = hidden(must), taps = hidden(others.filter(o => !o.soft));
      return { ...spot, aimed, clear: !lost && !taps, cost: (lost && 1e6 + lost * 1e5) + (taps && 1e4 + taps * 1e3) + (aimed ? 0 : 1500) + hidden(others.filter(o => o.soft)) * 1e3 + apart(box, target) - spot.room / 1e4 };
    });
  });
  const { side, x, y, aimed, clear } = spots.reduce((m, n) => (n.cost < m.cost ? n : m));
  return { side, x, y, aimed, clear };
}

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'overlay_tutorial', dock: false,
  mount(root, ctx) {
    const { t, fmt, router, store, bus } = ctx;
    const text = h('p', { id: newId(), class: 'coach-text', role: 'status' }), count = h('span', { class: 'coach-count' });
    const skip = button({
      label: t('common.skip'), action: 'tutorial-skip', kind: 'text', back: true,
      onPress() {
        const back = document.activeElement === skip.el ? target : null;
        store.dispatch({ type: 'tutorial.off' });
        moved();
        back?.focus({ preventScroll: true });
      },
    });
    const ring = h('div', { class: 'coach-ring', 'aria-hidden': 'true', hidden: true }), tip = h('span', { class: 'coach-tip', 'aria-hidden': 'true' });
    const bubble = h('div', { class: 'coach', hidden: true }, text, h('div', { class: 'coach-foot' }, count, skip.el), tip);
    root.append(ring, bubble);
    // The first press of a double press may bring Skip under the pointer. Only Skip waits: moved() would also drop quick taps on the stepper while the bubble makes room.
    bubble.addEventListener('click', event => { if (event.detail && performance.now() - movedAt < DOUBLE_MS) event.stopPropagation(); }, true);

    let target = /** @type {HTMLElement | null} */ (null), glow = /** @type {{cancel: () => void} | null} */ (null), frame = 0, drawn = '', gone = false, movedAt = 0;

    /** The target names the bubble as its description, next to whatever it already had. */
    function describe(el, on) {
      const ids = (el.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id && id !== text.id);
      if (on) ids.push(text.id);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
    }
    function aim(el) {
      if (el === target) return;
      if (target) describe(target, false);
      glow?.cancel();
      glow = null;
      if (!el && document.activeElement === skip.el) target?.focus({ preventScroll: true });
      target = el;
      drawn = '';
      ring.hidden = bubble.hidden = !el;
      if (!el) return;
      reveal(el);
      glow = fx.motion(ring, 'M16');
      // Reached from the target with Tab; when the target cannot hold the focus, Skip keeps its own place in the order.
      skip.el.tabIndex = el.tabIndex >= 0 || el.querySelector('button, [tabindex="0"]') ? -1 : 0;
    }

    /** Works out step, target and place again from the state and the screen. */
    function refresh() {
      frame = 0;
      const state = store.getState();
      if (gone || !state) return;
      const screenId = router.screen(), step = tutorialStep(state, screenId);
      if (step === null) { router.close('overlay_tutorial'); return; }
      const view = /** @type {HTMLElement | null} */ (document.querySelector(`[data-screen="${screenId}"]`));
      const fits = !state.voyage && !router.overlay() && tutorialFits(step, state.portId);
      const anchor = fits ? tutorialAnchor(step, screenId, { goodId: view?.dataset.good, portId: view?.dataset.port }) : null;
      const anchors = /** @type {HTMLElement[]} */ (anchor ? [...document.querySelectorAll('[data-tut]')].filter(e => e.getClientRects().length) : []);
      const found = anchors.find(e => e.dataset.tut === anchor) ?? null, words = t(`story.tut.${step}`);
      aim(found);
      if (!found) return;
      if (text.textContent !== words) { text.textContent = words; count.textContent = `${fmt.num(step)}/${fmt.num(STEPS)}`; }
      describe(found, true);

      const area = root.getBoundingClientRect();
      /** @returns {Box} */
      const box = el => { const r = el.getBoundingClientRect(); return { x: r.left - area.left, y: r.top - area.top, w: r.width, h: r.height }; };
      /** A port with its name: the map writes the name as a text of its own under the port. */
      const whole = el => {
        const name = el.dataset.tut === 'map-port' && [...(view?.querySelectorAll('span') ?? [])].find(e => !e.childElementCount && e.textContent === fmt.name(el.dataset.port ?? ''));
        if (!name) return box(el);
        const a = box(el), b = box(name), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
      };
      const at = whole(found), work = anchors.filter(e => WORK.includes(e.dataset.tut ?? ''));
      const buttons = work.filter(e => /-(qty|action|depart)$/.test(e.dataset.tut ?? ''));
      const kept = work.filter(e => e !== found && !buttons.includes(e)), keep = [...kept.map(whole), ...[...new Set(buttons.map(e => e.closest('.panel') ?? e))].map(box)];
      const others = anchors.filter(e => e !== found && !work.includes(e) && !e.contains(found)).map(e => ({ ...box(e), soft: e.dataset.tut === 'quest-card' }));
      const key = JSON.stringify([at, words, area.width, area.height, others, keep]);
      if (key === drawn) return;
      const fresh = !drawn;
      drawn = key;
      const place = (small, seen = keep) => {
        bubble.classList.toggle('is-small', small);
        const r = bubble.getBoundingClientRect(), size = { w: Math.ceil(r.width), h: Math.ceil(r.height) };
        return { size, ...placeBubble(at, size, { w: area.width, h: area.height }, others, seen) };
      };
      let spot = place(false);
      if (!spot.clear) spot = place(true);
      // Step 3 is about leaving, so the chosen good gives way before the tray does.
      if (!spot.clear && step === 3) spot = place(true, keep.filter((_, i) => kept[i]?.dataset.tut !== 'market-row'));
      const { side, x, y, size, aimed } = spot;
      const put = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      if (put !== bubble.style.transform || fresh) movedAt = performance.now();
      bubble.style.transform = put;
      bubble.dataset.side = side;
      const across = side === 'above' || side === 'below', mid = across ? at.x + at.w / 2 - x : at.y + at.h / 2 - y, length = across ? size.w : size.h;
      tip.style.setProperty('--at', `${Math.round(Math.max(16, Math.min(length - 16, mid)))}px`);
      tip.hidden = !aimed || shared({ x, y, ...size }, at) > 0;
      Object.assign(ring.style, { left: `${at.x - 6}px`, top: `${at.y - 6}px`, width: `${at.w + 12}px`, height: `${at.h + 12}px` });
    }
    const soon = () => { frame ||= requestAnimationFrame(refresh); };

    // Skip follows its target in the Tab order although it stands in another layer.
    const onTab = event => {
      if (event.code !== 'Tab' || !target || skip.el.tabIndex >= 0) return;
      if (document.activeElement === skip.el) {
        target.focus({ preventScroll: true });
        if (event.shiftKey) event.preventDefault(); // otherwise the browser goes on from the target
      } else if (!event.shiftKey && target.contains(document.activeElement)) {
        event.preventDefault();
        skip.el.focus({ preventScroll: true });
      }
    };
    // A choice on a screen has no event, so every press and key is a reason to look again; the timer catches banners that push the screen down.
    const off = [bus.on('screenChanged', soon), bus.on('overlayChanged', soon)];
    const heard = ['pointerup', 'click', 'keyup', 'resize', 'scroll'];
    for (const type of heard) window.addEventListener(type, soon, true);
    window.addEventListener('keydown', onTab, true);
    const timer = setInterval(soon, 250);

    return {
      update: soon,
      focusTarget: () => null,
      destroy() {
        gone = true;
        aim(null);
        clearInterval(timer);
        cancelAnimationFrame(frame);
        for (const stop of off) stop();
        for (const type of heard) window.removeEventListener(type, soon, true);
        window.removeEventListener('keydown', onTab, true);
      },
    };
  },
};
