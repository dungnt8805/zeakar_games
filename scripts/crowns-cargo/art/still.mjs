// Shared parts for the still lifes: metals, wood, bent tubes, rings, balls, barrels, crates, and the sheet that holds the cells.
import { Scene, camera, raster, shade, lights, hex, mix, mul, add, sub, norm, noise, png, TAU } from './engine.mjs'; import { finish } from './bake.mjs';
export const GOLD = { c: [.90, .66, .27], gloss: .75 }, IRON = { c: [.27, .27, .29], gloss: .45 };
export const woodM = (c, ax = 0) => ({ c: hex(c), tex(u, v, o, X, Y, Z) { const q = ax ? Y : X, n = noise((ax ? X : Y) * 9 + 3, q * 1.3 + Z), k = .74 + n * .5; o.r *= k; o.g *= k; o.b *= k; o.ink = n > .80 ? .4 : 0; } });
export const path = (S, pts, r, m, n = 8) => { for (let i = 0; i + 1 < pts.length; i++) S.tube(pts[i], pts[i + 1], Array.isArray(r) ? mix(r[0], r[1], i / (pts.length - 1)) : r, Array.isArray(r) ? mix(r[0], r[1], (i + 1) / (pts.length - 1)) : r, m, n); };
export const torus = (S, c, R, r, m, ax = 'y', a0 = 0, a1 = TAU, sq = 1) => { S.g++; S.patch((u, v) => { const a = mix(a0, a1, u), b = v * TAU, q = R + Math.cos(b) * r, x = Math.cos(a) * q, y = Math.sin(a) * q * sq, z = Math.sin(b) * r; return add(c, ax === 'y' ? [x, z, y] : ax === 'z' ? [x, y, z] : [z, x, y]); }, 30, 10, m); };
export const ball = (S, x, y, z, r, m) => { S.g++; S.patch((u, v) => { const a = u * TAU, b = (v - .5) * Math.PI; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * r, z + Math.sin(a) * Math.cos(b) * r]; }, 22, 14, m); };
export const barrel = (S, x, y, z, s) => { const w = S.mat({ c: hex('#9a683c'), tex(u, v, o) { const k = v / s, n = noise(u * 40, v * 3), q = .8 + n * .35; o.r *= q; o.g *= q; o.b *= q; o.ink = (u * 14) % 1 < .10 ? .55 : 0; for (const h of [.16, .42, 1.1, 1.36]) if (Math.abs(k - h) < .055) { o.r = .34; o.g = .31; o.b = .30; o.ink = Math.abs(k - h) > .04 ? .6 : 0; } } }), t = S.mat(woodM('#b98550')); S.g++; S.lathe(x, y, z, [[.44, 0], [.55, .25], [.62, .6], [.62, .92], [.55, 1.27], [.44, 1.52]].map(p => [p[0] * s, p[1] * s]), w, 24); S.g++; S.lathe(x, y, z, [[.40 * s, 1.44 * s], [0, 1.44 * s]], t, 20); };
export const crate = (S, x, y, z, s) => { const w = S.mat(woodM('#b98a55')), d = S.mat(woodM('#8f6238')); S.g++; S.box(x - s, y, z - s, x + s, y + 2 * s, z + s, w); for (const a of [0, 1.72 * s]) { S.g++; S.box(x - s - .05, y + a, z - s - .05, x + s + .05, y + a + .28 * s, z + s + .05, d); } for (const a of [-1, .72]) { S.g++; S.box(x + a * s - .05, y, z - s - .07, x + (a + .28) * s + .05, y + 2 * s, z - s, d); } };
/** renders every item into one sheet of square cells */
export function sheet(file, ITEMS, N, { cols = 6, ss = 3 } = {}) {
	const items = Object.entries(ITEMS), rowsN = Math.ceil(items.length / cols), out = new Float32Array(cols * N * rowsN * N * 4), SUN = norm([-.62, .72, -.55]), cam = camera({ pos: [.0, 3.5, -7.6], target: [0, 1.12, 0], fov: 24.6 });
	items.forEach(([k, f], i) => {
		const S = new Scene(), own = f(S), w = N * ss, p = [0, 0, 0, 0]; let get = own; // an item may paint its own cell: (x, y, p)
		if (typeof own !== 'function') { const R = raster(S, cam, w, w, { lineMin: 2.4 }), LT = lights(S, { sun: SUN, sunCol: [1.16, .92, .66], sky: [.50, .50, .56], ground: [.42, .33, .25], n: 30, size: 1024, aoSize: 256 }), sh = shade(S, cam, R, LT, { lineW: 3 }), F = finish(sh, ss, { spacing: 3.6 * N / 176, brush: 1, hatchK: .46 }); get = F.rgb; }
		for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { get(x, y, p); const o = (((i / cols | 0) * N + y) * cols * N + (i % cols) * N + x) * 4; for (let q = 0; q < 4; q++) out[o + q] = p[q]; }
	});
	png(file, cols * N, rowsN * N, (x, y, p) => { const o = (y * cols * N + x) * 4; for (let q = 0; q < 4; q++) p[q] = out[o + q]; }, true); console.log(items.map(([k], i) => `${k}: [${i % cols}, ${i / cols | 0}]`).join(', '));
}
