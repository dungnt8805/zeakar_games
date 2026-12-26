// Carved and painted flat things, made as height fields and lit like everything else:
// gilded frame, enamel buttons, cartouche, compass rose, timber, parchment.   node carving.mjs outDir
import { clamp, mix, mix3, smooth, noise, fbm, hash, hex, norm, hatch, png, TAU } from './engine.mjs';
import { tone } from './bake.mjs';
const dir = process.argv[2], L = norm([-.55, .60, .62]), INK = [.19, .105, .06];
const GOLD = [.88, .65, .28], WAL = [.36, .215, .125], BLUE = [.14, .30, .40], RED = [.70, .19, .11], PAP = [.925, .85, .68], sg = (d, w = 1) => clamp(.5 - d / w);
/** f(x, y) -> [height px, colour, alpha, material id, gloss]; ss-times supersampled */
export function relief(name, W, H, f, { ss = 3, amp = 1, hk = .5, spacing = 3.4, contour = 1, shadow = 0 } = {}) {
	const w = W * ss, h = H * ss, h0 = new Float32Array(w * h), C = new Float32Array(w * h * 3), A = new Float32Array(w * h), M = new Int8Array(w * h), G = new Float32Array(w * h), out = new Float32Array(W * H * 4), at = (x, y) => clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x, r = f((x + .5) / ss, (y + .5) / ss); h0[o] = r[0]; C[o * 3] = r[1][0]; C[o * 3 + 1] = r[1][1]; C[o * 3 + 2] = r[1][2]; A[o] = r[2]; M[o] = r[3]; G[o] = r[4] ?? 0; }
	const blur = (a, r) => { const t = new Float32Array(a.length), u = new Float32Array(a.length); for (const [src, dst, st, n, m] of [[a, t, 1, w, h], [t, u, w, h, w]]) for (let j = 0; j < m; j++) { const b = st === 1 ? j * w : j; let s = 0; for (let i = -r; i <= r; i++) s += src[b + clamp(i, 0, n - 1) * st]; for (let i = 0; i < n; i++) { dst[b + i * st] = s / (2 * r + 1); s += src[b + clamp(i + r + 1, 0, n - 1) * st] - src[b + clamp(i - r, 0, n - 1) * st]; } } return u; }, B = blur(blur(h0, 4 * ss), 4 * ss), AB = shadow ? blur(blur(A, shadow * ss), shadow * ss) : null;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const o = y * w + x, a = A[o]; let sh = 0; if (AB) sh = AB[at(x - shadow * ss * .5 | 0, y - shadow * ss | 0)] * .55; const O = ((y / ss | 0) * W + (x / ss | 0)) * 4, q = 1 / (ss * ss); if (a <= 0) { out[O + 3] += sh * q; for (let k = 0; k < 3; k++) out[O + k] += [.10, .06, .04][k] * sh * q; continue; }
		const dx = (h0[at(x + 1, y)] - h0[at(x - 1, y)]) * ss * .5 * amp, dy = (h0[at(x, y + 1)] - h0[at(x, y - 1)]) * ss * .5 * amp, n = norm([-dx, dy, 1]), dif = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / .62, ao = clamp(1 + (h0[o] - B[o]) * .10 * amp, .45, 1.12); let s = 1; for (let t = 1; t < 9; t++) { const p = at(Math.round(x + L[0] * t * ss * 1.4), Math.round(y - L[1] * t * ss * 1.4)); if (h0[p] > h0[o] + t * 1.05 / amp) { s = .55; break; } }
		const hv = norm([L[0], L[1], L[2] + 1]), sp = Math.max(0, n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) ** 22 * G[o] * s, S = dif * s * ao, dk = clamp(1 - S * .92);
		let ink = 0; const m = M[o]; if (contour) for (const p of [at(x + ss * contour | 0, y), at(x, y + ss * contour | 0)]) if (M[p] !== m) ink = .85; const e = Math.hypot(dx, dy); if (e > 3.4) ink = Math.max(ink, .45); ink = Math.max(ink, hatch(x / ss, y / ss, dk, -.85, spacing) * hk);
		for (let k = 0; k < 3; k++) { let c = C[o * 3 + k] * (mix([.42, .36, .36][k], [1.05, .99, .90][k], clamp(S))) * (1 + (S > 1 ? (S - 1) * .35 : 0)) + sp * [1, .88, .6][k]; c *= 1 + (fbm(x / ss * .22, y / ss * .22, 2) - .5) * .16; c = mix(tone(c), INK[k], ink); out[O + k] += (c * a + (1 - a) * sh * .06) * q; } out[O + 3] += (a + (1 - a) * sh) * q;
	}
	png(`${dir}/${name}.png`, W, H, (x, y, p) => { const o = (y * W + x) * 4, a = out[o + 3]; for (let k = 0; k < 3; k++) p[k] = a > 0 ? out[o + k] / a : 0; p[3] = a; }, true);
}
const rr = (x, y, cx, cy, hx, hy, r) => { const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };

// gilded frame, nine-slice 72
relief('frame', 288, 288, (x, y) => {
	const d = -rr(x, y, 144, 144, 138, 138, 10), cx = x < 144 ? 36 : 252, cy = y < 144 ? 36 : 252, r = Math.hypot(x - cx, y - cy), an = Math.atan2(y - cy, x - cx); if (r < 33) { const p = Math.abs(Math.cos(an * 4)), pr = 21 + 10 * p; if (r < pr) { const h = r < 8 ? 9 + Math.sqrt(64 - r * r) * .7 : 10 + 4 * Math.sin((r - 8) / (pr - 8) * Math.PI) * p - (Math.abs(Math.sin(an * 4)) < .12 ? 2 : 0); return [h, r < 8 ? RED : GOLD, 1, r < 8 ? 9 : 8, r < 8 ? .8 : .55]; } }
	if (d < 0) return [0, WAL, 0, 0]; if (d < 6) return [Math.sqrt(9 - (d - 3) ** 2 > 0 ? 9 - (d - 3) ** 2 : 0) * 1.3 + 2, GOLD, 1, 1, .5]; if (d < 24) { const g = fbm((x + y) * .05 + 3, (x < 72 || x > 216 ? x : y) * .35, 3); return [6 + 4 * Math.sin((d - 6) / 18 * Math.PI), WAL.map(c => c * (.75 + g * .55)), 1, 2, .12]; }
	if (d < 31) { const t = (x < 72 || x > 216 ? y : x) % 9 - 4.5, q = Math.hypot(t, d - 27.5); return [2 + (q < 3.4 ? Math.sqrt(11.6 - q * q) * 1.4 : 0), GOLD, 1, q < 3.5 ? 3 : 4, .5]; } if (d < 34) return [1, WAL.map(c => c * .5), 1, 5]; return [0, WAL, 0, 0];
});
// enamel buttons, nine-slice 30
for (const [n, c] of [['red', RED], ['blue', BLUE], ['cream', [.90, .80, .60]], ['off', [.66, .58, .46]]]) relief(`btn-${n}`, 120, 96, (x, y) => { const d = -rr(x, y, 60, 48, 57, 45, 14); if (d < 0) return [0, GOLD, 0, 0]; if (d < 7) return [Math.sqrt(Math.max(0, 12.2 - (d - 3.5) ** 2)) * 1.25 + 2, n === 'off' ? [.5, .42, .30] : GOLD, 1, 1, .55]; if (d < 9) return [.5, c.map(v => v * .55), 1, 2]; const k = smooth(9, 17, d); return [1 + 3.2 * k, c.map(v => v * (1.10 - y / 96 * .22 + (fbm(x * .12, y * .12, 3) - .5) * .18)), 1, 3, .22]; }, { hk: .15 });
// walnut bar
relief('bar', 1920, 80, (x, y) => { const g = fbm(x * .010, y * .28, 4), k = fbm(x * .04, y * .9, 2); if (y > 78.5) return [0, GOLD, 0, 0]; if (y > 71) { const t = x % 10 - 5, q = Math.hypot(t, y - 74.7); return [1 + (q < 3.4 ? Math.sqrt(11.6 - q * q) * 1.3 : 0), q < 3.5 ? GOLD : WAL.map(v => v * .6), 1, q < 3.5 ? 2 : 3, .5]; } if (y > 68) return [3, GOLD, 1, 4, .4]; return [g * 5 - (y < 3 ? 0 : 0), WAL.map(v => v * (.52 + g * .55 + (k - .5) * .2)), 1, 1, .06]; }, { contour: 1, hk: .12, ss: 2 });
// parchment sheet
png(`${dir}/paper.png`, 900, 640, (x, y, p) => { const a = fbm(x * .010, y * .010, 4), b = fbm(x * .08, y * .08, 3), f = noise(x * .5, y * .06) * .5 + noise(x * .05, y * .6) * .5, e = Math.min(x, y, 899 - x, 639 - y) + (fbm(x * .03, y * .03, 3) - .5) * 60, k = .985 + (a - .5) * .16 + (b - .5) * .06 + (f - .5) * .05 + (hash(x, y) - .5) * .025, c = mix3([.955 * k, .89 * k, .745 * k], [.80, .65, .42], smooth(50, -20, e) * .55); p[0] = c[0]; p[1] = c[1]; p[2] = c[2]; });
// compass rose with a crown at north
relief('rose', 420, 460, (x, y) => {
	const cx = 210, cy = 250, X = x - cx, Y = y - cy, r = Math.hypot(X, Y), a = Math.atan2(X, -Y);
	const kx = Math.abs(X), ky = -(Y + 193); if (ky > -4 && ky < 6 && kx < 26) return [6, GOLD, 1, 20, .5]; if (ky >= 6 && ky < 24 + 10 * (1 - Math.abs((kx % 17.4) - 8.7) / 8.7 * 1.0 * -1) - 10 && kx < 27 + ky * .22) { const q = Math.abs((kx % 17.4) - 0); return [5 + 2 * Math.cos(kx * .3), GOLD, 1, 20, .5]; } for (const bx of [-29, 0, 29]) if (Math.hypot(X - bx, ky - (bx ? 33 : 37)) < 5) return [8, RED, 1, 21, .8];
	const pt = (n, off, R0, w) => { const st = TAU / n, k = Math.round((a - off) / st), da = a - off - k * st, px = r * Math.cos(da), py = r * Math.sin(da); if (px < 0 || px > R0) return null; const hw = px < w * 1.4 ? px / 1.4 : (R0 - px) / (R0 - w * 1.4) * w; if (Math.abs(py) > hw) return null; return { k: ((k % n) + n) % n, side: py > 0 ? 1 : 0, h: (hw - Math.abs(py)) * .55 }; };
	if (r < 13) return [14 + Math.sqrt(169 - r * r) * .5, GOLD, 1, 30, .8]; let q = pt(4, 0, 186, 34); if (q) return [10 + q.h, q.side ? [.95, .87, .68] : q.k === 0 ? RED : BLUE, 1, 1 + q.side, .2]; q = pt(4, TAU / 8, 150, 28); if (q) return [6 + q.h, q.side ? [.95, .87, .68] : [.80, .55, .20], 1, 3 + q.side, .3]; q = pt(8, TAU / 16, 122, 17); if (q) return [3 + q.h, q.side ? [.93, .84, .64] : [.40, .24, .13], 1, 5 + q.side];
	if (r > 126 && r < 143) { const t = ((a / TAU * 64) % 1 + 1) % 1, b = Math.floor(((a / TAU * 32) % 32 + 32) % 32); if (r < 129.5 || r > 139.5) return [3.5, GOLD, 1, 7, .5]; return [1.6, b & 1 ? [.94, .87, .70] : [.30, .19, .12], 1, 8 + (b & 1)]; } if (r <= 126) return [0, [.88, .79, .58], .82, 10]; return [0, PAP, 0, 0];
}, { shadow: 5 });
// strapwork cartouche: scrolls, shells and a cartouche field for lettering
relief('cartouche', 720, 460, (x, y) => {
	const X = Math.abs(x - 360), Y = y - 232, aY = Math.abs(Y); const field = rr(X, aY, 0, 0, 252, 128, 40);
	const vol = (vx, vy, R0, dir) => { const dx = X - vx, dy = Y - vy, r = Math.hypot(dx, dy); if (r > R0) return null; const an = Math.atan2(dy * dir, dx), s = ((r / R0 * 2.3 - an / TAU) % 1 + 1) % 1; if (r < R0 * .17) return [20, RED, 1, 12, .8]; return [13 + 7 * Math.sin(s * Math.PI) * (.5 + .5 * r / R0), s < .12 ? BLUE : GOLD.map((c, i) => c * [1, .97, .9][i]), 1, s < .12 ? 11 : 10, .4]; };
	for (const v of [[292, -128, 48, 1], [292, 128, 48, -1], [128, -172, 34, -1], [128, 172, 34, 1]]) { const q = vol(...v); if (q) return q; }
	// crest: shell and crown above, mask-free pendant below
	const kx = X, ky = -(Y + 170); if (kx < 60 && ky > -4 && ky < 8) return [19, GOLD, 1, 20, .6]; if (ky >= 8 && ky < 32 + Math.abs((kx % 40) - 20) / 20 * 14 - (kx < 20 ? 0 : 0) && kx < 59 + ky * .12) { const near = Math.abs(((kx + 20) % 40) - 20); return [16 + 3 * Math.cos(kx * .16), near < 5 && ky > 14 && ky < 26 ? BLUE : GOLD, 1, near < 5 && ky > 14 && ky < 26 ? 22 : 20, .6]; } for (const b of [0, 40]) if (Math.hypot(kx - b, ky - 50) < 7.5) return [22, RED, 1, 21, .9];
	const sy = Y - 150, sr = Math.hypot(X, sy), sa = Math.atan2(X, sy); if (sy > -6 && sr < 62 * (1 - .10 * Math.abs(Math.sin(sa * 5.5)))) { const f = Math.cos(sa * 11); return [12 + 4 * f + 5 * Math.sin(sr / 62 * Math.PI), mix3([.92, .80, .56], [.80, .42, .26], smooth(30, 62, sr)), 1, 25, .3]; }
	if (field < -34) return [2, [.945, .88, .72], 1, 1]; if (field < -28) return [7, GOLD, 1, 2, .6]; if (field < -6) { const t = Math.atan2(Y, X), b = Math.sin((X + aY * 1.2) * .19); return [8 + 4 * Math.sin((field + 28) / 22 * Math.PI), b > .72 ? GOLD : BLUE, 1, b > .72 ? 4 : 3, .25]; } if (field < 0) return [9, GOLD, 1, 5, .6];
	// straps that run between the scrolls
	const top = Math.abs(aY - 158 + 10 * Math.cos(X * .028)); if (top < 13 && X < 300) return [10 + Math.sqrt(169 - top * top) * .35, [.72, .27, .16], 1, 6, .15]; const sd = Math.abs(X - 300 - 14 * Math.cos(Y * .024)); if (sd < 14 && aY < 130) return [10 + Math.sqrt(196 - sd * sd) * .35, [.72, .27, .16], 1, 7, .15]; return [0, GOLD, 0, 0];
}, { shadow: 7, spacing: 3.8 });
