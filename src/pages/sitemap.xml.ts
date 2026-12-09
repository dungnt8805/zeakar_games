import type { APIRoute } from 'astro';
import { SITEMAPS, xmlResponse } from '../lib/sitemap';

export const GET: APIRoute = ({ site }) => xmlResponse([
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...Object.keys(SITEMAPS).map(part => `  <sitemap><loc>${new URL(`/sitemap-${part}.xml`, site).href}</loc></sitemap>`),
  '</sitemapindex>',
]);
