// Text lookup and formatting. Pure except applyStatic. Stream 1. Rules: features/localization/design.md.
import { HTML_LANG, LANGS } from './ids.js';

/** @typedef {Record<string, string[]>} TextModule key -> texts in the order of LANGS */
/**
 * @typedef {object} Format
 * @property {string} lang
 * @property {(n: number) => string} num grouped; from 1,000,000 up compact
 * @property {(n: number) => string} full grouped, never compact, for labels
 * @property {(n: number) => string} signed with + or U+2212
 * @property {(n: number) => string} days common.days_one or common.days_other
 * @property {(profit: number) => string} result market.profit, market.loss or market.even
 * @property {(id: string) => string} name text of name.<id>
 */

/** @param {string | null} raw value of ?lang= @returns {string} one of LANGS; anything unknown gives 'en' */
export const pickLang = raw => (raw && LANGS.includes(raw) ? raw : 'en');

/** 40% longer, made of the text itself so that it wraps like real words. The untranslated title stays as it is. */
function stretch(text) {
  const source = text.replace(/\{\w+\}/g, '').trim() || 'x', extra = Math.ceil(text.length * 0.4);
  return `${text} ${source.repeat(Math.ceil(extra / source.length)).slice(0, extra)}`;
}

/**
 * @param {string} lang
 * @param {TextModule[]} modules
 * @param {{pseudo?: boolean}} [options] pseudo pads English by 40% for layout tests (TR-09)
 * @returns {{t: (key: string, vars?: object) => string, fmt: Format}} a missing key falls back to English, then to the key itself
 */
export function createI18n(lang, modules, options = {}) {
  const table = Object.assign({}, ...modules), at = Math.max(0, LANGS.indexOf(lang)), locale = HTML_LANG[lang] ?? 'en';
  const grouped = new Intl.NumberFormat(locale), compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const plural = new Intl.PluralRules(locale);
  const t = (key, vars = {}) => {
    const row = Object.hasOwn(table, key) ? table[key] : null;
    let text = row ? row[at] || row[0] : key;
    if (row && options.pseudo && key !== 'name.game_title') text = stretch(text);
    return text.replace(/\{(\w+)\}/g, (slot, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : slot));
  };
  const full = n => grouped.format(n), num = n => (Math.abs(n) >= 1e6 ? compact : grouped).format(n);
  return {
    t,
    fmt: {
      lang, num, full,
      signed: n => (n > 0 ? `+${num(n)}` : n < 0 ? `\u2212${num(-n)}` : num(0)),
      days: n => t(plural.select(n) === 'one' ? 'common.days_one' : 'common.days_other', { n: num(n) }),
      result: n => (n ? t(n > 0 ? 'market.profit' : 'market.loss', { n: num(Math.abs(n)) }) : t('market.even')),
      name: id => t(`name.${id}`),
    },
  };
}

/** Fills [data-i18n] and [data-i18n-label] below root. @param {ParentNode} root @param {(key: string) => string} t */
export function applyStatic(root, t) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.getAttribute('data-i18n') ?? '');
  for (const el of root.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.getAttribute('data-i18n-label') ?? ''));
}
