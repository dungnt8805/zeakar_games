// The sheet for translators: every key with its English text, where it stands, who speaks to whom, and how much room it has.
// node scripts/crowns-cargo/lang/sheet.mjs <rehearsal folder> [rooms of screens.browser.mjs --rooms, English] [the same of a made-up language: the room with css/lang.css]   writes docs/games/crowns-cargo/translation/*.md, rooms.json and names.template.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { width } from './check.mjs';
import { english } from './counts.mjs';
import { EXTRA } from './names.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(process.argv[2]), GAME = path.join(ROOT, 'public/playable/crowns-cargo'), OUT = path.resolve(HERE, '../../../docs/games/crowns-cargo/translation');
if (process.argv[3]) {
  const { rooms, joined } = JSON.parse(readFileSync(process.argv[3], 'utf8')), out = {};
  const wide = process.argv[4] ? JSON.parse(readFileSync(process.argv[4], 'utf8')).rooms : {};
  for (const key of Object.keys(rooms).sort()) { const r = rooms[key], all = Object.values(wide[key]?.room ?? {}).length ? Object.values(wide[key].room) : Object.values(r.room); out[key] = { kind: r.kind, room: all.length ? Math.min(...all) : 0, views: r.views.slice(0, 2) }; }
  writeFileSync(path.join(HERE, 'rooms.json'), `${JSON.stringify(out, null, 1)}\n`); writeFileSync(path.join(HERE, 'joined.json'), `${JSON.stringify(joined, null, 1)}\n`);
}
const rooms = JSON.parse(readFileSync(path.join(HERE, 'rooms.json'), 'utf8')), joined = JSON.parse(readFileSync(path.join(HERE, 'joined.json'), 'utf8'));
const en = await english(GAME), base = Object.assign({}, ...Object.values(en)), TALE = { task2: 'estrela', pick: 'estrela', story2: 'estrela', meet2: 'estrela', move: 'move', hale: 'hale', bellini: 'bellini', dewit: 'dewit' };
const tales = Object.fromEntries(await Promise.all(['estrela', 'move', 'hale', 'bellini', 'dewit'].map(async id => [id, (await import(pathToFileURL(path.join(GAME, `data/tale.${id}.js`)).href)).default])));
const CAPTAIN = { ines: 'Inês', thomas: 'Thomas', annika: 'Annika', marco: 'Marco', move: 'Inês', hale: 'Thomas', dewit: 'Annika', bellini: 'Marco', estrela: 'Inês' };
/** Who a face is, by name in the tables. */
const who = face => { if (!face) return 'somebody'; const name = face.startsWith('governor-') ? `gov.${face.slice(9) === 'tablebay' ? 'capetown' : face.slice(9)}` : { 'merchant-veracruz': 'luisa', esperanca: 'esperanca' }[face] ?? face.split('-')[0]; return base[name] ?? CAPTAIN[name] ?? name; };
/** @returns {[string, string]} what it is and where, who speaks to whom */
function about(area, whole) {
  const [key, own] = whole.split('~'), p = key.split('.'), me = own ? CAPTAIN[own] : 'the captain', log = 'writes in the log';
  const tale = tales[TALE[p[0]]], cap = tale && CAPTAIN[tale.id];
  if (tale) {
    const q = TALE[p[0]] === 'estrela' ? [p[0] === 'story2' ? 'card' : p[0].replace('2', ''), ...p.slice(1)] : p.slice(1), beat = tale.beats[q[1]];
    if (q[0] === 'task') return q.includes('offer') || q.some(x => x.startsWith('report')) ? [`story, beat "${q[1]}", ${q.includes('offer') ? 'the request' : 'the thanks'}`, `${who(q.includes('offer') ? beat?.offerFace ?? beat?.face : beat?.face)} to ${cap}`] : [`story, beat "${q[1]}", ${q[2] === 'do' ? 'what to do' : q[2] ?? 'title'}`, 'plain words of the game'];
    if (q[0] === 'card') return [`page of the story, "${q[1]}"${q.at(-1) === 'title' ? ', title' : ['go', 'ask'].includes(q.at(-1)) ? ', button' : ''}`, `${cap} ${log}`];
    if (q[0] === 'pick') { const beat = Object.keys(tale.beats).find(b => tale.beats[b].choice?.options[q[1]] || b === q[1]); return [`choice of beat "${beat}"${q.at(-1) === 'does' ? ', what follows' : q.at(-1) === 'done' ? ', what happened then' : tale.beats[q[1]] ? ', the question' : ', the button'}`, q.at(-1) === 'done' ? `${cap} ${log}` : `about ${cap}`]; }
    if (q[0] === 'meet' || p[0] === 'meet2') return ['a meeting at sea in the story', ['way', 'wayText', 'fightText', 'turn', 'turnText', 'show', 'showText'].includes(q.at(-1)) ? 'plain words of the game' : `the other ship, told by ${cap}`];
    if (q[0] === 'end') return ['last page of the story', `the game about ${cap}`];
    if (q[0] === 'white') return ['the white places on the chart', `${cap}`];
    return ['story', cap];
  }
  if (area === 'sealog') return ['the log at sea, two lines at most', `${CAPTAIN[p[1]] ?? me} ${log}`];
  if (p[0] === 'sealog') return ['the log at sea, two lines at most', `${CAPTAIN[p[1]] ?? me} ${log}`];
  if (['log', 'log2'].includes(p[0])) return ['the log at sea, two lines at most', `the captain ${log}`];
  if (p[0] === 'say') return [`in port${base[`port.${p[1]}`] ? `, ${base[`port.${p[1]}`]}` : ''}, beside the captain's picture`, `${own ? me : 'Inês (or a captain without a line of his own)'} to the crew`];
  if (p[0] === 'hello') return ['governor\'s room', `${base[`gov.${p[1]}`] ?? 'the official'} to ${CAPTAIN[p[2]] ?? 'the captain'}`];
  if (p[0] === 'gov' && ['idle', 'after'].includes(p[1])) return ['governor\'s room', `${base[`gov.${p[2]}`] ?? 'the official'} to ${own ? me : 'the captain'}`];
  if (p[0] === 'gov' && base[`port.${p[1]}`]) return [p[2] ? 'governor\'s room, under the name' : 'governor\'s room, the name', p[2] === 'role' ? 'title of the official' : 'name'];
  if (p[0] === 'choose') return ['title, choice of a captain', p[2] === 'voice' ? `${CAPTAIN[p[1]]} to the player` : 'plain words of the game'];
  if (p[0] === 'loan' && p[1] === 'hello') return ['moneylender', 'the moneylender to the captain'];
  if (p[0] === 'rumour') return ['tavern, the talk', 'people at the tables to the captain'];
  if (p[0] === 'officer') return ['tavern, officers', p.length > 2 && /say|hello|speech|asks|line/.test(p.at(-1)) ? 'the officer to the captain' : 'plain words of the game; a speech in quotation marks is the officer\'s'];
  if (p[0] === 'who') return ['governor\'s room and port, a passenger', 'about, or by, the passenger to the captain'];
  if (p[0] === 'bay') return ['Table Bay', p.length > 1 && ['say', 'said', 'told', 'second', 'away', 'notToday'].includes(p[1]) ? '"Kate" to the captain, or the captain about it' : 'plain words of the game'];
  if (p[0] === 'lin') return ['Macau and Nagasaki, Lin Shouyi', ['offer', 'share', 'hair', 'again'].includes(p[1]) ? 'Lin Shouyi to the captain' : 'plain words of the game'];
  if (['flett', 'martis', 'kalfas'].includes(p[0])) return ['the wanted pirate', p[1] === 'hail' ? 'the pirate to the captain' : 'about the pirate'];
  if (p[0] === 'battle') return ['sea battle: read in a second', 'orders and calls; short'];
  if (p[0] === 'intel') return ['sea chart, who waits on the way', 'the look-out to Thomas'];
  if (p[0] === 'foe') return ['name of a pirate ship', 'name'];
  if (p[0] === 'port' && p[2]) return ['port, under its name', 'plain words of the game'];
  if (['port', 'ship', 'good'].includes(p[0])) return ['everywhere', 'name: the glossary for this language'];
  if (p[0] === 'low') return ['inside sentences and lists', 'name of the good as it stands in a sentence'];
  if (p[0] === 'story') return [`story of chapter 1, "${p[1]}"`, `Inês ${log}`];
  if (['deed', 'deeds'].includes(p[0])) return ['Ledger, page "Deeds"', p[2] === 'done' ? 'the captain, dry' : 'plain words of the game'];
  if (p[0] === 'news') return ['port, the note at the top', 'talk of the quay'];
  if (p.at(-1) === 'alt') return ['description of a picture, read aloud', 'for those who listen'];
  const places = { market: 'market', yard: 'shipyard', fleet: 'shipyard, our ships', sale: 'shipyard, ships for sale', led: 'Ledger', map: 'sea chart', odds: 'sea chart and meeting', meet: 'meeting at sea', result: 'after a battle or a meeting', prize: 'meeting at sea, what a prize is like', set: 'settings', title: 'title', next: 'port, the line "Next"', next2: 'port, the line "Next"', step: 'port, the line "Next"', what: 'port, inside the line "Next"', sign: 'port, the signs of the houses', door: 'port, a house that is still shut', job: 'governor\'s room, jobs', standing: 'governor\'s room, how well we are known', licence: 'governor\'s room, the Atlantic licence', ocean: 'Ledger, the way to the ocean', gov: 'governor\'s room', tavern: 'tavern', store: 'warehouse', loan: 'moneylender', debt: 'paper of a debt in a story', sheet: 'Marco\'s drawings', tale: 'story pages', task: 'governor\'s room, chapter 1', end: 'last card', end1: 'last card of chapter 1', fight: 'before a battle', sea: 'voyage', from: 'market and Ledger, where a good is made', hint: 'meeting at sea, a hint', letter: 'a letter that we carry', guest: 'tavern, somebody at the table', met: 'people met again', task2: 'story' };
  return [places[p[0]] ?? 'game', p[0] === 'letter' || p[0] === 'guest' ? 'people to the captain' : 'plain words of the game'];
}
const cell = text => text.replaceAll('|', '\\|').replaceAll('\n', ' '), used = Object.keys(joined).flatMap(k => k.split(' + '));
mkdirSync(OUT, { recursive: true });
const ORDER = ['captains', 'main', 'marks', 'tales', 'voices', 'battle', 'battle-asia', 'places', 'story2', 'folk', 'sealog', 'deeds', 'tale.move', 'tale.hale', 'tale.dewit', 'tale.dewit.turn', 'tale.bellini']; let total = 0, seen = 0; const index = [];
for (const area of ORDER) {
  const rows = Object.entries(en[area]).map(([key, text]) => {
    const [where, speaker] = about(area, key), r = rooms[key], short = r && ['button', 'sign', 'heading', 'label'].includes(r.kind) && r.room; total++; if (r) seen++;
    return `| \`${key}\` | ${cell(text)} | ${where} | ${speaker} | ${r ? `${r.kind}${short ? `, ${Math.max(r.room, Math.ceil(width(text) * 1.1))}` : ''}` : '-'}${used.includes(key) ? ', side by side' : ''} |`;
  });
  index.push([area, rows.length, Object.values(en[area]).reduce((n, x) => n + x.split(/\s+/).length, 0)]);
  writeFileSync(path.join(OUT, `${area}.md`), `# ${area}: i18n/${area}.<lang>.js\n\nEnglish: \`i18n/${area === 'main' ? 'en.js' : `${area}.en.js`}\`. Made by \`scripts/crowns-cargo/lang/sheet.mjs\`; how to read it: [README.md](README.md).\n\n| Key | English | Where | Who to whom | Kind, room |\n|---|---|---|---|---|\n${rows.join('\n')}\n`);
}
const list = (test, all = Object.entries(base)) => all.filter(([key, text]) => test(text, key)).map(([key]) => `\`${key}\``).join(', ');
const NOUN = /\{(n|coins|days|sum|back|keep|short|cost|of|left|total|have)\} (more |other )?(coins?|days?|units?|ships?|guns?|others|sheets?|letters?|voyages?|drawings?|ports?|pages?|barrels?|hands|goods|short)\b/, BEND = /\b(an?|the|your|her|our|some|this|for) \{(ship|good|low|type|what|port|name|flag|want)\}|\{(ship|type|good|low|name|flag)\}(s\b|’s)/i;
writeFileSync(path.join(OUT, 'README.md'), `# Sheet for the translators

Made by \`node scripts/crowns-cargo/lang/sheet.mjs\`: do not edit by hand. ${total} texts, ${index.reduce((n, x) => n + x[2], 0)} English words in ${index.length} tables. Read [VOICES.md](../VOICES.md) first: who the people are and how they speak.

| Table | Texts | Words |
|---|---|---|
${index.map(([a, n, w]) => `| [${a}](${a}.md) | ${n} | ${w} |`).join('\n')}

## How a table is written

\`public/playable/crowns-cargo/i18n/<table>.<lang>.js\` with \`export default { 'key': 'text', ... };\`. Every key of the English table, no other. The English table \`en.js\` is called \`main.<lang>.js\`. \`battle\` and \`battle-asia\`, \`tale.dewit\` and \`tale.dewit.turn\` are separate files and do not import each other. \`marks.<lang>.js\` is done for all six languages; it lies in \`scripts/crowns-cargo/lang/game/i18n/\` and comes into the game with the switch.

- \`{name}\`: a slot. All of them must be there, in any order. Numbers and dates arrive finished.
- \`|\`: a new paragraph. As many as in English.
- Curly quotation marks and the apostrophe ’ only; no \`<\` or \`>\`, no line breaks, no emojis.
- **Kind, room:** *button* and *sign* must fit, *heading* and *label* should. The number is the room at the narrowest of the three sizes, in halves of a letter's height: a Latin or Thai letter counts 1 (marks above and below 0), a Chinese, Japanese or Korean sign 2, a slot 4. *read aloud* is never seen. "-" was not reached by the browser test: ${total - seen} texts, mostly one of many that take turns.
- **Side by side:** the code puts this text next to another one, with a space, a comma or a colon of your language between them (\`marks.<lang>.js\`). It must stand on its own.
- \`key@one\`: an optional extra text for exactly one, if {n} is the number and your language needs it: \`'loan.owed@one': 'Nous devons {n} pièce'\`. In practice only French.
- \`days.one\` and \`days.other\`: languages without a form for one write the same twice.
- Names: \`scripts/crowns-cargo/lang/names.template.json\` lists the people and places that stand only inside sentences. Copy it to \`names.<lang>.json\` and fill it in **first**, together with \`port.*\`, \`good.*\`, \`low.*\`, \`ship.*\`, \`gov.*\`, \`foe.*\` and \`sign.*\`. The checker holds every sentence against them.
- **When the English changes:** the keys stay. \`node scripts/crowns-cargo/lang/changed.mjs start --lang <lang>\` lists every key that is new, changed, moved or removed since you got the sheet, with the old text, the new text and your translation.
- Check with \`node scripts/crowns-cargo/lang/check.mjs <lang>\`; \`--all\` also shows what is only worth a look.

## English texts that do not go over word for word

**A number and a noun.** English itself has only the plural here ("1 coins" can happen). Languages that count without a plural have no trouble; French may add \`key@one\` where the slot is {n}, or write around it: ${list(t => NOUN.test(t))}.

**An article or a possessive before a slot.** The gender of what comes is not known. Write around it ("Acheter : {ship}") : ${list(t => BEND.test(t))}.

**Names of things put into small letters by the code** (\`ship.*\` and \`yard.*\` in "Next" and "Fitted: ...", \`coins\` after a sum): the translation must also be right in small letters: ${list((t, k) => /^(ship\.(caravel|pinnace|fluyt|brigantine|frigate|galleon)|yard\.(guns|hull|hold)|coins)$/.test(k))}.

**"She" for a ship.** Do not carry it over where the language does not do it; in French the ship is *il* or *elle* by its type, so avoid the pronoun: ${list((t, k) => /^(battle|intel|yard|fleet|sale|map|result)\./.test(k) && /\b(she|her)\b/i.test(t))}.

**A number, then a good** (Ledger, "12 glassware, 8 salt"; after a battle): the code writes the number, a space and \`low.*\`. No counting word can stand between them.

**Verb first, then the good, for those who listen** (Warehouse): \`store.in\` or \`store.out\` and then \`low.*\`, in this order.

## Texts that stand side by side

${Object.entries(joined).map(([keys, text]) => `- ${keys.split(' + ').map(k => `\`${k}\``).join(' + ')}: ${cell(text)}`).join('\n')}
`);
writeFileSync(path.join(HERE, 'names.template.json'), `${JSON.stringify(Object.fromEntries(EXTRA.map(x => [x, ''])), null, 1)}\n`);
console.log(`${total} texts, ${seen} seen in the browser, ${Object.keys(joined).length} places side by side; ${OUT}`);
