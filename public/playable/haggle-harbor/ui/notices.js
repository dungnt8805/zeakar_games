// Toast, banners and the one-at-a-time queue of UX_FLOWS section 3. Stream 1.
import { QUEST_IDS, TIER_IDS } from '../core/ids.js';
import { QUESTS } from '../data/quests.js';
import { fx } from '../fx/fx.js';
import { tutorialStep } from '../sys/tutorial.js';
import { button, h, svg } from './widgets.js';
import { draw } from '../art/draw.js';

/** @typedef {{kind: 'toast' | 'banner' | 'celebrate' | 'scene' | 'tutorial', text?: string, tone?: 'good' | 'bad' | 'warn' | 'plain', event?: import('../core/types.js').GameEvent, questId?: string, scene?: string, brief?: boolean, gap?: number}} Notice brief = a banner that leaves by itself; gap = ms from its start to the start of the next one (GAME_FEEL 5.4) */
/**
 * Listens to actionRejected (toast common.action_failed) and saveFailed (banner common.save_failed, once per session, with a common.close button).
 * Opens overlay_tutorial when tutorialStep() is not null: after the queue is empty and on screenChanged.
 * The router calls play() after it has drawn the screen an action leads to; screens only use toast and banner.
 * @typedef {object} Notices
 * @property {(text: string, tone?: string) => void} toast
 * @property {(text: string, tone?: string) => void} banner
 * @property {(events: import('../core/types.js').GameEvent[]) => void} play queues planNotices(events) and runs it in order
 * @property {() => Promise<void>} idle resolves when the queue is empty
 * @property {() => void} reset forgets the queue and the banners of the last campaign; core/router.js only
 */

const SAVE_TONE = 'warn';
const tierRise = e => Math.sign(TIER_IDS.indexOf(e.tierAfter) - TIER_IDS.indexOf(e.tierBefore));

/** Trust changes of one dispatch, one per port and direction, so that several contracts give one stamp. */
function mergeTrust(events) {
  const merged = new Map();
  for (const e of events) {
    if (e.type !== 'trustChanged') continue;
    const key = `${e.portId}|${e.after > e.before}`, old = merged.get(key);
    merged.set(key, old ? { ...e, before: old.before, tierBefore: old.tierBefore } : e);
  }
  return [...merged.values()];
}

/**
 * Pure: events of one dispatch to notices, in the order of UX_FLOWS 3.1-3.3 and GAME_FEEL 5.4.
 * @param {import('../core/types.js').GameEvent[]} events
 * @param {{t: Function, fmt: import('../core/i18n.js').Format}} i18n
 * @returns {Notice[]}
 */
export function planNotices(events, { t, fmt }) {
  /** @typedef {import('../core/types.js').GameEvent} E */
  const of = type => events.filter(e => e.type === type), name = fmt.name;
  /** @type {(event: E, text: string, tone?: Notice['tone'], gap?: number) => Notice} */
  const toast = (event, text, tone = 'plain', gap = 0) => ({ kind: 'toast', text, tone, event, gap });
  /** @type {(event: E, text: string, tone: Notice['tone'], brief?: boolean) => Notice} */
  const banner = (event, text, tone, brief = false) => ({ kind: 'banner', text, tone, event, brief, gap: 500 });
  /** @type {(event: E, gap: number) => Notice} */
  const party = (event, gap) => ({ kind: 'celebrate', event, gap });
  /** @type {Notice[]} */
  const scenes = of('sceneRequested').map(({ questId, scene }, i, { length }) => ({ kind: 'scene', questId, scene, gap: i < length - 1 ? 0 : 120 }));
  // After a report every scene comes first, back to back, so that the screen never looks free and is then covered again.
  const report = scenes.some(s => s.scene === 'turnin');
  const done = of('questStateChanged').filter(e => e.state === 'done');
  // At cast-off only a new tier is worth telling, and it waits for the next port.
  const trust = mergeTrust(events).filter(e => !of('voyageStarted').length || tierRise(e)), stamp = event => party(event, tierRise(event) ? 1100 : 600);
  const missed = [...of('contractFailed'), ...of('debtOverdue')];

  return [
    ...(report ? scenes : []),
    ...of('goodsBought').map(e => toast(e, t('market.bought', { qty: fmt.num(e.qty), good: name(e.goodId) }))),
    ...of('goodsSold').map(e => toast(e, t('market.sold', { qty: fmt.num(e.qty), good: name(e.goodId), result: fmt.result(e.profit) }), e.profit > 0 ? 'good' : e.profit < 0 ? 'bad' : 'plain')),
    ...of('contractCompleted').map((e, i) => toast(e, t('guild.kept', { port: name(e.portId), trust: fmt.num(e.trustDelta) }), 'good', i < 2 ? 450 : 200)),
    ...of('questProgressed').filter(e => e.goodId).map(e => {
      const portId = QUESTS[e.questId].steps[e.stepId]?.portId ?? QUESTS[e.questId].turnInPortId;
      return toast(e, `${t('story.step.deliver', { qty: fmt.num(e.target), good: name(e.goodId), port: name(portId) })} · ${fmt.num(e.value)}/${fmt.num(e.target)}`, 'good');
    }),
    ...done.filter(e => e.rewardCoin).map(e => toast(e, t('story.reward', { n: fmt.num(e.rewardCoin) }), 'good', 350)),
    ...trust.filter(e => e.after > e.before).map(stamp),
    ...missed.map(e => banner(e, t('guild.missed', { port: name(e.portId), trust: fmt.num(Math.abs(e.trustDelta)) }), 'bad')),
    ...trust.filter(e => e.after <= e.before).map(stamp),
    ...done.map(e => banner(e, t('story.quest_done', { quest: t(`story.${e.questId}.title`) }), 'good', true)),
    ...of('portUnlocked').map(e => banner(e, t('port.opened', { port: name(e.portId) }), 'good', true)),
    ...done.filter(e => e.questId === QUEST_IDS.at(-1)).map(e => banner(e, t('story.free_trade'), 'good')),
    ...(report ? [] : scenes),
  ];
}

/** Trades of the same good within 600 ms read as one (GAME_FEEL 5.1). @returns {import('../core/types.js').GameEvent | null} */
export function mergeTrade(old, e) {
  if (old?.type !== e.type || old.goodId !== e.goodId || !['goodsBought', 'goodsSold'].includes(e.type)) return null;
  const sum = { ...e, qty: old.qty + e.qty, coinBefore: old.coinBefore };
  for (const k of ['cost', 'revenue', 'costBasis', 'profit']) if (k in e) sum[k] = old[k] + e[k];
  return sum;
}

/** A brief banner leaves after this long in sight, or with the screen once it counts as read. */
const BRIEF_MS = 6000, READ_MS = 1000;
const ICONS = { good: 'ico_ok', bad: 'ico_bad', warn: 'ico_warn' };

/** @param {import('./frame.js').Frame} frame @param {import('../core/types.js').Ctx} ctx @returns {Notices} */
export function createNotices(frame, ctx) {
  const { t, bus, router, store } = ctx;
  let queue = [], held = [], round = 0, running = false, waiting = [], skipWait = null, hurry = false;
  let toastEl = /** @type {HTMLElement | null} */ (null), toastTimer = /** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined), trade = /** @type {import('../core/types.js').GameEvent | null} */ (null), tradeAt = 0;
  let saveTold = false, savePending = false;
  /** Brief banners and how long each has been in sight. @type {Map<HTMLElement, number>} */
  const brief = new Map();

  const inCampaign = () => Boolean(store.getState()) && !['screen_title', 'screen_captain_select'].includes(router.screen());
  const atSea = () => Boolean(store.getState()?.voyage);
  const mark = tone => (ICONS[tone] ? svg(draw.icon(ICONS[tone])) : null);

  /** @param {string} text @param {string} [tone] @param {import('../core/types.js').GameEvent} [event] */
  function toast(text, tone = 'plain', event) {
    clearTimeout(toastTimer);
    const old = toastEl, el = h('p', { class: `toast is-${tone}` }, mark(tone), h('span', null, text));
    toastEl = el;
    old?.remove();
    frame.toasts.append(el);
    queueMicrotask(frame.placeToasts); // after the screen that called has finished drawing
    fx.motion(el, 'M13');
    if (event) fx.celebrate(event.type, event);
    // It may appear under a resting pointer, so the pointer neither holds it nor touches it (css: pointer-events).
    toastTimer = setTimeout(() => { el.remove(); if (toastEl === el) toastEl = null; }, fx.reduced() ? 2600 : 2200);
  }

  /** Focus that only followed a mouse press to this banner is not somebody reading it; the keyboard's is. */
  const isHeld = el => el.matches(':hover, :has(:focus-visible)');
  /** Counts only what the player can see. Leaving is no press, so it must not call moved(). */
  function watch(el) {
    let last = performance.now();
    brief.set(el, 0);
    const timer = setInterval(() => {
      const now = performance.now(), step = Math.min(now - last, 500);
      last = now;
      if (!el.isConnected) { clearInterval(timer); brief.delete(el); return; }
      if (el.hidden || document.hidden || router.overlay() !== null) return;
      // Let go after a hold, it stays one more second.
      const total = (brief.get(el) ?? 0) + step, seen = isHeld(el) ? Math.min(total, BRIEF_MS - READ_MS) : total;
      brief.set(el, seen);
      if (seen >= BRIEF_MS) el.remove();
    }, 100);
  }

  function banner(text, tone = 'plain', leaves = false) {
    const close = button({
      label: t('common.close'), action: 'close-banner', kind: 'icon', icon: 'ico_close', back: true,
      onPress() {
        const had = el.contains(document.activeElement);
        el.remove();
        if (had) { frame.arrange(); const next = /** @type {HTMLElement | null} */ (frame.notices.querySelector('.banner:not([hidden]) button')); if (next) next.focus({ preventScroll: true }); else router.focusScreen(); }
      },
    });
    const el = h('div', { class: `banner is-${tone}` }, mark(tone), h('span', { class: 'banner-text' }, text), close.el);
    const rank = { [SAVE_TONE]: 0, bad: 1 }[tone] ?? 2;
    el.dataset.rank = String(rank);
    frame.notices.insertBefore(el, [...frame.notices.children].find(e => Number(/** @type {HTMLElement} */ (e).dataset.rank ?? 9) > rank) ?? null);
    fx.motion(el, 'M17');
    if (leaves) watch(el);
  }

  /** The title says nothing about saving; the player reads it in port. */
  function tellSave() {
    if (saveTold) return;
    savePending = !inCampaign();
    if (savePending) return;
    saveTold = true;
    banner(t('common.save_failed'), SAVE_TONE);
  }

  /** @returns {Promise<void>} over after ms, or as soon as the player moves on */
  const wait = ms => new Promise(done => {
    const timer = setTimeout(done, hurry || ctx.fxOff ? 0 : fx.reduced() ? Math.min(ms, 250) : ms);
    skipWait = () => { clearTimeout(timer); done(); };
  });
  /** Scenes of a quest and new tiers are shown in port only. */
  const forPort = n => (n.kind === 'scene' && ['start', 'arrive', 'turnin'].includes(n.scene)) || (n.kind === 'celebrate' && n.event.type === 'trustChanged');

  function show(n) {
    if (n.kind === 'banner') banner(n.text, n.tone, n.brief);
    if (n.kind === 'toast') {
      const merged = performance.now() - tradeAt < 600 ? mergeTrade(trade, n.event) : null;
      if (merged) [n] = planNotices([merged], ctx);
      if (n.event.type.startsWith('goods')) { trade = n.event; tradeAt = performance.now(); }
      toast(n.text, n.tone, n.event);
    }
    if (n.kind === 'celebrate' && (!hurry || (n.event.type === 'trustChanged' && tierRise(n.event)))) fx.celebrate(n.event.type, n.event);
    return n.kind === 'scene' ? router.open('overlay_dialogue', { questId: n.questId, scene: n.scene }) : null;
  }

  function finish() {
    running = hurry = false;
    skipWait = null;
    const resolved = waiting;
    waiting = [];
    for (const done of resolved) done();
    offerTutorial();
  }

  async function run() {
    const mine = round;
    running = true;
    while (queue.length) {
      const n = queue.shift();
      if (atSea() && forPort(n)) { held.push(n); continue; }
      const scene = show(n);
      if (scene) await scene;
      if (mine !== round) return;
      if (n.gap && (queue.length || scene)) { await wait(n.gap); if (mine !== round) return; }
    }
    finish();
  }

  function offerTutorial() {
    const state = store.getState();
    if (running || !state || !inCampaign() || atSea() || tutorialStep(state, router.screen()) === null) return;
    if (!document.querySelector('[data-overlay="overlay_tutorial"]')) router.open('overlay_tutorial');
  }

  bus.on('actionRejected', () => toast(t('common.action_failed'), 'warn'));
  bus.on('saveFailed', tellSave);
  bus.on('screenChanged', () => {
    for (const [el, seen] of brief) if (seen >= READ_MS && !isHeld(el)) el.remove();
    if (savePending) tellSave();
    if (running) { hurry = true; skipWait?.(); }
    offerTutorial();
  });

  return {
    toast, banner: (text, tone) => banner(text, tone),
    play(events) {
      const plan = planNotices(events, ctx);
      if (!atSea()) { plan.unshift(...held); held = []; }
      queue.push(...plan);
      if (!running) run();
    },
    idle: () => (running ? new Promise(done => { waiting.push(done); }) : Promise.resolve()),
    reset() {
      round++;
      queue = [];
      held = [];
      running = hurry = false;
      skipWait?.();
      const told = t('common.save_failed');
      for (const el of [...frame.notices.children]) if (el.querySelector('.banner-text')?.textContent !== told) el.remove();
      for (const done of waiting.splice(0)) done();
    },
  };
}
