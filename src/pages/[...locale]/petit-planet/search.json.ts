import type { APIRoute } from 'astro';
import { LOCALES, type Locale } from '../../../i18n/ui';
import { ppPages } from '../../../lib/petit-planet';

/** Title index for the wiki home search box: [{ p: path, t: title }]. */
export function getStaticPaths() {
  return LOCALES.map(lang => ({ params: { locale: lang === 'en' ? undefined : lang }, props: { lang } }));
}

export const GET: APIRoute = ({ props }) => {
  const lang = (props as { lang: Locale }).lang;
  const english = ppPages('en');
  const own = ppPages(lang);
  const hits = Object.keys(english).filter(Boolean).map(p => ({ p, t: (own[p] ?? english[p]).h1 }));
  return new Response(JSON.stringify(hits), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
