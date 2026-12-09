/**
 * Mirrored wiki pages (Petit Planet, GTA 6) are stored in D1 (`lamian-wiki`), not built as files: the build makes one
 * "shell" page per wiki and locale at /<lang>/<wiki>/__shell__/, and the worker fills a copy of it for every request.
 * These markers are shared by the shell (Astro) and the worker that replaces them.
 */
export const SHELL_PATH = '__shell__';

export const SHELL = {
	title: '__WIKI_TITLE__',
	description: '__WIKI_DESCRIPTION__',
	/** Social image path, written as `/media/<wiki>/__WIKI_IMAGE__`. */
	image: '__WIKI_IMAGE__',
	/** Extra <head> tags (robots noindex for pages shown in English under another locale). */
	head: '<!--wiki:head-->',
	content: '<!--wiki:content-->',
} as const;
