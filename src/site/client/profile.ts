// The player profile page (ProfilePage.astro's script): bests, saves, edit, sign out, delete.
import { AVATARS, api, loadProfile, setCachedPlayer, signOut, type PlayerProfile } from '../lib/player-client';

export function initProfile() {
	if (!document.getElementById('profile-data')) return;

	const t = JSON.parse(document.getElementById('player-i18n')!.textContent!);
	const { games, locale, home } = JSON.parse(document.getElementById('profile-data')!.textContent!);
	const $ = (id: string) => document.getElementById(id)!;
	const date = (ms: number) => new Date(ms).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
	const num = (n: number) => n.toLocaleString(locale);
	let current: PlayerProfile | null = null;

	const li = (html: string) => Object.assign(document.createElement('li'), { innerHTML: html });
	const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

	function render(profile: PlayerProfile | null) {
	  current = profile;
	  $('guest').hidden = !!profile;
	  $('member').hidden = !profile;
	  if (!profile) return;
	  const { player } = profile;
	  $('avatar').textContent = AVATARS[player.avatar] ?? '🙂';
	  $('nickname').textContent = player.nickname;
	  $('since').textContent = `${t.memberSince.replace('{date}', date(player.createdAt))} · ${player.email}`;

	  const bests = profile.bests.filter(b => games[b.game]).sort((a, b) => a.rank - b.rank || b.last - a.last);
	  $('bests').replaceChildren(...bests.map(b => {
	    const g = games[b.game];
	    return li(`<a href="${g.href}" class="best"><img src="${g.cover}" alt="" width="64" height="34" loading="lazy" /><span class="grow"><strong>${esc(g.title)}</strong><small>${t.plays}: ${num(b.plays)}</small></span><span class="score">${num(b.best)}${g.unit ? ' ' + g.unit : ''}</span><span class="rank">#${num(b.rank)}</span></a>`);
	  }));
	  $('no-bests').hidden = bests.length > 0;

	  const saves = profile.games.filter(s => games[s.game]);
	  $('saves').replaceChildren(...saves.map(s => {
	    const g = games[s.game];
	    return li(`<a href="${g.href}" class="tile"><img src="${g.cover}" alt="" loading="lazy" /><strong>${esc(g.title)}</strong><small>${t.lastSaved.replace('{date}', date(s.updatedAt))}</small></a>`);
	  }));
	  $('no-saves').hidden = saves.length > 0;
	}

	loadProfile().then(render).catch(() => render(null));
	window.addEventListener('lamian:player', event => {
	  if (!(event as CustomEvent).detail) render(null);
	  else if (!current) loadProfile().then(render);
	});

	document.querySelectorAll<HTMLButtonElement>('[data-auth]').forEach(b => b.addEventListener('click', () => (window as Window & { lamianOpenAuth?: (step: string) => void }).lamianOpenAuth?.(b.dataset.auth!)));
	$('sign-out').addEventListener('click', async () => { await signOut(); location.href = home; });

	// Edit nickname and avatar
	const edit = $('edit') as HTMLFormElement;
	let chosen = 0;
	const avatars = $('avatars');
	avatars.replaceChildren(...AVATARS.map((a, i) => {
	  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: a, className: 'avatar-choice' });
	  b.setAttribute('aria-label', `${t.avatar} ${i + 1}`);
	  b.addEventListener('click', () => { chosen = i; avatars.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); });
	  return b;
	}));
	$('edit-open').addEventListener('click', () => {
	  if (!current) return;
	  chosen = current.player.avatar;
	  (edit.elements.namedItem('nickname') as HTMLInputElement).value = current.player.nickname;
	  avatars.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-pressed', String(j === chosen)));
	  edit.hidden = false;
	  (edit.elements.namedItem('nickname') as HTMLInputElement).focus();
	});
	$('edit-cancel').addEventListener('click', () => { edit.hidden = true; });
	edit.addEventListener('submit', async event => {
	  event.preventDefault();
	  try {
	    const profile = await api<PlayerProfile>('/api/me', { method: 'PATCH', body: { nickname: (edit.elements.namedItem('nickname') as HTMLInputElement).value, avatar: chosen } });
	    setCachedPlayer(profile.player);
	    render(profile);
	    edit.hidden = true;
	    $('edit-error').textContent = '';
	  } catch (err) {
	    $('edit-error').textContent = t.errors[(err as Error).message] ?? t.errors.server;
	  }
	});

	$('delete').addEventListener('submit', async event => {
	  event.preventDefault();
	  const password = ((event.target as HTMLFormElement).elements.namedItem('password') as HTMLInputElement).value;
	  try {
	    await api('/api/me', { method: 'DELETE', body: { password } });
	    setCachedPlayer(null);
	    location.href = home;
	  } catch (err) {
	    $('delete-error').textContent = t.errors[(err as Error).message] ?? t.errors.server;
	  }
	});
}
