import EXTRA_MESSAGES from './messages.json';
import PLAYER from './player.json';
import CHROME_EXTRA from './chrome-extra.json';
export const LOCALES = ['en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko'] as const;
export type Locale = typeof LOCALES[number];
/** Locales only the GTA 6 wiki has: the site header and footer are translated, every other page stays in LOCALES. */
export const EXTRA_LOCALES = ['de', 'es', 'es-mx', 'pt-br', 'it', 'pl', 'ru', 'zh-hant'] as const;
export type ExtraLocale = typeof EXTRA_LOCALES[number];
export type ChromeLocale = Locale | ExtraLocale;
export const LANGUAGE_NAMES: Record<ChromeLocale, string> = {
  en: 'English', vi: 'Tiếng Việt', zh: '简体中文', fr: 'Français', th: 'ไทย', ja: '日本語', ko: '한국어',
  de: 'Deutsch', es: 'Español', 'es-mx': 'Español (México)', 'pt-br': 'Português (Brasil)', it: 'Italiano', pl: 'Polski', ru: 'Русский', 'zh-hant': '繁體中文',
};
export const HTML_LANG: Record<ChromeLocale, string> = {
  en: 'en', vi: 'vi', zh: 'zh-Hans', fr: 'fr', th: 'th', ja: 'ja', ko: 'ko',
  de: 'de', es: 'es', 'es-mx': 'es-MX', 'pt-br': 'pt-BR', it: 'it', pl: 'pl', ru: 'ru', 'zh-hant': 'zh-Hant',
};
export const isSiteLocale = (lang: string): lang is Locale => (LOCALES as readonly string[]).includes(lang);
/** The site locale for links to pages that only exist in LOCALES (home, catalog, arcade, policies, profile). */
export const siteLang = (lang: ChromeLocale): Locale => (isSiteLocale(lang) ? lang : 'en');
export const localizedPath = (lang: ChromeLocale, path = '/') => `${lang === 'en' ? '' : `/${lang}`}${path === '/' ? '/' : path}`;
export const localizedPolicyPath = (lang: Locale, id: string) => localizedPath(lang, `/policies/${id}/`);
export const localizedGamePath = (lang: Locale, id: string) => localizedPath(lang, `/games/${id}/`);
export const localizedArcadePath = (lang: Locale, id?: string) => localizedPath(lang, id ? `/play/${id}/` : '/play/');

export function unlocalizedPath(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);
  if (isSiteLocale(segments[0]) || (EXTRA_LOCALES as readonly string[]).includes(segments[0])) segments.shift();
  return segments.length ? `/${segments.join('/')}/` : '/';
}

export const UI_TRANSLATIONS = EXTRA_MESSAGES;

type Messages = typeof EXTRA_MESSAGES.en;
type PlayerText = typeof PLAYER.en;
export interface ChromeText {
  nav: Messages['nav'];
  footer: Messages['footer'];
  page: Messages['page'];
  theme: Messages['theme'];
  player: PlayerText;
}

/** Header/footer strings: the site's own for LOCALES, chrome-extra.json over English for EXTRA_LOCALES. */
export function chromeText(lang: ChromeLocale): ChromeText {
  if (isSiteLocale(lang)) {
    const m = UI_TRANSLATIONS[lang];
    return { nav: m.nav, footer: m.footer, page: m.page, theme: m.theme, player: PLAYER[lang] };
  }
  const en = UI_TRANSLATIONS.en;
  const x = CHROME_EXTRA[lang];
  return {
    nav: { ...en.nav, ...x.nav },
    footer: { ...en.footer, ...x.footer },
    page: { ...en.page, ...x.page },
    theme: { ...en.theme, ...x.theme },
    player: { ...PLAYER.en, ...x.player, errors: { ...PLAYER.en.errors, ...x.player.errors } },
  };
}
