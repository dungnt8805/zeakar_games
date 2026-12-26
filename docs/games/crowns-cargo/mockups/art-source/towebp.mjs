// node towebp.mjs <quality> <outDir> <a.png> ... : encodes with the browser that the project's own test helper starts.
import { readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path';
import { launch } from '../../../../../scripts/haggle-harbor/lib/cdp.mjs';
const [q, out, ...files] = process.argv.slice(2), b = await launch(); try { const p = await b.page({ width: 200, height: 200 });
	for (const f of files) { const parts = readFileSync(f).toString('base64').match(/.{1,4000000}/g); await p.eval('window.d="";0'); for (const s of parts) await p.eval(`window.d+=${JSON.stringify(s)};0`);
		const url = await p.eval(`(async()=>{const i=new Image;i.src='data:image/png;base64,'+d;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/webp',${q})})()`), buf = Buffer.from(url.split(',')[1], 'base64'), n = path.join(out, path.basename(f).replace('.png', '.webp')); writeFileSync(n, buf); console.log(n, buf.length >> 10, 'KB'); }
} finally { await b.close(); }
