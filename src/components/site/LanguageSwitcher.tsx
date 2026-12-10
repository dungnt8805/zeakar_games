import { HTML_LANG, LANGUAGE_NAMES, LOCALES, chromeText, localizedPath, type ChromeLocale } from '@/site/i18n/ui';

/** path: the page's path without its language prefix; locales: languages this page exists in (default: the site's seven). */
export function LanguageSwitcher({ currentLang = 'en', path, className = '', locales = LOCALES }: { currentLang?: ChromeLocale; path: string; className?: string; locales?: readonly ChromeLocale[] }) {
	const label = chromeText(currentLang).page.language;
	return (
		<details className={`language-picker ${className}`}>
			<summary aria-label={label}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" /></svg><span>{LANGUAGE_NAMES[currentLang]}</span><svg className="picker-caret" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" /></svg></summary>
			<nav aria-label={label}>{locales.map(locale => <a key={locale} href={localizedPath(locale, path)} lang={HTML_LANG[locale]} hrefLang={HTML_LANG[locale]} aria-current={locale === currentLang ? 'page' : undefined}>{LANGUAGE_NAMES[locale]}<span aria-hidden="true">{locale === currentLang ? '✓' : ''}</span></a>)}</nav>
		</details>
	);
}
