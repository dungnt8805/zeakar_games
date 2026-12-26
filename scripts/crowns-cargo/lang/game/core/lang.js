// The seven languages: which one the page asks for, and the word tables of that language. English is the source and the reserve.
import { COUNTS } from '../i18n/counts.js';

/** tag = <html lang>; locale = for Intl. The years stay 1650 everywhere: no Buddhist year, no era. */
export const LANGS = {
  en: { tag: 'en', locale: 'en-GB' }, vi: { tag: 'vi', locale: 'vi-VN' }, zh: { tag: 'zh-Hans', locale: 'zh-Hans-CN' }, fr: { tag: 'fr', locale: 'fr-FR' },
  th: { tag: 'th', locale: 'th-TH-u-ca-gregory-nu-latn' }, ja: { tag: 'ja', locale: 'ja-JP-u-ca-gregory' }, ko: { tag: 'ko', locale: 'ko-KR' },
};
/** @param {string} search the part of the address behind the "?" */
export const langOf = search => { const id = new URLSearchParams(search).get('lang'); return Object.hasOwn(LANGS, id ?? '') ? id : 'en'; };

/** The tables, i18n/<area>.<lang>.js, by the moment they are needed. A later table wins over an earlier one. */
export const TITLE = ['marks', 'main', 'tales', 'voices', 'captains'];
export const VOYAGE = ['battle-asia', 'battle', 'places', 'story2', 'folk', 'sealog', 'deeds'];
export const OWN = { ines: ['tale.move'], thomas: ['tale.hale'], annika: ['tale.dewit.turn', 'tale.dewit'], marco: ['tale.bellini'] };

/** The first table of the game is called en.js; its translations are main.<lang>.js. */
export const fileOf = (area, lang) => (area === 'main' && lang === 'en' ? 'en.js' : `${area}.${lang}.js`);
const table = async (area, lang) => (await import(`../i18n/${fileOf(area, lang)}`)).default;
/** One area. English is fetched only when the table is missing or has a gap, and then fills it: nobody ever reads a bare key. */
async function areaOf(area, lang) {
  if (lang === 'en') return table(area, 'en');
  let own = null;
  try { own = await table(area, lang); } catch (error) { console.warn(error); }
  return own && Object.keys(own).length >= COUNTS[area] ? own : { ...await table(area, 'en'), ...own };
}
/** @returns {Promise<Record<string, string>>} */
export const wordsOf = async (lang, areas) => Object.assign({}, ...await Promise.all(areas.map(area => areaOf(area, lang))));

/** Names the language to the browser, and brings its fonts and line rules. English needs none. */
export function dress(lang, url = new URL('../css/lang.css', import.meta.url).href) {
  document.documentElement.lang = LANGS[lang].tag;
  if (lang === 'en') return null;
  return new Promise(done => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url, onload: done, onerror: done })));
}
