// screen_voyage. Stream 5. Layout: SCREEN_SPECS section 8.
import { draw } from '../art/draw.js';
import { fx } from '../fx/fx.js';
import { phaseOf } from '../sys/calendar.js';
import { showDay } from '../ui/frame.js';
import { announce, button, h, svg } from '../ui/widgets.js';
import { createVoyageScene, legPlan, voyageFacts } from './voyage_scene.js';

export const WIND_TEXT = { fair: 'voyage.tailwind', cross: 'voyage.crosswind', head: 'voyage.headwind' };

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_voyage', dock: false,
  mount(root, ctx) {
    const { t, fmt, store } = ctx, born = performance.now(), chip = () => h('p', { class: 'chip' });
    const title = h('h1'), canvas = /** @type {HTMLCanvasElement} */ (h('canvas', { 'aria-hidden': true })), wind = chip(), hold = chip(), fee = chip(), day = h('p', { class: 'day' });
    const from = h('span'), to = h('span'), dots = h('span', { class: 'dots' }), boat = h('span', { class: 'boat' }, svg(draw.icon('ico_speed', 20), { px: 20 }));
    const skip = button({ label: t('common.skip'), action: 'skip', onPress: jump }), view = h('div', { class: 'view', onclick: jump }, canvas, h('div', { class: 'chips' }, wind, hold, fee));
    root.append(title, view, h('div', { class: 'foot' }, h('div', null, h('div', { class: 'line', 'aria-hidden': true }, from, h('span', { class: 'track' }, dots, boat), to), day), skip.el));

    /** @type {{key: string, plan: ReturnType<typeof legPlan>, facts: ReturnType<typeof voyageFacts>, scene: ReturnType<typeof createVoyageScene>, end: number} | null} end = the ship lands, or the enemy has been in sight for 600 ms */
    let trip = null;
    let ms = 0, shownDay = -1, shownPhase = '', stop = () => {};
    const eye = new ResizeObserver(() => trip?.scene.resize());
    eye.observe(view);

    /** Day k of the trip, 0 = cast-off. */
    function tell(k) {
      const state = store.getState();
      if (!state || !trip) return;
      const today = state.day + k, phaseId = phaseOf(today), { winds } = trip.facts;
      showDay(today);
      if (shownPhase && shownPhase !== phaseId) ctx.notices.toast(fmt.name(phaseId));
      shownPhase = phaseId;
      shownDay = k;
      wind.replaceChildren(svg(draw.icon(`ico_${phaseId}`)), fmt.name(phaseId), phaseId === 'phase_storm' ? '' : ` · ${t(WIND_TEXT[winds[Math.max(0, k - 1)].wind])}`);
      day.textContent = `${t('common.day', { n: fmt.num(today) })} · ${fmt.num(k)}/${fmt.days(winds.length)}`;
      [...dots.children].forEach((dot, i) => dot.classList.toggle('is-on', i <= k));
    }
    function show() {
      if (!trip) return;
      const { plan, scene } = trip, k = plan.dayAt(ms);
      if (k !== shownDay) tell(k);
      boat.style.transform = `translateX(${(fx.reduced() ? k / (dots.childElementCount - 1) : plan.at(ms)) * 100}%)`;
      fee.classList.toggle('is-gone', ms > 700);
      scene.frame(ms);
    }
    function tick(dt) {
      if (!trip) return;
      ms = Math.min(trip.end, ms + dt);
      show();
      if (ms < trip.end) return;
      stop();
      const lands = trip.plan.meetAtMs === null, port = store.getState()?.voyage?.landPortId;
      if (lands && port) announce(`${fmt.name(port)}, ${day.textContent}`);
      store.dispatch({ type: lands ? 'voyage.arrive' : 'voyage.meet' });
    }
    /** To the next stop, never past an enemy: the last 160 ms of docking, or 300 ms of the enemy. A press in the first 250 ms belongs to the button before. */
    function jump() {
      if (!trip || ctx.router.paused() || performance.now() - born < 250) return;
      ms = Math.max(ms, trip.end - (trip.plan.meetAtMs === null ? 160 : 300));
      show();
    }

    return {
      update(state, events) {
        const v = state?.voyage;
        if (!state || !v || !['sailing', 'returning'].includes(v.leg)) return; // the router is about to leave
        const key = `${state.seed}|${state.voyageIndex}|${JSON.stringify(v)}`, icon = (el, id, text) => el.replaceChildren(svg(draw.icon(id)), text), mark = (el, id) => el.replaceChildren(svg(draw.mark(id), { px: 28 }));
        if (key === trip?.key) { tell(shownDay); return; }
        stop();
        trip?.scene.destroy();
        const reduced = fx.reduced(), facts = voyageFacts(state, events), plan = legPlan(v, reduced);
        ms = 0; shownDay = -1; shownPhase = '';
        title.textContent = t('voyage.heading', { port: fmt.name(v.landPortId) });
        mark(from, v.landPortId === v.toPortId ? v.fromPortId : v.toPortId);
        mark(to, v.landPortId);
        dots.replaceChildren(...Array.from({ length: v.days + 1 }, () => h('i')));
        icon(hold, 'ico_hold', t('common.hold', { used: fmt.num(facts.used), max: fmt.num(facts.hold) }));
        icon(fee, 'ico_tide_coin', fmt.signed(-(facts.upkeep ?? 0)));
        fee.hidden = !facts.upkeep;
        trip = { key, plan, facts, scene: createVoyageScene(canvas, { voyage: v, plan, facts, shipId: state.shipId, reduced }), end: plan.meetAtMs === null ? plan.totalMs : plan.meetAtMs + 600 };
        show();
        announce(`${title.textContent}, ${fmt.days(v.days)}`);
        stop = ctx.loop.start(tick);
      },
      focusTarget: () => skip.el,
      onKey(code, event) {
        const other = event.target instanceof Element && event.target.closest('button');
        if (!['Enter', 'NumpadEnter', 'Space'].includes(code) || (other && !root.contains(other))) return false;
        if (!event.repeat) jump();
        return true;
      },
      destroy() { stop(); eye.disconnect(); trip?.scene.destroy(); },
    };
  },
};
