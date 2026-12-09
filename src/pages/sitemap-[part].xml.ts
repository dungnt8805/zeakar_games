import type { APIRoute } from 'astro';
import { SITEMAPS, xmlResponse } from '../lib/sitemap';

export const getStaticPaths = () => Object.keys(SITEMAPS).map(part => ({ params: { part } }));

export const GET: APIRoute = ({ params, site }) => xmlResponse([
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...SITEMAPS[params.part!]().map(path => `  <url><loc>${new URL(path, site).href}</loc></url>`),
  '</urlset>',
]);
