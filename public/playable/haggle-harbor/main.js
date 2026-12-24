// Browser entry: flags, language, storage, store, router, frame, first screen. Stream 1.
// Order and error handling: tech/ARCHITECTURE.md section 8. Nothing runs when there is no document.
import { createBus } from './core/bus.js';
import { installDebug, openView, parseFlags } from './core/debug.js';
import { applyStatic, createI18n, pickLang } from './core/i18n.js';
import { HTML_LANG } from './core/ids.js';
import { bindKeys } from './core/keys.js';
import { createLoop } from './core/loop.js';
import { createRouter } from './core/router.js';
import { createStorage, memoryBackend } from './core/storage.js';
import { createSettings, createStore, newSeed } from './core/store.js';
import { audio } from './fx/audio.js';
import { startDirector } from './fx/director.js';
import { fx } from './fx/fx.js';
import { TEXT } from './i18n/index.js';
import { OVERLAYS, SCREENS } from './screens/index.js';
import { createFrame } from './ui/frame.js';
import { createNotices } from './ui/notices.js';
import { initWidgets } from './ui/widgets.js';

/** @param {Document} doc @returns {Promise<void>} resolves when screen_title is ready for input */
export async function boot(doc) {
  const { search } = location, flags = parseFlags(search), root = /** @type {HTMLElement} */ (doc.getElementById('game'));
  // Debug keeps everything in memory, so it can never touch a real save or a synced best score.
  const memory = flags.debug ? memoryBackend() : null, storage = createStorage(() => memory ?? window.localStorage);
  const bus = createBus(error => console.error(error)), settings = createSettings({ storage, bus });
  const lang = pickLang(new URLSearchParams(search).get('lang')), { t, fmt } = createI18n(lang, Object.values(TEXT), { pseudo: flags.pseudo });
  doc.documentElement.lang = HTML_LANG[lang];
  applyStatic(doc, t);

  const store = createStore({ storage, bus });
  /** @type {import('./ui/frame.js').Frame} */
  let frame;
  // router, loop and notices need ctx themselves, so they join it one by one below.
  const ctx = /** @type {import('./core/types.js').Ctx} */ (/** @type {unknown} */ ({ store, bus, t, fmt, settings: settings.get, setSettings: settings.set, newSeed: () => flags.seed ?? newSeed(), fxOff: flags.fxOff }));
  ctx.router = createRouter({ root, screens: { ...SCREENS, ...OVERLAYS }, ctx: () => ctx, frame: () => frame });
  ctx.loop = createLoop(ctx.router.paused);
  initWidgets(ctx);
  frame = createFrame(root, ctx);
  ctx.notices = createNotices(frame, ctx);

  audio.init(settings.get, { log: flags.debug });
  fx.init(settings.get, { off: flags.fxOff });
  startDirector(ctx);

  // CSS motion follows the same rule as fx: off with fx=0, else the player's choice, or the system while untouched.
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const flag = () => {
    const { reducedMotion, shortcuts } = settings.get();
    doc.documentElement.toggleAttribute('data-still', flags.fxOff || (reducedMotion ?? system.matches));
    doc.documentElement.toggleAttribute('data-no-shortcuts', !shortcuts);
  };
  flag();
  system.addEventListener('change', flag);
  bus.on('settingsChanged', flag);
  bus.on('overlayChanged', ctx.loop.wake);
  doc.addEventListener('visibilitychange', ctx.loop.wake);
  bus.on('actionRejected', ctx.router.refresh);
  store.subscribe(ctx.router.sync);
  bindKeys(ctx);

  ctx.router.go('screen_title');
  doc.getElementById('boot')?.remove(); // from here on the error block of index.html stays silent
  if (flags.debug) { installDebug(ctx, Promise.resolve()); openView(ctx, search); }
}

if (typeof document !== 'undefined') boot(document);
