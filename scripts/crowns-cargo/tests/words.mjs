// All texts that the game itself loads: the areas of core/lang.js in their order. So a test never has a list of its own that can grow old.
import { OWN, TITLE, VOYAGE, wordsOf } from '../../../public/playable/crowns-cargo/core/lang.js';
const own = Object.values(OWN).flat();
export default await wordsOf('en', [...TITLE, ...VOYAGE, ...own]);
// Words that come later must not replace those of the title.
const early = await wordsOf('en', TITLE.filter(x => x !== 'tales')) /* folk.en.js has a later word for one of its keys */;
for (const key of Object.keys(await wordsOf('en', [...VOYAGE, ...own]))) if (Object.hasOwn(early, key)) throw new Error(`${key} is loaded with the title and again later`);
