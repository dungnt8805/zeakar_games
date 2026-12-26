// The cover of the game for the site's list, 1200 x 630, at most 110 KB:   node site-cover.mjs <work folder> out.jpg [plain]
// Renders the harbour (site-cover-sea.mjs) and Inês from behind (face "back") where the work folder has none yet, then adds gulls and the name. plain: without her.
import { spawnSync } from 'node:child_process'; import { createServer } from 'node:http'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), [, , work, out, plain] = process.argv; mkdirSync(work, { recursive: true });
const make = (file, args) => { if (!existsSync(path.join(work, file)) && spawnSync(process.execPath, [path.join(here, args[0]), ...args.slice(1)], { stdio: 'inherit' }).status) throw new Error(file); };
make('harbour.png', ['site-cover-sea.mjs', 'wide', 1200, 630, 2, path.join(work, 'harbour.png')]); if (!plain) make('back.png', ['portrait.mjs', 440, 550, 3, path.join(work, 'back.png'), 'ines:back', '0,1.62,5.6']);
// The cards of the site show only a part: on narrow cards 774 px in the middle (x 213 to 987), on wide ones only the top 422 px. The name stands inside both.
// a gull: two bent wings with dark tips and a small body
const gull = (x, y, s, a, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s} ${s * k})" stroke="#3a2416" stroke-width=".7" stroke-linejoin="round"><path d="M-2 0C-7 -8 -13 -9 -23 -4C-14 -5 -8 -1 -3 4Z" fill="#fff6e0"/><path d="M2 0C7 -9 14 -11 23 -8C15 -7 9 -2 3 4Z" fill="#e9dcc0"/><path d="M-23 -4C-19 -6.500 -17 -7 -15 -7.300L-16 -4.600Z M23 -8C19 -9.600 17 -9.700 15 -9.500L16 -6.800Z" fill="#3a2a22"/><path d="M-4 3C-2 -1.500 3 -1.500 7 1.500L10 2.500L6.500 3.800C3 6 -2 6 -4 3Z" fill="#fffaf0"/></g>`;
const page = `<!DOCTYPE html><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif}
img{position:absolute;display:block}.sea{left:0;top:0;filter:saturate(1.1) brightness(1.05)}.back{left:84px;top:262px;height:470px;filter:drop-shadow(0 0 5px #2b140877)}
.low{position:absolute;inset:520px 0 0;background:linear-gradient(#0d223000,#0b1c2880)}svg{position:absolute;inset:0}</style>
<img class="sea" src="harbour.png"><svg width="1200" height="630">${gull(436, 226, 1.15, -8)}${gull(318, 196, .8, 6)}${gull(240, 238, .6, -14, .8)}${gull(1040, 196, .95, 10)}${gull(968, 236, .6, -6)}</svg>
${plain ? '' : '<img class="back" src="back.png">'}<div class="low"></div><svg width="1200" height="630"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="#fff3cf"/><stop offset=".62" stop-color="#ffd879"/><stop offset=".9" stop-color="#e9a637"/></linearGradient></defs>
<g font-size="98" font-weight="700" text-anchor="middle" stroke-linejoin="round"><text x="600" y="121" textLength="722" lengthAdjust="spacingAndGlyphs" fill="#24120a" stroke="#24120a" stroke-width="15">Crowns &amp; Cargo</text><text x="600" y="118" textLength="722" lengthAdjust="spacingAndGlyphs" fill="url(#g)">Crowns <tspan fill="#ff7a4d">&amp;</tspan> Cargo</text></g></svg>`;
const s = createServer((q, r) => { const n = path.basename(new URL(q.url, 'http://x').pathname), f = path.join(work, n); if (!n) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } if (!existsSync(f)) { r.writeHead(204); return r.end(); } r.writeHead(200, { 'content-type': 'image/png' }); r.end(readFileSync(f)); });
await new Promise(d => s.listen(0, '127.0.0.1', d)); const b = await launch();
try { const p = await b.page({ width: 1200, height: 630 }); await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.until('document.readyState==="complete"'); await sleep(500);
	for (let q = 90; q > 30; q -= 2) { const d = Buffer.from((await p.cdp('Page.captureScreenshot', { format: 'jpeg', quality: q })).data, 'base64'); if (d.length <= 110000) { writeFileSync(out, d); console.log('quality', q, d.length, 'bytes; problems', JSON.stringify(p.problems)); break; } }
} finally { await b.close(); s.closeAllConnections(); s.close(); }
