// The header player button and the sign-in / sign-up / verify / reset dialog (PlayerAccount.astro's script).
import { AVATARS, api, cachedPlayer, loadProfile, setCachedPlayer, type PlayerProfile } from '../lib/player-client';

export function initPlayerAccount() {
if (!document.getElementById('player-btn') || !document.getElementById('auth-dialog')) return;

type Step = 'login' | 'signup' | 'verify' | 'forgot' | 'reset';
const t = JSON.parse(document.getElementById('player-i18n')!.textContent!);
const $ = (id: string) => document.getElementById(id)!;
const button = $('player-btn') as HTMLAnchorElement;
const dialog = $('auth-dialog') as HTMLDialogElement;
const form = $('auth-form') as HTMLFormElement;
const message = $('auth-error');
const submit = $('auth-submit') as HTMLButtonElement;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

const render = (player: PlayerProfile['player'] | null) => {
  button.toggleAttribute('data-signed-out', !player);
  button.querySelector('.player-avatar')!.textContent = player ? AVATARS[player.avatar] ?? '🙂' : '👤';
  button.querySelector('.player-name')!.textContent = player ? player.nickname : t.signIn;
  button.title = player ? t.accountFor.replace('{name}', player.nickname) : t.signIn;
};
render(cachedPlayer());
window.addEventListener('lamian:player', event => render((event as CustomEvent).detail));
// Refresh quietly so a session that expired elsewhere shows as signed out.
if (cachedPlayer()) loadProfile().catch(() => {});

interface StepView { badge: string; title: string; text: string; submit: string; fields: string[]; links: string[]; tabs?: boolean }
const STEPS: Record<Step, StepView> = {
  login: { badge: '🎮', title: t.signInTitle, text: t.signInText, submit: t.signIn, fields: ['email', 'password'], links: ['forgot'], tabs: true },
  signup: { badge: '🎮', title: t.signUpTitle, text: t.signInText, submit: t.createAccount, fields: ['email', 'password', 'nickname'], links: [], tabs: true },
  verify: { badge: '📬', title: t.verifyTitle, text: t.verifyText, submit: t.verify, fields: ['code'], links: ['resend', 'back'] },
  forgot: { badge: '🔑', title: t.resetTitle, text: t.resetText, submit: t.sendCode, fields: ['email'], links: ['back'] },
  reset: { badge: '🔑', title: t.resetTitle, text: t.verifyText, submit: t.setPassword, fields: ['code', 'password'], links: ['resend', 'back'] },
};
let step: Step = 'login';
let backTo: Step = 'login';

const say = (text: string, kind: 'error' | 'info' = 'error') => {
  message.textContent = text;
  message.hidden = !text;
  message.dataset.kind = kind;
};

const show = (next: Step) => {
  if (next === 'login' || next === 'signup') backTo = next;
  step = next;
  const s = STEPS[next];
  dialog.dataset.step = next;
  $('auth-badge').textContent = s.badge;
  $('auth-title').textContent = s.title;
  // The email goes in as text, so a strange address can't inject markup.
  const [before, after = ''] = s.text.split('{email}');
  $('auth-text').replaceChildren(before, ...(s.text.includes('{email}') ? [Object.assign(document.createElement('strong'), { textContent: field('email').value }), after] : []));
  $('auth-submit-label').textContent = s.submit;
  $('auth-tabs').hidden = !s.tabs;
  $('auth-perks').hidden = next !== 'signup';
  $('auth-note').hidden = next !== 'login';
  $('auth-text').hidden = next === 'signup';
  $('auth-tabs').querySelectorAll<HTMLElement>('[data-tab]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.tab === next)));
  form.querySelectorAll<HTMLElement>('[data-field]').forEach(el => { el.hidden = !s.fields.includes(el.dataset.field!); });
  form.querySelectorAll<HTMLElement>('[data-go]').forEach(el => { el.hidden = !s.links.includes(el.dataset.go!); });
  $('password-label').textContent = next === 'reset' ? t.newPassword : t.password;
  field('password').placeholder = next === 'login' ? '' : field('password').dataset.hint!;
  field('password').autocomplete = next === 'login' ? 'current-password' : 'new-password';
  if (next === 'verify' || next === 'reset') field('code').value = '';
  say('');
  // Focus the first empty field (e.g. the password when the email is already filled in).
  const inputs = [...form.querySelectorAll<HTMLInputElement>('[data-field]:not([hidden]) input')];
  requestAnimationFrame(() => (inputs.find(input => !input.value) ?? inputs[0])?.focus());
};

function openAuth(next: Step = 'login') {
  show(next);
  if (!dialog.open) dialog.showModal();
}
(window as Window & { lamianOpenAuth?: typeof openAuth }).lamianOpenAuth = openAuth;

button.addEventListener('click', event => {
  if (cachedPlayer()) return; // signed in: the link goes to the profile page
  event.preventDefault();
  openAuth('login');
});
// Clicking the dimmed backdrop closes the dialog.
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
$('auth-tabs').querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(tab => tab.addEventListener('click', () => show(tab.dataset.tab as Step)));

const peek = $('peek');
peek.addEventListener('click', () => {
  const showing = field('password').type === 'text';
  field('password').type = showing ? 'password' : 'text';
  peek.setAttribute('aria-pressed', String(!showing));
  peek.setAttribute('aria-label', showing ? t.showPassword : t.hidePassword);
});
field('code').addEventListener('input', () => {
  field('code').value = field('code').value.replace(/\D/g, '').slice(0, 6);
  if (field('code').value.length === 6 && step === 'verify') form.requestSubmit();
});

const signedIn = (profile: PlayerProfile) => {
  setCachedPlayer(profile.player);
  dialog.close();
  form.reset();
};

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const email = field('email').value.trim();
  const password = field('password').value;
  const code = field('code').value.trim();
  submit.disabled = true;
  submit.classList.add('is-busy');
  say('');
  try {
    if (step === 'login') signedIn(await api('/api/auth/login', { body: { email, password } }));
    else if (step === 'signup') { await api('/api/auth/signup', { body: { email, password, nickname: field('nickname').value.trim() } }); show('verify'); }
    else if (step === 'verify') signedIn(await api('/api/auth/verify', { body: { email, code } }));
    else if (step === 'forgot') { await api('/api/auth/forgot', { body: { email } }); show('reset'); }
    else if (step === 'reset') signedIn(await api('/api/auth/reset', { body: { email, code, password } }));
  } catch (err) {
    const codeName = (err as Error).message;
    if (codeName === 'unverified') { show('verify'); say(t.errors.unverified, 'info'); }
    else say(t.errors[codeName] ?? t.errors.server);
  } finally {
    submit.disabled = false;
    submit.classList.remove('is-busy');
  }
});

form.querySelectorAll<HTMLButtonElement>('[data-go]').forEach(link => link.addEventListener('click', async () => {
  const go = link.dataset.go!;
  if (go === 'back') return show(backTo);
  if (go !== 'resend') return show(go as Step);
  try {
    await api('/api/auth/resend', { body: { email: field('email').value.trim(), purpose: step === 'reset' ? 'reset' : 'verify' } });
    say(t.resent, 'info');
  } catch (err) {
    say(t.errors[(err as Error).message] ?? t.errors.server);
  }
}));

}
