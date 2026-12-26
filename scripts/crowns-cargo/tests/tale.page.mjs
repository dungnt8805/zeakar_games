// A page with every prepared state of all stories, on the switched game with a stand-in for the East. Nothing of the game's files is changed.
// node scripts/crowns-cargo/tests/tale.page.mjs [port]   then open the address that it prints
import { existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

await import('./tale.swap.mjs');
const { states } = await import('./tale.states.mjs'), { GAME } = await import('./tale.switch.mjs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
/** Runs in the page: shows a prepared state. The save of the player is not touched (debug=1). */
const SHOW = `<script type="module">
	window.show = async x => { const a = window.cc.app, wait = ms => new Promise(done => setTimeout(done, ms)); a.last = {}; a.state = structuredClone(x.state); a.resume(); if (x.open) document.querySelector('.sign[data-id=' + x.open + ']').click(); if (x.debt) document.querySelector('[data-act=debt][data-key=' + x.debt + ']').click(); if (x.ask) { a.go('tale'); document.querySelector('[data-do=ask]').click(); } if (x.voyage) await wait(400); };
	const name = decodeURIComponent(location.hash.slice(1)); if (name) window.show((await (await fetch('/states.json')).json()).find(x => x.name === name));
</script>`;

/** @returns {Promise<{url: string, list: object[], close: () => void}>} */
export async function openPage(port = 0) {
	const list = states(), server = createServer((request, response) => {
		const { pathname } = new URL(request.url, 'http://x'), send = (type, body) => { response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); response.end(body); };
		if (pathname === '/list') return send(TYPES['.html'], `<!DOCTYPE html><title>Stories</title><body style="font:16px/1.6 Georgia,serif;columns:4 240px;margin:20px">${list.map(x => `<a style="display:block" target="_blank" href="/?debug=1#${x.name}">${x.name}</a>`).join('')}`);
		if (pathname === '/states.json') return send('application/json', JSON.stringify(list));
		const file = path.join(GAME, decodeURIComponent(pathname).replace(/\/$/, '/index.html'));
		if (!file.startsWith(GAME) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); return response.end(); }
		const body = globalThis.serveSwitched(file); send(TYPES[path.extname(file)] ?? 'application/octet-stream', file.endsWith('index.html') ? body.toString().replace('</body>', () => `${SHOW}</body>`) : body);
	});
	await new Promise(done => server.listen(port, '127.0.0.1', done));
	return { url: `http://127.0.0.1:${server.address().port}/`, list, close() { server.closeAllConnections(); server.close(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const page = await openPage(Number(process.argv[2]) || 0); console.log(`${page.list.length} states: ${page.url}list`); }
