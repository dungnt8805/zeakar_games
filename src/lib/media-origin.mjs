/**
 * Wiki images and fonts are served from the public R2 bucket `lamian-media` on its own domain, so they never count as
 * Worker requests. Pages and data keep site paths (/media/<wiki>/…, /fonts/<wiki>/…, which are also the bucket keys);
 * the build (scripts/media-origin.mjs) and the worker (wiki pages, codes table) point them at the media origin.
 */
export const WIKI_MEDIA_ORIGIN = 'https://media.lamian.dev';

// Site-relative, or absolute on the site (og:image).
const WIKI_MEDIA_PATH = /(["'`(\s,=])(?:https:\/\/lamian\.dev)?\/((?:media|fonts)\/(?:petit-planet|gta6)\/)/g;

/**
 * @param {string} text HTML, CSS or JS
 * @param {string} [origin] e.g. https://media.lamian.dev; empty keeps site paths (local development)
 */
export function withMediaOrigin(text, origin = WIKI_MEDIA_ORIGIN) {
	return origin ? text.replace(WIKI_MEDIA_PATH, (_, before, path) => `${before}${origin}/${path}`) : text;
}
