import { chromeText, type ChromeLocale } from '@/site/i18n/ui';

// "auto" follows the device (prefers-color-scheme); the rest match [data-theme] blocks in global.css.
const OPTIONS = ['auto', 'dark', 'light', 'gold', 'honey', 'sunflower'] as const;

export function ThemeSwitcher({ currentLang = 'en', className = '' }: { currentLang?: ChromeLocale; className?: string }) {
	const t = chromeText(currentLang).theme;
	return (
		<details className={`theme-picker ${className}`} data-label={t.label}>
			<summary aria-label={`${t.label}: ${t.auto}`}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" /></svg><span className="theme-picker-current">{t.auto}</span><svg className="picker-caret" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" /></svg></summary>
			<div role="group" aria-label={t.label}>{OPTIONS.map(option => <button key={option} type="button" data-theme-option={option} data-name={t[option]} aria-pressed={option === 'auto' ? 'true' : 'false'}><span><span className="theme-swatch" data-swatch={option} aria-hidden="true"></span>{t[option]}</span><span className="theme-check" aria-hidden="true">{option === 'auto' ? '✓' : ''}</span></button>)}</div>
		</details>
	);
}
