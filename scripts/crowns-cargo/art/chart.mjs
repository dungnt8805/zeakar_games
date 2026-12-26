// The captain's chart: parchment, washed sea, engraved coasts, mountains, rhumb lines, and pasted sheets over what is not yet charted.
// node chart.mjs scale out.png [folder for the open chart and the single sheets]
// node chart.mjs scale out.png [folder] new    the coasts of geo2.mjs (step 3): writes chart-open2.png and chart-atlantic.png (Americas open, Asia covered).
// Europe, Africa and the open sea between stay exactly as in the first chart, so that one can be faded into the other.
import { LAND, WATER, RIVERS, RANGES, PORTS, VIEW, project, parse } from './geo.mjs';
import * as G2 from './geo2.mjs';
import { clamp, mix, mix3, smooth, noise, fbm, hash, rng, hex, png, TAU } from './engine.mjs';
const [, , sc, out] = process.argv, K = +sc, W = Math.round(VIEW.w * K), H = Math.round(VIEW.h * K), R = rng(8), ASIA = process.argv[5] === 'asia', NEW = ASIA || process.argv[5] === 'new', mid = x => !NEW || x > 402 && x < 942, R2 = rng(5);

const poly = s => { const P = parse(s), o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
const rough = P => P.map(p => { const [x, y] = project(p), q = NEW ? mix(.75, 2.0, smooth(330, 440, x) * smooth(985, 930, x)) : 2.0; return [(x + (fbm(x * .11, y * .11, 4) - .5) * 9 * q * .55 + (noise(x * .7, y * .7) - .5) * 1.5) * K, (y + (fbm(x * .11 + 50, y * .11, 4) - .5) * 9 * q * .55 + (noise(x * .7 + 9, y * .7) - .5) * 1.5) * K]; });
const mask = new Float32Array(W * H);
function fill(P, val, dst = mask, sub = 4) { const cov = new Float32Array(W); let lo = 1e9, hi = -1e9; for (const p of P) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } for (let y = Math.max(0, lo | 0); y <= Math.min(H - 1, hi); y++) { cov.fill(0); for (let s = 0; s < sub; s++) { const yy = y + (s + .5) / sub, xs = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > yy !== b[1] > yy) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) { const x0 = clamp(xs[k], 0, W), x1 = clamp(xs[k + 1], 0, W); for (let x = x0 | 0; x < x1; x++) cov[x] += Math.max(0, Math.min(x + 1, x1) - Math.max(x, x0)) / sub; } } for (let x = 0; x < W; x++) if (cov[x]) dst[y * W + x] = mix(dst[y * W + x], val, Math.min(1, cov[x])); } }
const NL = NEW ? G2.LAND : LAND, NW = NEW ? G2.WATER : WATER; for (const k in NL) fill(rough(poly(NL[k])), 1); for (const k in NW) fill(rough(poly(NW[k])), 0);
const mask0 = NEW ? new Float32Array(W * H) : mask; if (NEW) { const r0 = P => P.map(p => { const [x, y] = project(p); return [(x + (fbm(x * .11, y * .11, 4) - .5) * 9.9 + (noise(x * .7, y * .7) - .5) * 1.5) * K, (y + (fbm(x * .11 + 50, y * .11, 4) - .5) * 9.9 + (noise(x * .7 + 9, y * .7) - .5) * 1.5) * K]; }); for (const k in LAND) fill(r0(poly(LAND[k])), 1, mask0); for (const k in WATER) fill(r0(poly(WATER[k])), 0, mask0); }

// exact distance to the coast, both sides
function edt(inside) { const INF = 1e12, f = new Float64Array(W * H); for (let i = 0; i < f.length; i++) f[i] = inside(i) ? 0 : INF; const run = (n, st, off) => { const v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; const g = i => f[off + i * st]; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (g(q) + q * q - g(r) - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g(v[k]); } for (let q = 0; q < n; q++) f[off + q * st] = d[q]; }; for (let x = 0; x < W; x++) run(H, W, x); for (let y = 0; y < H; y++) run(W, 1, y * W); return Float32Array.from(f, Math.sqrt); }
const dSea = edt(i => mask[i] >= .5), dLand = edt(i => mask[i] < .5), dLand0 = NEW ? edt(i => mask0[i] < .5) : dLand, dSea0 = NEW ? edt(i => mask0[i] >= .5) : dSea; // dSea: distance from sea pixel to land

// ink layers
const ink = new Float32Array(W * H), red = new Float32Array(W * H);
function stroke(P, w0, w1 = w0, a = 1, L = ink, wob = .5) { for (let i = 0; i + 1 < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], t0 = i / (P.length - 1), t1 = (i + 1) / (P.length - 1), m = Math.max(w0, w1) * K + 1.5, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6; for (let y = Math.max(0, Math.min(y0, y1) - m | 0); y <= Math.min(H - 1, Math.max(y0, y1) + m); y++) for (let x = Math.max(0, Math.min(x0, x1) - m | 0); x <= Math.min(W - 1, Math.max(x0, x1) + m); x++) { const t = clamp(((x - x0) * dx + (y - y0) * dy) / l2), d = Math.hypot(x0 + dx * t - x, y0 + dy * t - y), w = mix(w0, w1, mix(t0, t1, t)) * K * .5 * (1 + (noise(x * .08, y * .08) - .5) * wob), c = clamp(w - d + .5) * a, o = y * W + x; if (c > L[o]) L[o] = c; } } }
const S = p => [p[0] * K, p[1] * K];
// rhumb lines from the rose
export const ROSE = [560, 628];
for (const [c, n, L, a] of [[ROSE, 32, ink, .26], [project([-20, 47]), 16, red, .30]]) for (let i = 0; i < n; i++) { const an = i / n * TAU; stroke([S(c), S([c[0] + Math.cos(an) * 1500, c[1] + Math.sin(an) * 1500])], .7, .7, i % 2 ? a * .6 : a, L, .2); }
for (let i = 0; i < W * H; i++) if (mask[i] > .5) { ink[i] *= .25; red[i] *= .25; }
// rivers
for (const r of NEW ? [...RIVERS, ...G2.RIVERS2] : RIVERS) { const P = parse(r).map(project), q = []; for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < 12; k++) { const x = mix(P[i][0], P[i + 1][0], k / 12), y = mix(P[i][1], P[i + 1][1], k / 12); q.push(S([x + (fbm(x * .16, y * .16, 3) - .5) * 12, y + (fbm(x * .16 + 30, y * .16, 3) - .5) * 12])); } stroke(q, 1.7, .5, .75); }
// mountains and woods, shaded on the side away from the light
const onLand = (x, y, m = 5) => { const i = (y * K | 0) * W + (x * K | 0); return x > 0 && y > 0 && x < VIEW.w && y < VIEW.h && mask0[i] > .5 && dLand0[i] > m * K; }, onNew = (x, y, m) => { const i = (y * K | 0) * W + (x * K | 0); return x > 0 && y > 0 && x < VIEW.w && y < VIEW.h && mask[i] > .5 && dLand[i] > m * K; };
const tint = []; const peak = (x, y, s, R_ = R, on = mid(x)) => { const R = R_, stroke_ = !on ? () => {} : R_ === R2 ? (P, a, b, c) => stroke(P, a, b, c, inkL) : stroke; const h = s * (1 + R() * .35), w = s * (.85 + R() * .3), l = [], r = []; for (let i = 0; i <= 8; i++) { const t = i / 8; l.push(S([x - w * (1 - t) ** 1.15 + (R() - .5) * .8, y - h * t ** 1.1])); r.push(S([x + w * t ** .85 + (R() - .5) * .8, y - h * (1 - t) ** 1.0])); } if (on) tint.push([x, y, w, h]); stroke_(l, .9, 1.1, .95); stroke_(r, 1.5, .8, 1); for (let i = 1; i < 6; i++) { const t = i / 6.4; stroke_([S([x + w * t * .8, y - h * (1 - t) ** 1.0]), S([x + w * t * .8 - w * .10, y - h * (1 - t) * .42])], .9, .4, .8); } };
const sites = []; for (const [a, b, n] of RANGES) { const A = project(a), B = project(b); for (let i = 0; i < n * 1.6; i++) { const t = (i + .5) / (n * 1.6), x = mix(A[0], B[0], t) + (R() - .5) * 9, y = mix(A[1], B[1], t) + (R() - .5) * 8; if (onLand(x, y - 3, 3)) sites.push([x, y, 6.5 + R() * 5]); } } sites.sort((a, b) => a[1] - b[1]).forEach(s => peak(...s));
const far = [], inkL = new Float32Array(NEW ? W * H : 0); /* drawn on land only */ if (NEW) { for (const [a, b, n] of G2.RANGES2) { const A = project(a), B = project(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), m = Math.min(n * 1.6, L / 3.4); for (let i = 0; i < m; i++) { const t = (i + .5) / m, x = mix(A[0], B[0], t) + (R2() - .5) * 6, y = mix(A[1], B[1], t) + (R2() - .5) * 5, s = 4.6 + R2() * 3.4; if (!mid(x) && onNew(x, y - 2, 2.6) && onNew(x - s * .5, y, .8) && onNew(x + s * .5, y, .8)) far.push([x, y, s]); } } far.sort((a, b) => a[1] - b[1]).forEach(s => peak(...s, R2, true)); for (let i = 0; i < W * H; i++) if (inkL[i] && mask[i] > .5) ink[i] = Math.max(ink[i], inkL[i]); }
const woods = []; for (let i = 0; i < 2600 && woods.length < 170; i++) { const x = R() * VIEW.w, y = R() * VIEW.h; if (!onLand(x, y, 9) || noise(x * .03, y * .03) < .52 || y > 290 && y < 372 && x > 520 && x < 900 || sites.some(s => Math.hypot(s[0] - x, s[1] - y) < 15)) continue; if (woods.some(s => Math.hypot(s[0] - x, s[1] - y) < 8)) continue; woods.push([x, y]); }
const trees = []; if (NEW) for (let i = 0; i < 3000 && trees.length < 120; i++) { const x = R2() * VIEW.w, y = R2() * VIEW.h; if (mid(x) || !onNew(x, y - 2, 6) || noise(x * .03, y * .03) < .46 || far.some(s => Math.hypot(s[0] - x, s[1] - y) < 11) || trees.some(s => Math.hypot(s[0] - x, s[1] - y) < 8)) continue; trees.push([x, y, 1]); }
woods.sort((a, b) => a[1] - b[1]); [...woods, ...trees].forEach(([x, y, fresh]) => { const R_ = fresh ? R2 : R, on = fresh || mid(x), stroke_ = on ? stroke : () => {}; const r = (fresh ? 2.6 : 3.2) + R_() * 1.2, c = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.5 - i / 10 * 2); c.push(S([x + Math.cos(a) * r, y - 3 - Math.sin(a) * r * 1.1])); } if (on) tint.push([x, y, r * 1.2, r * 2.4, 1]); stroke_(c, .9, .9, .85); stroke_([S([x, y]), S([x, y - 3])], .9, .9, .8); stroke_([S([x + r * .5, y - 2.4]), S([x + r * .9, y - 4.2])], 1.1, .8, .7); });
const wash = new Float32Array(W * H * 2); for (const [x, y, w, h, t] of tint) for (let yy = Math.max(0, (y - h) * K | 0); yy < Math.min(H, y * K); yy++) for (let xx = Math.max(0, (x - w) * K | 0); xx < Math.min(W, (x + w) * K); xx++) { const f = (y - yy / K) / h, e = Math.abs(xx / K - x) / (w * (1.05 - f)); if (e < 1) wash[(yy * W + xx) * 2 + (t ? 1 : 0)] = Math.max(wash[(yy * W + xx) * 2 + (t ? 1 : 0)], xx / K > x ? .75 : .32); }
// small engraved waves in open water
for (let i = 0; i < 900; i++) { const x = R() * VIEW.w, y = R() * VIEW.h, o = (y * K | 0) * W + (x * K | 0); if (mask0[o] > .2 || dSea0[o] < 24 * K || noise(x * .02, y * .03) < .46) continue; const w = 5 + R() * 6, P = []; if (NEW && !mid(x) && (mask[o] > .2 || dSea[o] < 20 * K)) continue; for (let k = 0; k <= 10; k++) P.push(S([x + (k / 10 - .5) * w * 2, y - Math.sin(k / 10 * Math.PI * 2) * 1.5])); stroke(P, .3, .9, .42); }

// sheets of blank paper over the uncharted parts, given in lon/lat
const SHEETS = [
	{ p: [[-104, 14], [-103, 22], [-102, 30], [-96, 35], [-90, 36.5], [-86, 40], [-81, 45], [-77, 50], [-74, 56], [-72, 63], [-70, 73], [-100, 76], [-175, 70], [-175, 0], [-125, 0]], a: .02 },
	{ p: [[-84, 1], [-76, 2], [-69, 1], [-63, -2.5], [-57, -7], [-52, -12], [-51, -18], [-54, -25], [-59, -31], [-66, -37], [-62, -58], [-140, -58], [-140, -4]], a: -.03 },
	{ p: [[62, 75], [64, 62], [70, 54], [72, 46], [71, 40], [77, 34], [85, 29], [93, 27], [99, 23.5], [104, 19.5], [105.5, 13], [111, 8], [118, 8], [128, 6], [150, 4], [200, 0], [200, 78]], a: .02 },
	{ p: [[107, -12], [116, -14], [126, -13], [145, -14], [200, -10], [200, -60], [98, -60], [97, -30]], a: 0 } ];
// 'asia': the sheet over Asia is larger, so that India and the islands are wholly under it
if (ASIA) SHEETS[2].p = [[62, 77], [62, 75], [64, 62], [66, 54], [66, 46], [64, 40], [64, 33], [65, 27], [66, 22], [70, 15], [73, 8], [80, 2], [90, -4], [100, -12], [112, -18], [126, -18], [140, -18], [150, -17], [200, -14], [200, 81], [110, 81]];
const sheet = new Float32Array(W * H), sheetId = new Int8Array(W * H);
SHEETS.forEach((s, k) => { const m = new Float32Array(W * H), P = []; const q = s.p.map(project); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.2)); for (let j = 0; j < n; j++) { const x = mix(a[0], b[0], j / n), y = mix(a[1], b[1], j / n); P.push(S([x + (fbm(x * .045 + k * 9, y * .045, 5) - .5) * 34 + (noise(x * .9, y * .9) - .5) * 2.2, y + (fbm(x * .045, y * .045 + 40 + k, 5) - .5) * 34 + (noise(x * .9 + 5, y * .9) - .5) * 2.2])); } } fill(P, 1, m); for (let i = 0; i < m.length; i++) if (m[i] > sheet[i]) { sheet[i] = m[i]; sheetId[i] = k + 1; } });
const dOut = edt(i => sheet[i] >= .5), dIn = edt(i => sheet[i] < .5), dOutL = NEW ? edt(i => sheet[i] >= .5 && sheetId[i] > 2) : dOut;

// colour
const PAPER = hex('#ecd9ae'), INK = [.20, .115, .065], RED = [.66, .20, .11], SEA1 = hex('#8fb1a6'), SEA2 = hex('#4f8590'), SEA3 = hex('#336678'), bands = ['#cf8a52', '#b9a14c', '#8fa35e', '#c9705a', '#d3a84f'].map(hex);
const paperC = (x, y) => { const X = x / K, Y = y / K, a = fbm(X * .012, Y * .012, 4), b = fbm(X * .09, Y * .09, 3), f = hash(x, y); let k = .90 + (a - .5) * .30 + (b - .5) * .12 + (f - .5) * .035; k -= smooth(.60, .74, fbm(X * .02 + 70, Y * .02, 3)) * .08; return [PAPER[0] * k, PAPER[1] * k * (1 - (a - .5) * .05), PAPER[2] * k * (1 - (a - .5) * .2)]; };
// a pasted sheet: its paper colour at a point, with the guessed coast in dots
const vig = (X, Y) => { const vx = X / VIEW.w - .5, vy = Y / VIEW.h - .5; return 1 - (vx * vx * .5 + vy * vy * .6) * .75; };
function sheetAt(x, y) { const o = y * W + x, X = x / K, Y = y / K, m = mask[o], ds = dSea[o] / K, dl = dLand[o] / K;
	const id = sheetId[o], e = dIn[o] / K, b = fbm(X * .02 + id * 13, Y * .02, 4), fb = noise(X * .5 + id, Y * .08) * .5 + noise(X * .07, Y * .6) * .5, k = 1.0 + (b - .5) * .16 + (fb - .5) * .06 + (hash(x, y) - .5) * .03, cr = (fbm(X * .03 + id * 3, Y * .03 + 8, 3) - fbm(X * .03 + id * 3 + .05, Y * .03 + 8.06, 3)) * .9; let sc = [.90 * k + cr * .5, .815 * k + cr * .5, .645 * k + cr * .45]; sc = mix3(sc, [.72, .56, .34], smooth(16, 0, e + (b - .5) * 18) * .42); if (e < 2.4) sc = mix3(sc, [1, .96, .86], .75); if (e < .7) sc = mix3(sc, [.45, .32, .18], .5);
		// guessed coast, in dots
		const gd = m > .5 ? dl : ds; if (e > 4 && gd < 1.1) { if (Math.sin(X * .9) * Math.cos(Y * .9) > -.12) sc = mix3(sc, [.42, .27, .15], .7); } else if (e > 4 && m > .5) sc = mix3(sc, [.74, .58, .36], .20 + smooth(9, 0, dl) * .25); if (e > 5) { const gx = (x - e) * 0 + X, l1 = Math.abs((gx / 26) % 1), l2 = Math.abs((Y / 26) % 1); if (l1 < .03 || l2 < .03) sc = mix3(sc, [.6, .42, .26], .16); }
	return sc; }
const paint = open => (x, y, p) => { // open: true, false, or a list of the sheets that are lifted
	const o = y * W + x, X = x / K, Y = y / K; let c = paperC(x, y), m = mask[o]; const n = fbm(X * .03 + 4, Y * .03, 4), g = fbm(X * .16, Y * .16, 3);
	// sea wash: pale by the shore, deep in the open, pooled pigment
	const ds = dSea[o] / K, dl = dLand[o] / K; let t = smooth(2, 70, ds + (n - .5) * 40), sea = t < .5 ? mix3(SEA1, SEA2, t * 2) : mix3(SEA2, SEA3, (t - .5) * 2 * .75); const pig = .90 + (n - .5) * .34 + (g - .5) * .16; sea = sea.map((v, i) => v * pig * mix(1, c[i] / PAPER[i], .7)); if (ds < 5) sea = mix3(sea, SEA2, (1 - ds / 5) * .35);
	// land wash: tinted border bands, the old colourist's way
	const rg = bands[Math.floor(clamp(fbm(X * .008 + 2, Y * .008 + 1, 2) * 1.8 - .4, 0, .999) * 5)], bd = smooth(20, 0, dl + (n - .5) * 14); let land = c.map((v, i) => v * mix(1, rg[i] * 1.12, .22 + bd * .62)); const wm = wash[o * 2], ww = wash[o * 2 + 1]; if (wm) land = mix3(land, [.60, .43, .29], wm * .62); if (ww) land = mix3(land, [.42, .50, .27], ww * .8);
	c = mix3(sea, land, m);
	// engraved shading beside the coast
	let a = ink[o]; const rl = Y / 3.1, line = Math.abs(rl - Math.floor(rl) - .5) * 2, reach = 9 + noise(Math.floor(rl) * 3.7, X * .05) * 11; if (m < .5 && ds < reach) a = Math.max(a, clamp((.55 * (1 - ds / reach) + .12 - line) * K * 1.6 + .2) * .62);
	const cl = m > .5 ? dl : ds; a = Math.max(a, clamp((1.25 - cl) * K * .9 + .3) * .95); const r = red[o]; if (m < .5 && a === ink[o]) c = mix3(c, [.93, .86, .66], Math.min(.6, a * 1.25)); else c = mix3(c, INK, a * .88); c = mix3(c, m < .5 ? [.90, .66, .36] : RED, r);
	// old folds
	for (const f of [VIEW.w * .25, VIEW.w * .5, VIEW.w * .75]) { const d = X - f + (noise(Y * .02, f) - .5) * 1.5; if (Math.abs(d) < 9) { const k = d < 0 ? 1 + .09 * (1 + d / 9) : 1 - .13 * (1 - d / 9); c = c.map(v => v * k); } } for (const f of [VIEW.h * .5]) { const d = Y - f + (noise(X * .02, f) - .5) * 1.5; if (Math.abs(d) < 9) { const k = d < 0 ? 1 + .07 * (1 + d / 9) : 1 - .11 * (1 - d / 9); c = c.map(v => v * k); } }
	// pasted sheets with their shadow
	const bare = open === true, lift = Array.isArray(open) ? open : [], s = bare || lift.includes(sheetId[o]) ? 0 : sheet[o]; if (!bare && s < 1) { const sx = clamp(x - 4 * K | 0, 0, W - 1), sy = clamp(y - 5 * K | 0, 0, H - 1), q = (lift.length ? dOutL : dOut)[sy * W + sx] / K, k = 1 - .50 * smooth(9, 0, q); c = c.map((v, i) => v * mix(1, k, i === 2 ? .92 : 1)); }
	if (s > 0) c = mix3(c, sheetAt(x, y), s);
	const v = vig(X, Y); p[0] = c[0] * v; p[1] = c[1] * v; p[2] = c[2] * v * .98;
};
if (ASIA) png(out, W, H, paint([1, 2]));
else if (NEW) { png(out, W, H, paint([1, 2])); if (process.argv[4]) png(`${process.argv[4]}/chart-open2.png`, W, H, paint(true)); process.exit(0); }
if (!ASIA) png(out, W, H, paint(false));
// the same chart without its sheets, and each sheet with its shadow as a picture of its own (boxes in chart pixels, 1280 x 760)
if (process.argv[4]) {
	const dir = process.argv[4], boxes = {}; if (!ASIA) png(`${dir}/chart-open.png`, W, H, paint(true));
	SHEETS.forEach((_, k) => { if (ASIA && k !== 2) return;
		const mine = i => sheet[i] * (sheetId[i] === k + 1), dO = edt(i => mine(i) >= .5); let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dO[y * W + x] < 16 * K) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
		const w = x1 - x0 + 1, h = y1 - y0 + 1; png(`${dir}/sheet-${k + 1}${ASIA ? 'b' : ''}.png`, w, h, (px, py, p) => { const x = px + x0, y = py + y0, a = mine(y * W + x), sx = clamp(x - 4 * K | 0, 0, W - 1), sy = clamp(y - 5 * K | 0, 0, H - 1), sh = .50 * smooth(9, 0, dO[sy * W + sx] / K), c = sheetAt(x, y), v = vig(x / K, y / K), al = a + sh * (1 - a); for (let i = 0; i < 3; i++) p[i] = al ? (c[i] * v * a + .06 * sh * (1 - a)) / al : 0; p[3] = al; }, true);
		boxes[`sheet-${k + 1}`] = [x0 / K, y0 / K, w / K, h / K].map(q => +q.toFixed(1)); }); console.log(JSON.stringify(boxes));
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(PORTS).map(([k, v]) => [k, project(v).map(Math.round)]))));
