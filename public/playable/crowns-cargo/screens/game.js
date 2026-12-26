// All screens of a voyage, and their style sheets; the words come from core/lang.js. Loaded when somebody sets sail, not with the title.
import { lin } from './folk.js';
import { map } from './map.js';
import { meeting, result } from './meeting.js';
import { port } from './port.js';
import { end, story } from './story.js';
import { tale } from './tale.js';
import { storyLetPass } from './talk.js';
import { voyage } from './voyage.js';

export const SCREENS = { port, map, voyage, meeting, result, story, tale, lin, end };
export { storyLetPass };

const sheet = name => new Promise((done, fail) => {
	const href = new URL(`../css/${name}.css`, import.meta.url).href;
	if ([...document.styleSheets].some(s => s.href === href)) return done();
	const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: done, onerror: () => { l.remove(); fail(new Error(`${name}.css is missing`)); } });
	document.head.append(l);
});
export const styles = () => Promise.all(['fleet', 'places', 'tale', 'deeds'].map(sheet));
