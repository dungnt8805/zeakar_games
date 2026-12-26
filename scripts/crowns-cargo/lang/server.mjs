// Serves a rehearsed game for the checks. pseudo = tables of `lang` that do not exist are made up (pseudo.mjs); marks = every text carries its key in signs that nobody sees, so that a page can be asked which text stands where.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { countsText, english } from './counts.mjs';
import { pseudoTable } from './pseudo.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
/** key number n between two signs: \u200c, 12 bits of \u2060 and \ufeff, text, \u200d. A text with | is marked in every part. */
const MARKS = `const KEYS = globalThis.KEYS = [], NUMBER = new Map(), sign = (key, text) => { let n = NUMBER.get(key); if (n === undefined) { n = KEYS.push(key) - 1; NUMBER.set(key, n); } const bits = n.toString(2).padStart(12, '0').replaceAll('0', '\\u2060').replaceAll('1', '\\ufeff'); return text.split('|').map(part => '\\u200c' + bits + part + '\\u200d').join('|'); };`;
export async function serve(game, { pseudo = false, marks = false, break: broken = null } = {}) {
  const tables = await english(game), seen = [];
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://x'), send = (type, body, code = 200) => { response.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); response.end(body); };
    const file = path.join(game, decodeURIComponent(pathname).replace(/\/$/, '/index.html')), name = path.basename(file); seen.push(pathname);
    if (broken?.test(pathname)) return send('text/plain', 'broken by the test', 404);
    const [, area, lang] = name.match(/^(.+)\.(vi|zh|fr|th|ja|ko)\.js$/) ?? [];
    if (pseudo && area && !existsSync(file) && tables[area]) return send(TYPES['.js'], `export default ${JSON.stringify(pseudoTable(tables[area], lang))};`);
    if (!file.startsWith(game) || !existsSync(file) || !statSync(file).isFile()) return send('text/plain', 'not found', 404);
    let body = readFileSync(file);
    if (marks && pathname.endsWith('/core/i18n.js')) { const text = body.toString(), from = "return (Object.hasOwn(table, k) ? table[k] : k).replace("; if (!text.includes(from)) throw new Error('core/i18n.js looks different: is this the game after the switch?'); body = `${MARKS}\n${text.replace(from, "return (k.startsWith('mark.') ? table[k] ?? k : sign(k, Object.hasOwn(table, k) ? table[k] : k)).replace(")}`; }
    send(TYPES[path.extname(file)] ?? 'application/octet-stream', body);
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, seen, tables, close() { server.closeAllConnections(); server.close(); } };
}
