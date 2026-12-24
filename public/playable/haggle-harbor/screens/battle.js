// screen_battle. Stream 9. Layout: design/SCREEN_SPECS.md section 10. Rules: sys/battle.js, picture: fx/battle_scene.js.
import { draw } from '../art/draw.js';
import { dispatch } from '../core/game.js';
import { STANCE_IDS } from '../core/ids.js';
import { createBattleScene, stanceSound } from '../fx/battle_scene.js';
import { fx } from '../fx/fx.js';
import { SKILLS } from '../data/skills.js';
import { createBattle, inputBlock, startBattle, stepBattle, TICK_MS } from '../sys/battle.js';
import { battleConfig } from '../sys/encounter.js';
import { resultView } from './result.js';
import { announce, button, h, meter, segment, svg } from '../ui/widgets.js';

const CAP = 450, MAX_TICKS = 5, COUNTDOWN = 900, GUARD_MS = 250;
/** Remembered while the page is open. */
let fast = false;
/** Skills whose explanation has stood its full time. */
const told = new Set();
/** The lesson of the first heavy shot was put off and still has to come. A battle can end before it does, and battle.end sets seenHeavyHint all the same. */
let owed = false;

/** What the end of this battle will bring, before it is applied: the rules run on a copy, and nothing is stored, saved or announced (ARCHITECTURE section 7).
 * @param {import('../core/types.js').State} state @param {import('../core/types.js').Battle} battle */
export function previewEnd(state, battle) {
  const { ok, state: after, events } = dispatch(state, { type: 'battle.end', log: battle.log });
  return ok && after ? resultView(after, events.find(e => e.type === 'encounterResolved'), battle.dropped) : undefined;
}
const goodsOnly = rows => rows.filter(r => r.id !== 'tide_coin').map(r => ({ id: r.id, qty: Math.abs(r.qty) }));

/** @type {import('../core/types.js').ScreenModule} */
export const screen = {
  id: 'screen_battle', dock: false,
  mount(root, ctx) {
    const { t, fmt: { num, name }, store, notices, router } = ctx, state = () => /** @type {import('../core/types.js').State} */ (store.getState());
    let battle = createBattle(battleConfig(state())), scene = /** @type {ReturnType<typeof createBattleScene> | null} */ (null);
    /** ready, run, hint (the first heavy shot waits for the player), wait (count down after a pause), end */
    let phase = 'ready', acc = 0, wait = 0, hinted = false, gone = false;
    /** @type {import('../core/types.js').BattleInput[]} */
    let inputs = [];
    const { enemyId, ship } = battle.config, skillIds = Object.keys(battle.cooldown), marks = [4, 4];

    const canvas = h('canvas', { 'aria-hidden': true }), clock = h('b', { class: 'num' }), notice = h('div', { class: 'bt-note' }), intent = h('div', { class: 'bt-intent' }), rest = h('i');
    const hulls = [ship.shipId, enemyId].map(id => meter({ label: `${name(id)}: ${name('hull')}`, value: 1, max: 1, text: '' }));
    const side = i => h('div', { class: 'bt-side' }, h('b', null, name([ship.shipId, enemyId][i])), hulls[i].el, i ? intent : '');
    const hint = button({ label: t('story.hint.heavy'), action: 'battle-hint', kind: 'primary', onPress: () => go() });
    const stances = segment({ label: t('battle.stance'), quiet: true, value: '', items: STANCE_IDS.map(id => ({ id, label: name(id), icon: `ico_${id}` })), onChange: chooseStance });
    const skills = skillIds.map((id, i) => {
      const { el } = button({ label: name(id), action: id, icon: `ico_${id}`, sub: t(`story.skill.${id}`), hint: String(i + 4), quiet: true, onPress: () => ask({ kind: 'skill', id }, el) }), cover = h('i'), left = h('b', { class: 'num' });
      el.append(h('span', { class: 'bt-cool', 'aria-hidden': true }, cover, left));
      return { id, el, cover, left };
    });
    [...stances.el.children].forEach((el, i) => el.append(h('kbd', { 'aria-hidden': true }, String(i + 1)), h('span', { class: 'btn-line' }, t(`story.stance.${STANCE_IDS[i]}`))));
    const away = meter({ label: t('battle.escape', { n: 0 }), value: 0, max: 100, text: '' }), awayText = h('span'), back = h('span', { class: 'bt-back' });
    const speed = button({ label: t('battle.speed_up'), action: 'speed', hint: 'F', onPress() { fast = !fast; speed.el.setAttribute('aria-pressed', String(fast)); } });
    const drop = button({ label: name('jettison'), action: 'jettison', hint: 'J', quiet: true, onPress: () => ask({ kind: 'jettison' }, drop.el) });
    speed.el.setAttribute('aria-pressed', String(fast));
    root.append(h('h1', { class: 'sr' }, `${name('enc_fight')}: ${name(enemyId)}`), h('div', { class: 'split' },
      h('div', { class: 'split-scene bt-scene' }, canvas, h('div', { class: 'bt-hud' }, side(0), clock, side(1)), notice),
      h('div', { class: 'split-panel' }, stances.el, h('div', { class: 'bt-tools' }, h('div', { class: 'bt-away' }, awayText, away.el, back), speed.el, drop.el), h('div', { class: 'bt-skills', role: 'group', 'aria-label': t('battle.skills') }, skills.map(s => s.el)))));
    stances.el.append(rest);

    const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    /** Before the start, on a frame whose buttons have no room for it: what each stance does. The buttons carry the same text for a screen reader. */
    const about = h('div', { class: 'bt-about', 'aria-hidden': true }, STANCE_IDS.map(id => h('p', null, h('b', null, name(id)), h('span', null, t(`story.stance.${id}`)))));
    let shut = 0;
    /** Something else takes the place. An explanation cut short comes back at the next use of its skill. */
    function post(...content) { clearTimeout(shut); notice.replaceChildren(...content); }
    function go() {
      if (phase !== 'run') post(); // while the battle runs only an explanation can be there, and it stays
      phase = 'run';
      about.remove();
    }
    /** What a skill does, on the water: a toast would lie over the sails on a small phone. */
    function explain(id) {
      const text = t(`story.skill.${id}`);
      post(h('p', { class: 'bt-call bt-told' }, text));
      say.push(text);
      shut = window.setTimeout(() => { told.add(id); post(); }, fx.reduced() ? 2600 : 2200);
    }
    function chooseStance(id) {
      if (phase === 'ready') { startBattle(battle, id); stanceSound(id); scene?.push([], battle); scene?.open(); go(); return; }
      if (inputBlock(battle, { kind: 'stance', id })) { stances.set({ value: battle.stance ?? '' }); return; }
      inputs.push({ kind: 'stance', id });
      go();
    }
    /** While the first heavy shot is explained only a stance counts, and the shot that breaks a heavy one. Nothing is kept for later. */
    const barred = input => (phase === 'hint' && input.id !== 'skill_golden_shot') || Boolean(inputBlock(battle, input));
    function ask(input, el) {
      if (phase === 'wait') go();
      if (barred(input)) { fx.motion(el, 'M12'); return; }
      if (phase === 'hint') go();
      inputs.push(input);
    }

    const say = /** @type {string[]} */ ([]);
    let shown = '';
    function show() {
      const { hull, hullMax, eHull, eHullMax, mode, modeLeft, stance } = battle, seen = scene?.hull() ?? { me: hull, you: eHull };
      [[seen.me, hullMax], [seen.you, eHullMax]].forEach(([value, max], i) => {
        const now = Math.round(value), text = `${num(now)}/${num(max)}`;
        if (hulls[i].el.dataset.now === text) return;
        hulls[i].el.dataset.now = text;
        hulls[i].set({ value: now, max, text, bad: now < max * 0.35 });
        const mark = Math.ceil(now / max * 4);
        if (mark && mark < marks[i]) { marks[i] = mark; say.push(`${name(i ? enemyId : ship.shipId)}: ${num(mark * 25)}%`); }
      });
      put(clock, t('battle.seconds', { n: num(Math.ceil((CAP - battle.t) / 10)) }));
      const key = mode === 'normal' || battle.outcome ? '' : mode;
      if (shown !== key) {
        shown = key;
        intent.replaceChildren(...(key ? [h('span', { class: `is-${key}` }, svg(draw.icon(key === 'charging' ? 'ico_firepower' : 'ico_crack')), t(`battle.${key}`), h('i'))] : []));
        if (key) { say.push(t(`battle.${key}`)); intent.dataset.of = String(modeLeft); }
      }
      if (key) /** @type {HTMLElement} */ (intent.querySelector('i')).style.scale = `${modeLeft / Number(intent.dataset.of)} 1`;
      for (const s of skills) {
        const left = battle.cooldown[s.id], off = barred({ kind: 'skill', id: s.id });
        if (s.el.dataset.left && left === 0 && Number(s.el.dataset.left) > 0) say.push(name(s.id));
        s.el.dataset.left = String(left);
        put(s.left, left ? num(Math.ceil(left / 10)) : '');
        s.cover.style.scale = `1 ${phase === 'hint' && off ? 1 : left / SKILLS[s.id].cd}`;
        s.el.setAttribute('aria-disabled', String(off));
      }
      const n = Math.min(100, Math.floor(battle.escape));
      put(awayText, t('battle.escape', { n: num(n) }));
      if (away.el.dataset.n !== String(n)) { away.el.dataset.n = String(n); away.set({ value: n, label: t('battle.escape', { n: num(n) }) }); }
      put(back, stance === 'stance_withdraw' && !battle.config.canJettison ? t('encounter.turn_back', { port: name(state().voyage?.fromPortId ?? '') }) : '');
      const locked = battle.stanceLock > 0 && !battle.outcome;
      stances.el.classList.toggle('is-locked', locked);
      stances.el.querySelectorAll('.choice').forEach(el => { if (locked && el.getAttribute('aria-checked') === 'false') el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled'); });
      rest.style.scale = `${battle.stanceLock / 20} 1`;
      const blocked = inputBlock(battle, { kind: 'jettison' }), why = blocked?.reason ?? (phase === 'hint' ? 'notReady' : '');
      // notReady only dims a button: the time left is on the screen already (ARCHITECTURE 8.6).
      if (drop.el.dataset.why !== why) { drop.el.dataset.why = why; drop.set({ blocked: why === 'notReady' ? null : blocked }); if (why) drop.el.setAttribute('aria-disabled', 'true'); }
      if (say.length) announce(say.splice(0).join('. '));
    }

    function ticks(dt) {
      acc += dt * (fast ? 2 : 1);
      const n = Math.min(MAX_TICKS, Math.floor(acc / TICK_MS));
      acc = n === MAX_TICKS ? 0 : acc - n * TICK_MS;
      for (let i = 0; i < n && phase === 'run'; i++) {
        const events = stepBattle(battle, inputs);
        inputs = [];
        const real = battle.outcome ? previewEnd(state(), battle) : undefined;
        scene?.push(events, battle, real && { gained: goodsOnly(real.gained), lost: goodsOnly(real.lost), leftBehind: real.leftBehind });
        for (const e of events) {
          if (e.type === 'stance') stances.set({ value: battle.stance });
          if (e.type === 'skill' && !told.has(e.id)) {
            // One pixel wide where only a screen reader gets it.
            const line = /** @type {HTMLElement} */ (skills.find(s => s.id === e.id)?.el.querySelector('.btn-line'));
            if (line.offsetWidth < 2) explain(e.id);
          }
          if (e.type === 'jettison') notices.toast(t('encounter.drop', { qty: num(e.units) }));
          if (e.type === 'mode' && e.mode === 'charging' && !hinted && !state().flags.seenHeavyHint) owed = true;
          if (e.type === 'end') { phase = 'end'; post(); root.dataset.over = ''; scene?.ended().then(finish); }
        }
        // The lesson says to withdraw, so it waits for a moment when that can be done. While the shot loads, an order given now still counts before it lands.
        if (owed && phase === 'run' && battle.mode === 'charging' && !inputBlock(battle, { kind: 'stance', id: 'stance_withdraw' })) { owed = false; hinted = true; phase = 'hint'; post(hint.el); hint.el.focus({ preventScroll: true }); }
      }
    }
    function finish() {
      if (gone) return;
      // The rules replay the log. If they ever refuse it, the fight starts again rather than ending in a dead screen.
      if (store.dispatch({ type: 'battle.end', log: battle.log }).ok) return;
      battle = createBattle(battle.config);
      delete root.dataset.over;
      begin();
    }
    function begin() {
      scene?.destroy();
      phase = 'ready';
      const { phaseId = '' } = state().voyage ?? {};
      scene = createBattleScene(canvas, { phaseId, shipId: ship.shipId, enemyId, reduced: fx.reduced, name, onReady: () => frame(0) });
      stances.set({ value: '' });
      notice.replaceChildren(h('p', { class: 'bt-call' }, h('strong', null, t('battle.start'))));
      stances.el.after(about);
      frame(0);
    }
    function frame(dt) {
      if (phase === 'wait') {
        wait -= dt;
        if (wait <= 0) go(); else put(notice.firstElementChild ?? notice, num(Math.ceil(wait / 300)));
      } else if (phase === 'run') ticks(dt);
      show();
      scene?.frame(phase === 'wait' ? 0 : dt, battle, fast ? 2 : 1);
    }
    begin();
    const stop = ctx.loop.start(frame), watch = new ResizeObserver(() => { scene?.resize(); scene?.frame(0, battle, 1); });
    watch.observe(canvas);
    // After a pause the player gets a moment to look before the shots fly again.
    const off = ctx.bus.on('overlayChanged', ({ overlayId }) => {
      if (phase !== 'run') return;
      if (overlayId) { post(); return; }
      phase = 'wait';
      wait = fx.reduced() ? 300 : COUNTDOWN;
      post(h('strong', { class: 'bt-count' }));
    });
    const hide = () => { if (document.hidden && !router.overlay() && phase === 'run') router.open('overlay_settings'); };
    document.addEventListener('visibilitychange', hide);

    // Arrows start nothing before the battle: they only move the focus.
    stances.el.addEventListener('keydown', event => {
      const all = /** @type {HTMLElement[]} */ ([...stances.el.querySelectorAll('.choice')]), by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (phase !== 'ready' || !by) return;
      event.preventDefault();
      event.stopPropagation();
      all[(all.indexOf(/** @type {HTMLElement} */ (document.activeElement)) + by + all.length) % all.length].focus();
    }, true);
    // A press in the first 250 ms belongs to the button before. Its own time counts, not when a busy page gets to it, and a click counts from its start.
    const soon = event => event.timeStamp - born < GUARD_MS;
    let early = false;
    root.addEventListener('pointerdown', event => { early = soon(event); scene?.settle(); }, true);
    root.addEventListener('click', event => {
      const ignore = early || soon(event);
      early = false;
      if (ignore) { event.preventDefault(); event.stopPropagation(); return; }
      if (phase === 'end') { event.stopPropagation(); scene?.skip(); } else scene?.settle();
      // The stance in use answers the hint too, although pressing it changes nothing. A locked one does not.
      if (phase === 'hint' && /** @type {HTMLElement} */ (event.target).closest('.choice[aria-checked="true"]')) go();
    }, true);
    const born = performance.now();
    return {
      update() {},
      focusTarget: () => /** @type {HTMLElement} */ (stances.el.children[1]),
      onKey(code, event) {
        if (!event.repeat) scene?.settle();
        if (code === 'Tab' || code === 'KeyP') return false;
        // True keeps Enter and Space from pressing the focused button.
        if (event.repeat || soon(event)) return true;
        early = false;
        if (phase === 'end') { if (['Enter', 'Space'].includes(code)) scene?.skip(); return true; }
        const at = Number(/^(?:Digit|Numpad)([1-6])$/.exec(code)?.[1] ?? 0);
        const el = at > 3 ? skills[at - 4].el : at ? stances.el.children[at - 1] : { KeyJ: drop.el, KeyF: speed.el }[code];
        if (!el) return false;
        if (el !== speed.el && getComputedStyle(el).visibility === 'hidden') return true; // before the start only the speed can be set
        /** @type {HTMLElement} */ (el).click();
        return true;
      },
      destroy() { gone = true; clearTimeout(shut); stop(); off(); watch.disconnect(); document.removeEventListener('visibilitychange', hide); scene?.destroy(); },
    };
  },
};
