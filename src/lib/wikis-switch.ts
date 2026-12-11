/**
 * Whether the GTA 6 and Petit Planet wikis are served: WIKIS=on in the environment. While they are off, src/proxy.ts
 * answers 404 for them, the site header hides the Wikis menu and /sitemap.xml lists the site pages only. The site
 * pages are prerendered, so their header reads this at build time: set WIKIS=on for `npm run build` as well as for
 * the server.
 */
export const wikisOn = () => process.env.WIKIS === 'on';
