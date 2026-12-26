// node cover.mjs out.png : the 1200 x 630 cover, put together from the finished pictures (serves only this one page on 127.0.0.1).
import { createServer } from 'node:http'; import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../../haggle-harbor/lib/cdp.mjs';
const art = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../public/playable/crowns-cargo/art/');
// broken foam along the waterline that battle.mjs wrote down for each ship
const FLEET = (box => (vm.runInNewContext(readFileSync(path.join(art, 'fleet.js'), 'utf8'), box), box.window.FLEET))({ window: {} }), rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const foam = (name, x, y, w) => { const f = FLEET[name], k = w / f.w; let o = ''; f.wl.forEach(([a, b], i) => { for (let j = 0; j < 4; j++) { const r = rnd(i * 7 + j * 3.3), q = rnd(i * 3.1 + j * 9.7); o += `<ellipse cx="${x + a * k + (r - .5) * 16 * k}" cy="${y + b * k + (j * 3.2 - 1.5 + q * 2.5) * k}" rx="${(3 + r * 11) * k}" ry="${(.9 + q * 1.7) * k}" fill="${j > 2 && r > .5 ? '#1f5560' : '#f3ecd6'}" opacity="${.92 - j * .16}"/>`; } }); return `<svg width="1200" height="630">${o}</svg>`; };
const page = `<!DOCTYPE html><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;position:relative;background:#7fa39f;font-family:"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif}
img{position:absolute;display:block}.sea{left:-60px;top:-70px;width:1330px}svg{position:absolute;inset:0}
.cart{position:absolute;left:566px;top:14px;width:560px;height:326px;background:url(cartouche.webp) center/100% 100%;display:grid;place-content:center;text-align:center;color:#2b1a10}
h1{font-size:55px;line-height:.98}h1 b{color:#a82c1a;font-weight:700}p{font-size:18.5px;font-style:italic;color:#5a3a20;margin-top:5px;white-space:nowrap}
.edge{position:absolute;inset:0;border:10px solid #2b1a10;box-shadow:inset 0 0 0 3px #d9a441,inset 0 0 90px #1b0e0788}</style>
<img class="sea" src="sea.webp"><img src="brig.webp" style="left:968px;top:322px;width:176px">
<img src="caravel.webp" style="left:520px;top:270px;width:372px">${foam('brig', 968, 322, 176)}${foam('caravel', 520, 270, 372)}
<img src="ines-amused.webp" style="left:-26px;top:22px;height:640px;filter:drop-shadow(8px 6px 12px #1b0e0799)">
<div class="cart"><div><h1>Crowns <b>&amp;</b><br>Cargo</h1><p>Buy in one world, sell in another.</p></div></div><div class="edge"></div>`;
const s = createServer((q, r) => { const n = path.basename(new URL(q.url, 'http://x').pathname), f = path.join(art, n); if (!n) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } if (n === 'favicon.ico') { r.writeHead(204); return r.end(); } if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'image/webp' }); r.end(readFileSync(f)); });
await new Promise(d => s.listen(0, '127.0.0.1', d)); const b = await launch();
try { const p = await b.page({ width: 1200, height: 630 }); await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.until('document.readyState==="complete"'); await sleep(500); const r = await p.cdp('Page.captureScreenshot', { format: 'png' }); writeFileSync(process.argv[2], Buffer.from(r.data, 'base64')); console.log('problems', JSON.stringify(p.problems)); } finally { await b.close(); s.closeAllConnections(); s.close(); }
