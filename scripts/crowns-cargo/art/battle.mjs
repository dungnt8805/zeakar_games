// Battle art. One shared camera, so hulls, sea and horizon agree.   node battle.mjs outDir [only]
import { Scene, camera, raster, shade, lights, norm, clamp, mix, mix3, smooth, noise, fbm, png, dot, TAU } from './engine.mjs';
import { ship, SPECS } from './ships.mjs';
import { junk } from './asia.mjs';
import { finish, eveningSky } from './bake.mjs';
import { writeFileSync } from 'node:fs';
const dir = process.argv[2], only = process.argv[3], Q = 1.5, W = 1280 * Q, H = 720 * Q, SUN = norm([-.70, .50, -.52]), CAMH = 26, cam = camera({ pos: [0, CAMH, 0], target: [0, CAMH, 100], fov: 36, shift: [0, 1 - 2 * 215 / 720] });
const FLEET = {
	caravel: { type: 'caravel', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 8 },
	flagship: { type: 'flagship', at: [-31, 109], yaw: .74, wind: [.5, .06, -.86], brace: -.42 }, consort: { type: 'pinnace', at: [-23, 192], yaw: .58, wind: [.55, .06, -.8], brace: -.42, seed: 3 },
	raider: { type: 'raider', at: [42, 127], yaw: -.74, wind: [.35, .06, .94], brace: .34, damage: .10 }, brig: { type: 'brig', at: [36, 122], yaw: -.70, wind: [.4, .06, .92], brace: .34, damage: .12, seed: 12 }, sloop: { type: 'sloop', at: [17, 158], yaw: -.62, wind: [.45, .06, .88], brace: .3, damage: .08, seed: 7 },
	// step 3: our ships all at the caravel's berth, so their sizes compare; the two new enemies at the brig's
	pinnace: { type: 'swift', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 4 }, fluyt: { type: 'flute', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 9 }, brigantine: { type: 'brigantine', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 11 },
	frigate: { type: 'frigate', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 13 }, galleon: { type: 'galleon', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 15 },
	'raider-near': { type: 'raider', at: [36, 122], yaw: -.70, wind: [.4, .06, .92], brace: .34, damage: .10, seed: 6 }, xebec: { type: 'xebec', at: [36, 122], yaw: -.70, wind: [.4, .06, .92], brace: .34, damage: .05, seed: 17 },
	// step 4: two hulls of the Asian seas, flown by the same company under the hourglass
	junk: { make: junk, at: [36, 122], yaw: -.70, wind: [.4, .06, .92], brace: .50, damage: .06, seed: 21, guns: 6, patched: 1, glass: 1, flag: '#1d1715', sail: '#8f4a2c', wood: '#6a4429', band: '#2b3f3a', trim: '#b8863c', L: 31, H: 3.7 }, grab: { type: 'grab', at: [36, 122], yaw: -.70, wind: [.4, .06, .92], brace: .34, damage: .06, seed: 23 },
	fluyt2: { type: 'flute2', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 9 }, frigate2: { type: 'frigate2', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 13 }, 'caravel-hale': { type: 'caravelHale', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 8 }, 'caravel-annika': { type: 'caravelAnnika', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 8 }, 'caravel-marco': { type: 'caravelMarco', at: [-27, 104], yaw: .74, wind: [.5, .06, -.86], brace: -.42, seed: 8 } };

if (!only || only === 'sea') {
	const skySun = norm([-.62, .34, .70]), sky = d => eveningSky(d, { sun: skySun, cover: .92, seed: 11.4, scale: .9, top: [.30, .52, .66], mid: [.72, .78, .74], low: [.99, .84, .62], rise: 4.2 });
	const wv = (x, z, dx, dz, l, p) => { const s = .5 + .5 * Math.sin((x * dx + z * dz) * TAU / l + p); return s ** 1.7; };
	const ht = (x, z) => { const q = fbm(x * .018, z * .018, 2) * 9; return 1.25 * wv(x + q, z + q, .30, .95, 23, 0) + .85 * wv(x - q, z, -.45, .89, 13.5, 1.3) + .42 * wv(x, z + q, .75, .66, 7.1, 2) + .30 * fbm(x * .5, z * .75, 3) * 2 - 1.2; };
	const col = new Float32Array(W * H * 3), dark = new Float32Array(W * H), ink = new Float32Array(W * H), ang = new Float32Array(W * H), tid = new Int32Array(W * H);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const o = y * W + x, d = cam.ray(x, y, W, H); ang[o] = .02; if (d[1] > -.0012) { const c = sky(d); const isl = d[1] - .001 - (.020 + .024 * fbm(d[0] * 9 + 3, 2, 4)) * smooth(.62, .30, Math.abs(d[0] - .62) * 1.9); if (isl < 0) { const k = .85 + fbm(d[0] * 60, d[1] * 160, 3) * .3; c[0] = .55 * k; c[1] = .56 * k; c[2] = .53 * k; c[3] = .45; if (isl > -.0016) ink[o] = .55; } for (let k = 0; k < 3; k++) col[o * 3 + k] = c[k]; dark[o] = c[3]; continue; }
		let t = (CAMH - 2.6) / -d[1], X, Z, h; const st = t * .012; for (let i = 0; i < 90; i++) { X = d[0] * t; Z = d[2] * t; h = ht(X, Z); if (CAMH + d[1] * t < h) break; t += Math.max(.05, (CAMH + d[1] * t - h) * .75); if (t > 5200) break; }
		const e = Math.max(.12, t * .0022), n = norm([(ht(X - e, Z) - ht(X + e, Z)) / (2 * e), 1, (ht(X, Z - e) - ht(X, Z + e)) / (2 * e)]), fl = 1 / (1 + (t / 420) ** 2); n[0] *= .45 + .55 * fl; n[2] *= .45 + .55 * fl; const nn = norm(n);
		const r = norm([d[0] - 2 * dot(d, nn) * nn[0], Math.abs(d[1] - 2 * dot(d, nn) * nn[1]), d[2] - 2 * dot(d, nn) * nn[2]]), s = sky(r), F = clamp(.06 + .94 * (1 - Math.max(0, -dot(d, nn))) ** 4), lit = Math.max(0, dot(nn, SUN)), up = clamp((h + 1.2) / 2.6);
		let c = mix3([.055, .20, .27], [.16, .46, .46], clamp(up * .85 + (lit - .5) * .5)); c = mix3(c, s, F * .72); const gl = Math.max(0, dot(r, skySun)) ** 40; c = [c[0] + gl * .5, c[1] + gl * .38, c[2] + gl * .2];
		const fq = up + (fbm(X * .9, Z * 1.5, 4) - .5) * 1.15 + (fbm(X * .16, Z * .22, 2) - .5) * .5, fo = smooth(.90, 1.06, fq) * fl; c = mix3(c, [.95, .92, .82], fo * .85); const hz = 1 - Math.exp(-t * .0011); c = mix3(c, [.90, .80, .64], hz * .72);
		for (let k = 0; k < 3; k++) col[o * 3 + k] = c[k]; dark[o] = clamp(1.02 - lit * .75 - up * .40) * (1 - hz) * (1 - fo) * .95; ang[o] = .04 + nn[0] * .8; const ed = Math.abs(fq - .90); ink[o] = ed < .022 && fl > .2 ? .55 * fl : 0;
	}
	const f = finish({ W, H, col, dark, ink, ang, tid, full: true }, 1, { spacing: 5.2, brush: 3, hatchK: .50, gamma: 1.08, gain: 1.03 }); png(`${dir}/sea.png`, W, H, f.rgb); console.log('sea');
}
const meta = {};
for (const [name, q] of Object.entries(FLEET)) {
	if (only && !only.split(',').includes(name) && only !== 'ships') continue;
	const S = new Scene(), body = q.make ? q.make(q) : ship(q.type, q); S.add(body, { yaw: q.yaw, pos: [q.at[0], 0, q.at[1]] }); const I = body.info, cy = Math.cos(q.yaw), sy = Math.sin(q.yaw), wd = (x, y, z) => cam.project([x * cy - z * sy + q.at[0], y, x * sy + z * cy + q.at[1]], 1280, 720);
	let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < S.P.length; i += 9) { if (S.P[i + 1] < -1.3) continue; const p = cam.project([S.P[i], S.P[i + 1], S.P[i + 2]], 1280, 720); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } x0 = Math.floor(x0 - 3); y0 = Math.floor(y0 - 3); x1 = Math.ceil(x1 + 3); y1 = Math.ceil(y1 + 3); const w = x1 - x0, h = y1 - y0, sc = ['flagship', 'raider'].includes(name) ? Q : name.startsWith('caravel') || name === 'brig' ? 1.75 : name === 'frigate' || name === 'frigate2' || name === 'galleon' ? 1.4 : q.at[1] < 150 ? 1.6 : 2, ss = 2, FW = 1280, FH = 720;
	const pw = Math.round(w * sc * ss), ph = Math.round(h * sc * ss), c2 = { ...cam, k: cam.k * FH / h, shift: [0, 0] }; // crop: scale k and move the principal point
	c2.shift = [((FW / 2 - x0) / w) * 2 - 1, 1 - 2 * (215 - y0) / h]; const hz = 1 - 2 * 215 / 720; c2.ray = undefined;
	const R = raster(S, c2, pw, ph, { lineMin: 1.5 * sc / 1.5 }), LT = lights(S, { sun: SUN, sunCol: [1.28, .98, .66], sky: [.50, .52, .62], ground: [.36, .38, .36], n: 30, size: 3072, aoSize: 1024 }), far = q.at[1] > 150, sh = shade(S, c2, R, LT, { lineW: 2, hazeK: .00125, haze: [.86, .80, .68] }), f = finish(sh, ss, { spacing: 3.7 * sc / 1.5, brush: far ? 1 : 2, hatchK: .48, sat: 1.1 });
	png(`${dir}/${name}.png`, f.w, f.h, f.rgb, true);
	const side = -1, wl = []; for (let i = 0; i <= 24; i++) { const s = .001 + i / 24 * .998; const p = wd(I.hx(s, 0), 0, I.half(s, 0) * side); wl.push([+(p[0] - x0).toFixed(1), +(p[1] - y0).toFixed(1)]); } const st = wd(I.hx(0.001, 0), 0, -I.half(0.001, 0) * side); wl.unshift([+(st[0] - x0).toFixed(1), +(st[1] - y0).toFixed(1)]);
	const spec = SPECS[q.type] ?? {}, order = spec.open ? [...I.gs.filter((_, i) => spec.open.includes(i)), ...I.gs.filter((_, i) => !spec.open.includes(i))] : I.gs, guns = order.map(g => { const p = wd(I.hx(g, 2), I.sheer(g) - I.H + I.gy * I.H, (I.half(g, 2) + 1) * side); return [+(p[0] - x0).toFixed(1), +(p[1] - y0).toFixed(1)]; }), o = wd(0, 0, 0); meta[name] = { x: x0, y: y0, w, h, wl, guns, o: [+(o[0] - x0).toFixed(1), +(o[1] - y0).toFixed(1)], ...(spec.open ? { open: spec.open.length } : {}) }; console.log(name, w, h, x0, y0);
}
if (only && only !== 'ships') writeFileSync(`${dir}/meta-${only}.json`, JSON.stringify(meta));
if (Object.keys(meta).length === Object.keys(FLEET).length) writeFileSync(`${dir}/fleet.js`, `// Written by scripts/crowns-cargo/art/battle.mjs: sprite boxes, waterlines (wl) and gun muzzles (guns) in 1280 x 720 stage pixels, horizon at y 215.\n// o = hull centre on the water. open = how many of the first guns have open ports; the rest are shut until the ship is upgraded.\nwindow.FLEET = ${JSON.stringify(meta)};\n`);
if (!only || only === 'smoke') { // six engraved powder clouds and a splash
	const n = 240, cols = 4, w = n * cols, h = n * 2, out = new Float32Array(w * h * 4), L = norm([-.6, .7, .5]);
	for (let c = 0; c < 8; c++) { const B = []; const splash = c >= 6; for (let i = 0; i < 26; i++) { const a = noise(i * 7.1 + c * 31, 1.5) * TAU * 2, r = noise(i * 3.3 + c * 17, 7.5) ** .8 * (splash ? .5 : .66); B.push(splash ? [(noise(i * 5.3, c * 9) - .5) * .9, .72 - noise(i * 2.7, c * 3) ** 1.2 * 1.25, .05 + .10 * noise(i, 3)] : [Math.cos(a) * r, Math.sin(a) * r * .72, .13 + .22 * noise(i * 2.2, c * 5)]); }
		for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1, wu = u + (fbm(u * 5 + c * 7, v * 5, 4) - .5) * .15, wv2 = v + (fbm(u * 5 + 9, v * 5 + c * 7, 4) - .5) * .15; let z = -1, bn = null; for (const b of B) { const dx = wu - b[0], dy = wv2 - b[1], q = b[2] * b[2] - dx * dx - dy * dy; if (q > 0) { const zz = Math.sqrt(q) + (b[0] * .2); if (zz > z) { z = zz; bn = [dx / b[2], -dy / b[2], Math.sqrt(q) / b[2]]; } } } if (!bn) continue; const l = clamp(dot(bn, L) * .6 + .45), ed = bn[2], a = smooth(0, .62, ed) * .95, ht2 = Math.abs((Math.hypot(wu + .7, wv2 + .8) * 19) % 1 - .5) * 2, ik = clamp((1 - l) * 1.25 - ht2) * .55 + (ed < .40 && ed > .26 ? .22 : 0), g = (x >> 0, .97 + (fbm(x * .1, y * .1, 3) - .5) * .12), C = splash ? mix3([.44, .62, .64], [.98, .96, .88], l) : mix3([.60, .53, .50], [1, .97, .90], l), o = (((c / cols | 0) * n + y) * w + (c % cols) * n + x) * 4; for (let k = 0; k < 3; k++) out[o + k] = mix(C[k] * g, [.27, .19, .15][k], clamp(ik)); out[o + 3] = a; } }
	png(`${dir}/smoke.png`, w, h, (x, y, p) => { const o = (y * w + x) * 4; for (let k = 0; k < 4; k++) p[k] = out[o + k]; }, true);
}
