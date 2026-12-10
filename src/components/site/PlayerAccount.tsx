import { chromeText, localizedPath, siteLang, type ChromeLocale } from '@/site/i18n/ui';

/** Header player button plus the sign-in / sign-up / verify / reset dialog (behaviour: site/client/player-account.ts). */
export function PlayerAccount({ lang }: { lang: ChromeLocale }) {
	const p = chromeText(lang).player;
	return (
		<>
			<a href={localizedPath(siteLang(lang), '/profile/')} className="player-btn" id="player-btn" data-signed-out="">
				<span className="player-avatar" aria-hidden="true">👤</span>
				<span className="player-name">{p.signIn}</span>
			</a>

			<dialog id="auth-dialog" className="auth-dialog" aria-labelledby="auth-title">
				<div className="auth-card">
					<form method="dialog" className="auth-close"><button aria-label={p.close}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button></form>

					<header className="auth-head">
						<span className="auth-badge" id="auth-badge" aria-hidden="true">🎮</span>
						<h2 id="auth-title"></h2>
						<p id="auth-text" className="auth-text"></p>
					</header>

					<div className="auth-tabs" role="tablist" id="auth-tabs">
						<button type="button" role="tab" data-tab="login">{p.signIn}</button>
						<button type="button" role="tab" data-tab="signup">{p.createAccount}</button>
					</div>

					<ul className="auth-perks" id="auth-perks">
						<li><span aria-hidden="true">☁️</span>{p.benefitSync}</li>
						<li><span aria-hidden="true">🏆</span>{p.benefitRank}</li>
						<li><span aria-hidden="true">✨</span>{p.benefitProfile}</li>
					</ul>

					<form id="auth-form" className="auth-form" noValidate>
						<label className="field" data-field="email">
							<span className="field-label">{p.email}</span>
							<span className="field-box">
								<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7l8 6 8-6" /></svg>
								<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder={p.emailPlaceholder} />
							</span>
						</label>

						<label className="field" data-field="code">
							<span className="field-label">{p.code}</span>
							<input className="code-input" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="••••••" />
							<small className="field-hint">{p.checkSpam}</small>
						</label>

						<label className="field" data-field="password">
							<span className="field-label" id="password-label">{p.password}</span>
							<span className="field-box">
								<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
								<input name="password" type="password" autoComplete="current-password" minLength={8} maxLength={200} data-hint={p.passwordHint} />
								<button type="button" className="peek" id="peek" aria-label={p.showPassword} aria-pressed="false">
									<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
								</button>
							</span>
						</label>

						<label className="field" data-field="nickname">
							<span className="field-label">{p.nickname} <em>· {p.optional}</em></span>
							<span className="field-box">
								<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
								<input name="nickname" autoComplete="nickname" maxLength={20} />
							</span>
						</label>

						<button type="button" className="link-btn forgot" data-go="forgot">{p.forgot}</button>

						<p id="auth-error" className="auth-msg" role="alert" hidden></p>

						<button type="submit" className="auth-submit" id="auth-submit"><span className="spinner" aria-hidden="true"></span><span id="auth-submit-label"></span></button>

						<div className="auth-foot">
							<button type="button" className="link-btn" data-go="resend">{p.resend}</button>
							<button type="button" className="link-btn" data-go="back">← {p.back}</button>
						</div>
					</form>

					<p className="auth-note" id="auth-note">{p.guestNote}</p>
				</div>
			</dialog>

			<script type="application/json" id="player-i18n" dangerouslySetInnerHTML={{ __html: JSON.stringify(p).replace(/</g, '\\u003c') }} />
		</>
	);
}
