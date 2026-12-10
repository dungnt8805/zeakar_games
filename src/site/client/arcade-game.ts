// A web arcade game page (ArcadeGamePage.astro's script): synced saves, leaderboard, immersive / fullscreen play.
import { AVATARS, api, cachedPlayer, startGameSync } from '../lib/player-client';

export function initArcadeGame() {
	if (!document.getElementById('play-frame')) return;

	// Synced saves: restore before the game starts, then keep uploading changes and new best scores.
	const gameFrame = document.querySelector<HTMLIFrameElement>('iframe[data-game]');
	const boardEl = document.getElementById('leaderboard');
	if (gameFrame && !gameFrame.src) {
	  const start = () => { if (!gameFrame.src) gameFrame.src = gameFrame.dataset.src!; };
	  setTimeout(start, 2500);
	  startGameSync(gameFrame.dataset.game!, () => loadBoard()).finally(start);
	}

	// Leaderboard
	const t = JSON.parse(document.getElementById('player-i18n')!.textContent!);
	let period = 'week';
	async function loadBoard() {
	  if (!boardEl) return;
	  const { game, unit, locale } = boardEl.dataset;
	  const fmt = (n: number) => `${n.toLocaleString(locale)}${unit ? ' ' + unit : ''}`;
	  const list = boardEl.querySelector('.board-list')!;
	  try {
	    const data = await api<{ entries: { me?: boolean; avatar: number; nickname: string; rank: number; score: number }[]; mine?: { rank: number; best: number } }>(`/api/leaderboard/${game}?period=${period}`);
	    list.replaceChildren(...data.entries.slice(0, 10).map((e: { me?: boolean; avatar: number; nickname: string; rank: number; score: number }) => {
	      const li = document.createElement('li');
	      li.className = e.me ? 'is-me' : '';
	      const name = document.createElement('span');
	      name.className = 'name';
	      name.textContent = `${AVATARS[e.avatar] ?? '🙂'} ${e.nickname}`;
	      li.append(Object.assign(document.createElement('span'), { className: 'pos', textContent: `#${e.rank}` }), name, Object.assign(document.createElement('span'), { className: 'pts', textContent: fmt(e.score) }));
	      return li;
	    }));
	    boardEl.querySelector<HTMLElement>('.board-empty')!.hidden = data.entries.length > 0;
	    boardEl.querySelector('.board-mine')!.textContent = data.mine ? t.yourRank.replace('{rank}', data.mine.rank.toLocaleString(locale)).replace('{score}', fmt(data.mine.best)) : '';
	  } catch { list.replaceChildren(); }
	  boardEl.querySelector<HTMLElement>('.board-signin')!.hidden = !!cachedPlayer();
	}
	if (boardEl) {
	  boardEl.querySelectorAll<HTMLButtonElement>('[data-period]').forEach(b => b.addEventListener('click', () => {
	    period = b.dataset.period!;
	    boardEl.querySelectorAll('[data-period]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
	    loadBoard();
	  }));
	  boardEl.querySelector('.board-signin')!.addEventListener('click', () => (window as Window & { lamianOpenAuth?: (step: string) => void }).lamianOpenAuth?.('login'));
	  loadBoard();
	}
	// Signing in on this page: pull the account's save into the running game and send any guest best score.
	window.addEventListener('lamian:player', event => {
	  if (!(event as CustomEvent).detail || !gameFrame) return loadBoard();
	  startGameSync(gameFrame.dataset.game!, () => loadBoard()).then(() => { gameFrame.src = gameFrame.dataset.src!; loadBoard(); });
	});

	const frame = document.querySelector<HTMLElement>('#play-frame');
	const enter = document.querySelector<HTMLButtonElement>('#play-fullscreen');
	const exit = document.querySelector<HTMLButtonElement>('#play-exit');
	const iframe = frame?.querySelector('iframe');

	if (frame && enter && exit && iframe) {
	  // CSS "immersive" mode works everywhere, including iPhone Safari where element fullscreen is unavailable.
	  const setImmersive = (on: boolean) => {
	    if (frame.classList.contains('is-immersive') === on) return;
	    frame.classList.toggle('is-immersive', on);
	    document.documentElement.classList.toggle('play-locked', on);
	    (on ? iframe : enter).focus({ preventScroll: true });
	  };
	  // Portrait-only games: on phones, go truly fullscreen and lock the screen upright where the browser allows it (Android).
	  // iOS cannot lock orientation, so the rotate hint in CSS covers that case.
	  const lockPortrait = async () => {
	    if (!('portrait' in frame.dataset) || !matchMedia('(pointer: coarse)').matches) return;
	    try {
	      await document.documentElement.requestFullscreen?.();
	      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('portrait');
	    } catch {}
	  };
	  enter.addEventListener('click', () => { setImmersive(true); lockPortrait(); });
	  exit.addEventListener('click', () => {
	    setImmersive(false);
	    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	  });
	  // Leaving real fullscreen (Android back button) also leaves immersive mode.
	  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setImmersive(false); });
	  document.addEventListener('keydown', event => { if (event.key === 'Escape') setImmersive(false); });
	  // Keys typed inside a same-origin game never reach this document, so listen there too.
	  const forwardEscape = () => {
	    try { iframe.contentDocument?.addEventListener('keydown', event => { if (event.key === 'Escape') setImmersive(false); }); } catch {}
	  };
	  iframe.addEventListener('load', forwardEscape);
	  if (iframe.contentDocument?.readyState === 'complete') forwardEscape();
	}
}
