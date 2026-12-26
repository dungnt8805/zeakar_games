// node towebp.mjs <quality> <outDir> <a.png> ... : (name=a.png+b.png lays pictures of one size over each other) encodes with the browser that the project's own test helper starts.
import { readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path';
import { launch } from '../../haggle-harbor/lib/cdp.mjs';
const [q, out, ...files] = process.argv.slice(2), b = await launch(); try { const p = await b.page({ width: 200, height: 200 });
	for (const arg of files) { const [name, list] = arg.includes('=') ? arg.split('=') : [arg, arg], layers = list.split('+'); await p.eval('window.k=null;0'); let url; for (const f of layers) { const parts = readFileSync(f).toString('base64').match(/.{1,4000000}/g); await p.eval('window.d="";0'); for (const s of parts) await p.eval(`window.d+=${JSON.stringify(s)};0`);
		url = await p.eval(`(async()=>{const i=new Image;i.src='data:image/png;base64,'+d;await i.decode();const c=window.k??=Object.assign(document.createElement('canvas'),{width:i.width,height:i.height});c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/webp',${q})})()`); } const buf = Buffer.from(url.split(',')[1], 'base64'), n = path.join(out, path.basename(name).replace('.png', '') + '.webp'); writeFileSync(n, buf); console.log(n, buf.length >> 10, 'KB'); }
} finally { await b.close(); }
