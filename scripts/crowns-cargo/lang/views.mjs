// Every screen of the game as a prepared state: the 281 states of the stories and all other screens. For screens.browser.mjs.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** @param {string} root the folder that holds public/ and scripts/ (the rehearsal copy) @returns {Promise<{name: string, state: object, run?: string, open?: string, debt?: string, ask?: boolean}[]>} run = code in the page after the state is shown */
export async function views(root) {
  const at = file => import(pathToFileURL(path.join(root, file)).href), G = 'public/playable/crowns-cargo/';
  const { newGame } = await at(`${G}sys/game.js`), { note } = await at(`${G}sys/market.js`), { openPorts } = await at(`${G}sys/ports.js`), { buyShip } = await at(`${G}sys/ship.js`), { setOut } = await at(`${G}sys/open.js`), { watch } = await at(`${G}sys/deeds.js`);
  const { captain, states } = await at('scripts/crowns-cargo/tests/tale.states.mjs'), saga = await at(`${G}sys/saga.js`), { castOff, decide, meet } = await at(`${G}sys/voyage.js`), { heardLin } = await at(`${G}sys/folk.js`), { PORT_IDS } = await at(`${G}data/world.js`);
  const list = states().map(x => { heardLin(x.state); return { ...x, kind: 'story' }; }), add = (name, state, run = '', more = {}) => list.push({ name, state, run, ...more });
  const press = (...css) => css.map(c => `press(${JSON.stringify(c)});`).join(' '), first = more => ({ ...newGame(5), intro: true, ...more }), of = (id, more, story = {}) => captain(id, { ...saga.newTale(id), card: null, ...story }, more);
  const done = id => of(id, {}, { id: 'done', stage: 'done' });
  // chapter 1
  for (const id of ['intro', 'cargo', 'letters', 'magpie']) add(`story-${id}`, first(), `app.go('story', { id: '${id}', then() {} });`, { maybe: true });
  add('port-first', first());
  for (const door of ['tavern', 'warehouse', 'money']) add(`port-shut-${door}`, first(), press(`.sign[data-id=${door}]`));
  for (const [id, stage, where = 'seville'] of [['cargo', 'offer'], ['cargo', 'active'], ['cargo', 'report'], ['letters', 'offer'], ['letters', 'active', 'london'], ['magpie', 'offer'], ['magpie', 'active'], ['magpie', 'report']]) { const s = first({ trips: 3, met: true, coins: 900, at: where, day: 40 }); s.quest = { ...s.quest, id, stage, sold: 4 }; for (const p of openPorts(s)) note(s, p); add(`port-${id}-${stage}`, s); add(`governor-${id}-${stage}`, s, press('.sign[data-id=governor]'), {}); if (stage !== 'active') add(`governor-${id}-${stage}-main`, s, press('.sign[data-id=governor]', '[data-k=main]'), { maybe: true }); }
  { const s = first({ trips: 9, day: 90, met: true, ended: { day: 90, coins: 900, won: 2, trips: 9, profit: 500 } }); add('end1', s, "app.go('end');"); }
  add('port-poor', first({ coins: 12, trips: 4, day: 40, met: true }), press('.sign[data-id=governor]')); add('governor-work', first({ coins: 12, trips: 4, day: 40, met: true }), press('.sign[data-id=governor]', '[data-act=work]'));
  // every port, every house, for all four captains
  const cargo = { wine: { n: 9, paid: 120 }, pepper: { n: 6, paid: 300 }, copperware: { n: 4, paid: 0 } }, rich = { coins: 6200, cargo, day: 300, trips: 31, stores: { lisbon: { size: 2, goods: { glass: { n: 12, paid: 500 }, salt: { n: 8, paid: 60 } } }, havana: { size: 1, goods: {} } } };
  const job = (id, more) => ({ id, kind: 'letter', from: 'seville', to: 'lisbon', good: null, n: 0, pay: 200, last: 420, until: 330, who: 1, ...more });
  const jobs = [job('a', { kind: 'deliver', to: 'havana', good: 'wine', n: 12, pay: 420, each: 35, usual: 28, who: undefined }), job('b', { kind: 'passenger', to: 'veracruz', from: 'havana', last: 303 }), job('w', { kind: 'bounty', from: 'havana', to: 'veracruz', who: 'flett', pay: 700 }), job('c', { from: 'london', to: 'goa', who: 2 })];
  const loan = { sum: 900, owed: 1035, due: 340, raise: 68, late: false }, news = [{ id: 'x1', port: 'venice', good: 'glass', up: true, start: 290, end: 320 }, { id: 'x2', port: 'london', good: 'wine', up: false, start: 310, end: 330 }, { id: 'x3', port: 'seville', good: 'cloth', up: true, fair: true, start: 295, end: 315 }];
  for (const id of ['move', 'hale', 'dewit', 'bellini']) {
    for (const port of PORT_IDS) {
      const s = done(id); Object.assign(s, structuredClone(rich), { at: port }); for (const p of openPorts(s)) note(s, p); watch(s);
      if (port === 'nagasaki') heardLin(s);
      add(`${id}-port-${port}`, s);
      for (const house of ['governor', 'money', 'market', 'warehouse', 'tavern', 'shipyard']) if (port !== 'capetown' || ['governor', 'market', 'shipyard'].includes(house)) if (id === 'hale' || PORT_IDS.indexOf(port) % 4 === ['move', 'hale', 'dewit', 'bellini'].indexOf(id)) add(`${id}-${port}-${house}`, s, press(`.sign[data-id=${house}]`));
    }
    const s = done(id); Object.assign(s, structuredClone(rich), { at: 'lisbon', loan, news, jobs: jobs.slice(0, 3), officers: ['pilot', 'gunner'], heard: {} }); for (const p of openPorts(s)) note(s, p); watch(s, ['ines', 'thomas']); s.deeds.top = { port: 'veracruz', good: 'copperware', n: 90, coins: 12345, day: 288 }; watch(s);
    add(`${id}-busy`, s);
    for (const view of ['prices', 'affairs', 'fleet', 'deeds']) add(`${id}-ledger-${view}`, s, press('[data-id=ledger]', `.ledger [data-id=${view}]`));
    add(`${id}-loan-open`, s, press('.sign[data-id=money]')); add(`${id}-loan-late`, { ...structuredClone(s), loan: { ...loan, late: true } }, press('.sign[data-id=money]'));
    add(`${id}-store`, s, press('.sign[data-id=warehouse]')); add(`${id}-store-new`, { ...structuredClone(s), stores: {} }, press('.sign[data-id=warehouse]'));
    add(`${id}-loan-new`, { ...structuredClone(s), loan: null }, press('.sign[data-id=money]')); add(`${id}-loan-taken`, { ...structuredClone(s), loan: null }, press('.sign[data-id=money]', '[data-act=take]'));
    add(`${id}-map`, s, press('[data-do=sail]')); for (const to of ['london', 'havana', 'goa']) add(`${id}-map-${to}`, s, `app.go('map', { to: '${to}' });`);
    add(`${id}-title`, s, "app.go('title');"); add(`${id}-title-choose`, s, `app.go('title'); ${press('[data-do=fresh]')}`); add(`${id}-title-again`, s, `app.go('title'); ${press('[data-do=fresh]', '[data-do=again]')}`);
    for (const who of ['ines', 'thomas', 'annika', 'marco']) if (id === 'hale') add(`title-${who}`, s, `app.go('title'); ${press('[data-do=fresh]', `[data-do=pick][data-id=${who}]`)}`);
    if (id === 'hale') { add('settings', s, 'app.settings();'); add('settings-delete', s, `app.settings(); ${press('[data-do=delete]')}`); add('settings-title', s, `app.go('title'); app.settings();`); add('toast', s, "document.getElementById('toast').hidden = false; document.getElementById('toast').textContent = app.t('save.failed');"); }
    // jobs, market slips, yard, tavern
    const board = { ...structuredClone(s), at: 'havana', boards: { havana: { serial: 9, slots: jobs.map(j => ({ job: { ...j, from: 'havana', to: j.to === 'havana' ? 'lisbon' : j.to, id: `${j.id}2` } })) } }, jobs: [] };
    add(`${id}-board`, board, press('.sign[data-id=governor]')); if (id !== 'move') for (const j of ['a2', 'b2', 'c2', 'w2']) add(`${id}-job-${j}`, board, press('.sign[data-id=governor]', `[data-act=see][data-id=${j}]`), { maybe: true });
    for (const [what, css] of [['buy', '[data-act=buy]:not(:disabled)'], ['sell', '[data-act=sell]:not(:disabled)'], ['most', '[data-act=by]:last-child']]) add(`${id}-market-${what}`, s, press('.sign[data-id=market]', css), { maybe: true });
    for (const css of ['[data-act=buying]', '[data-act=sale]', '[data-act=rename]', '[data-act=repair]', '[data-act=guns]', '[data-act=sell]', '[data-act=hold]']) { const x = structuredClone(s); x.ships[0].hull = Math.round(x.ships[0].hull * 0.4); add(`${id}-yard-${css.slice(10, -1)}`, x, press('.sign[data-id=shipyard]', css), { maybe: true }); }
    for (const who of ['pilot', 'gunner', 'carpenter', 'purser', 'boatswain', 'sailmaker', 'guest']) add(`${id}-tavern-${who}`, { ...structuredClone(s), officers: ['pilot'] }, press('.sign[data-id=tavern]', `[data-act=who][data-id=${who}]`), { maybe: true });
    add(`${id}-tavern-round`, s, press('.sign[data-id=tavern]', '[data-act=round]'), { maybe: true });
    // at sea: the way, pirates, what came of it
    for (const [from, to] of [['lisbon', 'havana'], ['havana', 'lisbon'], ['capetown', 'goa'], ['london', 'venice']]) {
      let v = null, x = null; for (let day = 300; day < 700 && !(v?.meeting?.kind === 'pirate'); day += 3) { x = { ...structuredClone(s), at: from, trips: 31 + (day - 300) / 3 /* the dice of a voyage hang on its number, not on the day */, jobs: [], loan: null }; try { v = castOff(x, to); } catch { break; } }
      if (!v) continue;
      add(`${id}-voyage-${from}-${to}`, x, `const v = ${JSON.stringify({ ...v, meeting: null })}; app.go('voyage', { s: app.state, v, then() {} });`);
      if (v.meeting?.kind !== 'pirate') continue;
      meet(x, v); add(`${id}-meet-${from}-${to}`, structuredClone(x));
      for (const [name, outcome] of [['won', 'won'], ['lost', 'lost'], ['away', 'retreated']]) { const y = structuredClone(x); if (!decide(y, 'fight')) continue; decide(y, 'end', { outcome, sunk: outcome === 'won' ? y.sea.meeting.enemies.map(e => e.id) : [], boarded: [], fleet: y.ships.map(z => ({ id: z.id, hull: z.hull * 0.6, sails: 50, out: outcome === 'lost' })) }); add(`${id}-result-${name}-${from}`, y); if (outcome === 'lost' && y.sea?.card) for (const kind of ['ram', 'broadside', 'swarm', 'fire', 'hook']) { const z = structuredClone(y); z.sea.card.worst = { kind, n: 28 }; add(`${id}-result-lost-${from}-${kind}`, z); } }
    }
    add(`${id}-lin`, { ...structuredClone(s), at: 'nagasaki' }, "app.go('lin');", { maybe: true });
  }
  // texts that no prepared state shows by itself
  add('settings-how', done('hale'), `app.settings(); ${press('[data-do=how]')}`);
  { const s = done('move'); Object.assign(s, structuredClone(rich), { at: 'lisbon' }); for (const [key, vars] of [['gunsFit', "{ ship: app.state.ships[0].name ?? app.t('ship.name'), n: 12 }"], ['gunsBuy', "{ ship: app.t('ship.frigate').toLowerCase(), n: 12 }"]]) add(`next-${key}`, s, `const b = document.querySelector('.next span'); b.lastChild.textContent = b.lastChild.textContent.match(/^\\s*/)[0] + app.t('step.${key}', ${vars});`); }
  { const { storyOnly } = await at(`${G}sys/quests.js`), { onward } = await at(`${G}sys/voyage.js`); let both = 0, only = 0;
    for (const x of states()) for (const port of ['nagasaki', 'goa']) {
      if (both > 1 && only > 1) break; let s = structuredClone(x.state), goal = null; Object.assign(s, { at: port, day: Math.max(s.day, 300), coins: 6200, sea: null, cargo: {} }); try { s.saga && (s.saga.card = null); for (const p of openPorts(s)) note(s, p); goal = storyOnly(s)?.goal; } catch { continue; }
      if (!goal || !openPorts(s).includes('capetown')) continue;
      if (only < 2) { only++; add(`beyond-map-${only}`, structuredClone(s), "app.go('map', { to: 'capetown' });"); }
      s.cargo = { porcelain: { n: 60, paid: 4800 }, nutmeg: { n: 38, paid: 3400 } }; if (both < 2 && onward(s, null)) { both++; add(`onward-map-${both}`, s, "app.go('map', { to: 'capetown' });"); add(`onward-map-list-${both}`, s, "app.go('map');"); }
    }
    const s = done('hale'); Object.assign(s, structuredClone(rich), { at: 'nagasaki', cargo: { porcelain: { n: 60, paid: 4800 } } }); for (const p of openPorts(s)) note(s, p); add('onward-map-free', s, "app.go('map', { to: 'capetown' });"); }
  for (const [name, enemies] of [['one', [{ id: 'a', nameKey: 'foe.plum', sprite: 'sloop', level: 1 }]], ['three', [{ id: 'a', nameKey: 'foe.morning', sprite: 'brig', level: 3, manner: 'rammer' }, { id: 'b', nameKey: 'foe.asnew', sprite: 'raider', level: 3, manner: 'mender' }, { id: 'c', nameKey: 'foe.regrets', sprite: 'xebec', level: 3, manner: 'boarder' }]]]) for (const id of ['move', 'hale']) { const s = done(id); add(`${id}-battle-${name}`, s, `cc.battle(${JSON.stringify(enemies)}, 3);`, { battle: true }); }
  for (const no of ['weak', 'resolve']) add(`no-battle-${no}`, done('move'), `cc.battle([{ id: 'a', nameKey: 'foe.regrets', sprite: 'sloop', level: 1 }], 3); clearInterval(window.said); window.said = setInterval(() => { const b = document.querySelector('.cb-banner'); if (!b) return clearInterval(window.said); b.hidden = false; const [top, sub] = b.querySelectorAll('.cb-btext > *'); top.textContent = app.t('battle.no.${no}'); sub.textContent = ''; }, 40);`, { battle: true });
  return list;
}
