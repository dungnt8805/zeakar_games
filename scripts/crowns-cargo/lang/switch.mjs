// Step 5: puts the seven languages into the game. Rehearse on a copy until the coordinator says that step 4 has passed. Everything fits, or nothing is written.
// node scripts/crowns-cargo/lang/switch.mjs [--game <folder>] [--tests <folder>] [--write] [--show]
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countsText, english } from './counts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), arg = name => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; }, has = name => process.argv.includes(`--${name}`);
export const LIVE = path.resolve(HERE, '../../../public/playable/crowns-cargo');
const GAME = path.resolve(arg('game') ?? LIVE), TESTS = path.resolve(arg('tests') ?? path.resolve(HERE, '../tests'));

/** The error card, before any table is there. [the ship lost her way, a part did not arrive, try again, needs JavaScript] */
const CARD = {
  en: ['The ship lost her way here.', 'A part of the game did not arrive. Your voyage is safe.', 'Try again'],
  vi: ['Con tàu lạc hướng ở đây.', 'Một phần của trò chơi chưa tải được. Chuyến đi của bạn vẫn còn nguyên.', 'Thử lại'],
  zh: ['船在这里迷失了航向。', '游戏有一部分没有加载成功。你的航程完好无损。', '重试'],
  fr: ['Le navire s’est égaré ici.', 'Une partie du jeu n’est pas arrivée. Votre voyage est à l’abri.', 'Réessayer'],
  th: ['เรือหลงทางอยู่ตรงนี้', 'โหลดเกมมาไม่ครบ แต่การเดินทางของคุณยังอยู่ครบ', 'ลองอีกครั้ง'],
  ja: ['船が航路を見失いました。', 'ゲームの一部を読み込めませんでした。航海の記録は無事です。', 'もう一度'],
  ko: ['배가 여기서 길을 잃었습니다.', '게임의 일부를 불러오지 못했습니다. 항해 기록은 안전합니다.', '다시 시도'],
};
const cards = Object.entries(CARD).map(([id, list]) => `\t${id}: ${JSON.stringify(list)},`).join('\n');

const once = {
  'index.html': [
    ['<script>\n// If a part', `<script>\n// The words of the error card in every language: it must speak even when no table arrives.\nvar CARD = {\n${cards}\n}, asked = new URLSearchParams(location.search).get('lang'), LANG = Object.prototype.hasOwnProperty.call(CARD, asked) ? asked : 'en';\ndocument.documentElement.lang = LANG === 'zh' ? 'zh-Hans' : LANG;\n// If a part`],
    ['font:700 26px Palatino,Georgia,serif;', "font:700 26px/1.45 ' + (LANG === 'en' ? 'Palatino,Georgia,' : '') + 'serif;"],
    ["'<div class=\"boot\"><p>The ship lost her way here.</p><p><small>A part of the game did not arrive. Your voyage is safe.</small></p>", "'<div class=\"boot\"><p>' + CARD[LANG][0] + '</p><p><small>' + CARD[LANG][1] + '</small></p>"],
    ['onclick="location.reload()">Try again</button></div>\';', 'onclick="location.reload()">\' + CARD[LANG][2] + \'</button></div>\';'],
  ],
  'main.js': [
    ["import words from './i18n/en.js';\nimport taleWords from './i18n/tales.en.js'; // the names of the captains stand there\nimport voiceWords from './i18n/voices.en.js';\nimport chooseWords from './i18n/captains.en.js';\n", ''],
    ["import { createText } from './core/i18n.js';", "import { createText } from './core/i18n.js';\nimport { dress, LANGS, langOf, OWN, TITLE, VOYAGE, wordsOf } from './core/lang.js';"],
    ['const table = { ...words, ...taleWords, ...voiceWords, ...chooseWords }, text = createText(table);', "const lang = langOf(location.search), [table] = await Promise.all([wordsOf(lang, TITLE), dress(lang)]).catch(error => { console.error(error); window.failed(); throw error; }), text = createText(table, LANGS[lang].locale);"],
    ["const [words] = await Promise.all([game.textsOf(captain), game.styles(), fleet()]);", "const [words] = await Promise.all([wordsOf(lang, [...VOYAGE, ...OWN[captain ?? 'ines']]), game.styles(), fleet()]);"],
    ['Object.assign(table, game.words, words);', 'Object.assign(table, words);'],
  ],
  'screens/game.js': [
    [/import battleWords[\s\S]*?import logWords from '\.\.\/i18n\/sealog\.en\.js';\n/, ''],
    [/\/\*\* The words for everything behind the title\. \*\/[\s\S]*?export const textsOf = [^\n]*\n\n/, ''],
    ['their style sheets, and the texts of each captain. Loaded', 'and their style sheets; the words come from core/lang.js. Loaded'],
  ],
  'i18n/captains.en.js': [[/export default \{\n/, "export default {\n\t// the first name alone, on the buttons\n\t'ines.first': 'Inês', 'thomas.first': 'Thomas', 'annika.first': 'Annika', 'marco.first': 'Marco',\n"]],
  'screens/title.js': [["${t(v.captain).split(' ')[0]}", '${t(`${v.captain}.first`)}']],
  'screens/tavern.js': [["t('officer.cost', { n: num(wages(s.officers)) }) + '.'", "t('officer.cost', { n: num(wages(s.officers)) }) + t('mark.end')"]],
  'screens/battle.js': [[/c\.font = `700 \$\{size\}px "Palatino Linotype"[^`]*`/, 'c.font = `700 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue(\'--serif\')}`']],
};
/** Texts that stand side by side: the space, the comma and the colon between them belong to the language. [name, pattern, new text, expected places] */
const GAP = "${t('mark.gap')}", passes = [
  ['a date with its year', /\$\{app\.date\(([^()]+)\)\} \$\{app\.year\(\1\)\}/g, '${app.full($1)}'],
  ['two sentences', /(?<=(?<!c\.n|'▼')[}`]) (?=\$\{(?:t|word)\()/g, GAP],
  ['a sentence and one in bold', /(?<=[}`]) (?=<(?:b|span) ?[^>]*>\$\{(?:t\(|eyes|done))/g, GAP],
  ['a sentence and a figure', /(?<=[}`]) (?=\$\{u\.cost)/g, GAP],
  ['the end of a sentence', /(?<=\)\}(?:<\/b>)?) (?=`)/g, GAP],
  ['a list of sentences', /(?<!p => p)\.join\(' '\)(?=\)|\}`? ?:|\}<\/p>|;\n\})/g, ".join(t('mark.gap'))"],
  ['a list of things', /\.join\(', '\)(?!\}, -20%)/g, ".join(t('mark.list'))"],
  ['a list of parts', /\.join\('\. '\)/g, ".join(t('mark.stop'))"],
  ['a name in bold and its text', /(?<=\)\}):(<\/b>) /g, "${t('mark.colon')}$1"],
  ['a name and its text', /(?<=\)\}): ?(?=\$\{|<)/g, "${t('mark.colon')}"],
  ['a good and its price, read aloud', /(?<=\$\{(?:low|app\.low\([^()]*\))\}), (?=\$\{)/g, "${t('mark.list')}"],
  ['read aloud after the name', /(?<=class="sr">)\. (?=\$\{)/g, "${t('mark.stop')}"],
  ['read aloud before a text', /(?<=\)\})\. (?=<\/span>)/g, "${t('mark.stop')}"],
  ['a remark in brackets', / \((\$\{t\([^()]*\)\})\)/g, "${t('mark.open')}$1${t('mark.close')}"],
  ['a first name', /(?<=t\(`officer\.\$\{\w+\}`\))\.split\(' '\)/g, ".split(/[ ·・]/)"],
  ['a thing after a comma', /(?<=`), (?=\$\{t\()/g, "${t('mark.list')}"],
  ['two parts', /(?<=\}|\}`\})\. (?=\$\{(?:t|a\.order|words|again|missed))/g, "${t('mark.stop')}"],
  ['the end of a sentence', /(?<=\)\})\.(?=<\/b>|`|<\/span>)/g, "${t('mark.end')}"],
  ['a bold sentence and the next', /(?<=\$\{(?:t|word)\('mark\.end'\)\}<\/b>) (?=\$|<span)/g, GAP],
  ['a sentence and a second one that depends', /(?<=\)\}) (?=\$\{(?:best|s\.officers\.length) \?)/g, GAP],
];
/** The tests that list tables themselves. A translation is no English text, and the marks between two texts are words too. */
const tests = {
  'folk.test.mjs': [
    ["import base from '../../../public/playable/crowns-cargo/i18n/en.js';", "import base from '../../../public/playable/crowns-cargo/i18n/en.js';\nimport marks from '../../../public/playable/crowns-cargo/i18n/marks.en.js';"],
    [/words = \{ (?=\.\.\.base)/, 'words = { ...marks, '],
    ['port\\.cape|ines|', 'port\\.cape|ines|ines\\.first|'],
  ],
  'tales.test.mjs': [
    ["import base from '../../../public/playable/crowns-cargo/i18n/en.js';", "import base from '../../../public/playable/crowns-cargo/i18n/en.js';\nimport marks from '../../../public/playable/crowns-cargo/i18n/marks.en.js';"],
    ['Object.assign({}, base,', 'Object.assign({}, marks, base,'],
  ],
};
const EXPECTED = JSON.parse(readFileSync(path.join(HERE, 'switch.expected.json'), 'utf8'));

const read = file => readFileSync(path.join(GAME, file), 'utf8').replaceAll('\r\n', '\n'), changed = new Map(), wrong = [], counts = {};
for (const [file, list] of Object.entries({ ...once, ...tests })) {
  if (tests[file] && !existsSync(path.join(TESTS, file))) continue;
  let text = tests[file] ? readFileSync(path.join(TESTS, file), 'utf8').replaceAll('\r\n', '\n') : read(file);
  for (const [from, to] of list) {
    const n = typeof from === 'string' ? text.split(from).length - 1 : [...text.matchAll(new RegExp(from, 'g'))].length;
    if (n !== 1) wrong.push(`${file}: found ${n} times: ${String(from).slice(0, 80)}`); else text = text.replace(from, () => to);
  }
  changed.set(file, text);
}
for (const name of readdirSync(path.join(GAME, 'screens'))) {
  const file = `screens/${name}`; let text = changed.get(file) ?? read(file), n = 0;
  if (name !== 'kit.js') for (const [what, from, to] of passes) text = text.replace(from, (...m) => { const at = m.at(-2); n++; if (has('show')) console.log(`${name} | ${what} | ${text.slice(Math.max(0, at - 50), at + m[0].length + 50).replace(/\s+/g, ' ')}`); const next = text.slice(at + m[0].length).match(/^(?:<[^>]*>)?\$\{(word|t)\(/)?.[1] ?? [...text.slice(0, at).matchAll(/\b(word|t)\(/g)].at(-1)?.[1]; return (next === 'word' ? to.replace('t(', 'word(') : to).replace('$1', m[1]); });
  else text = text.replace(passes[0][1], () => { n++; return '${app.full(day)}'; });
  if (n) { counts[name] = n; changed.set(file, text); }
}
if (has('count')) writeFileSync(path.join(HERE, 'switch.expected.json'), `${JSON.stringify(counts, null, 1)}\n`);
else for (const name of new Set([...Object.keys(counts), ...Object.keys(EXPECTED)])) if (counts[name] !== EXPECTED[name]) wrong.push(`screens/${name}: ${counts[name] ?? 0} places instead of ${EXPECTED[name] ?? 0}. Look at them with --show, then --count`);
/** The tests take their list of tables from the game itself. */
const words = `// All texts that the game itself loads: the areas of core/lang.js in their order. So a test never has a list of its own that can grow old.
import { OWN, TITLE, VOYAGE, wordsOf } from '../../../public/playable/crowns-cargo/core/lang.js';
const own = Object.values(OWN).flat();
export default await wordsOf('en', [...TITLE, ...VOYAGE, ...own]);
// Words that come later must not replace those of the title.
const early = await wordsOf('en', TITLE.filter(x => x !== 'tales')) /* folk.en.js has a later word for one of its keys */;
for (const key of Object.keys(await wordsOf('en', [...VOYAGE, ...own]))) if (Object.hasOwn(early, key)) throw new Error(\`\${key} is loaded with the title and again later\`);
`;
if (wrong.length) { console.error(wrong.join('\n')); console.error('Nothing was written.'); process.exit(1); }
if (has('write')) {
  for (const [file, text] of changed) writeFileSync(path.join(tests[file] ? TESTS : GAME, file), text);
  cpSync(path.join(HERE, 'game'), GAME, { recursive: true });
  writeFileSync(path.join(GAME, 'i18n/counts.js'), countsText(await english(GAME)));
  if (existsSync(path.join(TESTS, 'words.mjs'))) writeFileSync(path.join(TESTS, 'words.mjs'), words);
}
console.log(`${changed.size} files ${has('write') ? 'switched' : 'fit; nothing was written'}, ${Object.values(counts).reduce((a, n) => a + n, 0)} places between texts`);
