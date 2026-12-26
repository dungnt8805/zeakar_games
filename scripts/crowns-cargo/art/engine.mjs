// Crowns & Cargo art engine: a small software renderer with a coloured-engraving finish.
// Everything is drawn by this code: meshes -> G-buffer -> sun, shadow and sky light -> watercolour + ink lines.
import zlib from 'node:zlib';
import { writeFileSync } from 'node:fs';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
	const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
	fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
	const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
	return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
}
export function fbm(x, y, o = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; const nx = x * 1.6 + y * 1.2 + 7.3; y = y * 1.6 - x * 1.2 + 3.1; x = nx; } return s / t; }

export class Scene {
	constructor() { this.P = []; this.N = []; this.UV = []; this.M = []; this.G = []; this.mats = []; this.L = []; this.g = 1; }
	mat(m) { m = typeof m === 'string' ? { c: hex(m) } : { ...m, c: typeof m.c === 'string' ? hex(m.c) : m.c ?? [1, 1, 1] }; this.mats.push(m); return this.mats.length - 1; }
	tri(a, b, c, m, ua = [0, 0], ub = [0, 0], uc = [0, 0], na, nb, nc) {
		if (!na) { na = nb = nc = norm(cross(sub(b, a), sub(c, a))); }
		this.P.push(...a, ...b, ...c); this.N.push(...na, ...nb, ...nc); this.UV.push(...ua, ...ub, ...uc); this.M.push(m); this.G.push(this.g);
	}
	quad(a, b, c, d, m, w = 1, h = 1, u0 = 0, v0 = 0) { this.tri(a, b, c, m, [u0, v0], [u0 + w, v0], [u0 + w, v0 + h]); this.tri(a, c, d, m, [u0, v0], [u0 + w, v0 + h], [u0, v0 + h]); }
	/** f(u, v) -> point; smooth normals */
	patch(f, nu, nv, m, us = 1, vs = 1) {
		const p = [], n = [], e = 1e-3;
		for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
			const u = i / nu, v = j / nv, q = f(u, v); p.push(q);
			n.push(norm(cross(sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))))));
		}
		const id = (i, j) => j * (nu + 1) + i, uv = (i, j) => [i / nu * us, j / nv * vs];
		for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
			const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
			this.tri(p[a], p[b], p[c], m, uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), n[a], n[b], n[c]);
			this.tri(p[a], p[c], p[d], m, uv(i, j), uv(i + 1, j + 1), uv(i, j + 1), n[a], n[c], n[d]);
		}
	}
	box(x0, y0, z0, x1, y1, z1, m, top = m) {
		const w = x1 - x0, h = y1 - y0, d = z1 - z0;
		this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], m, w, h);
		this.quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], m, w, h);
		this.quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], m, d, h);
		this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], m, d, h);
		this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], top, w, d);
	}
	tube(a, b, ra, rb, m, n = 8) {
		const d = norm(sub(b, a)), s = norm(cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), t = cross(d, s), len = Math.hypot(...sub(b, a));
		for (let i = 0; i < n; i++) {
			const q = k => { const an = k / n * TAU, c = Math.cos(an), si = Math.sin(an); return add(mul(s, c), mul(t, si)); }, n0 = q(i), n1 = q(i + 1);
			const p0 = add(a, mul(n0, ra)), p1 = add(a, mul(n1, ra)), p2 = add(b, mul(n1, rb)), p3 = add(b, mul(n0, rb));
			this.tri(p0, p1, p2, m, [i / n, 0], [(i + 1) / n, 0], [(i + 1) / n, len], n0, n1, n1); this.tri(p0, p2, p3, m, [i / n, 0], [(i + 1) / n, len], [i / n, len], n0, n1, n0);
			if (rb > .01) this.tri(p3, p2, b, m); if (ra > .01) this.tri(p1, p0, a, m);
		}
	}
	/** surface of revolution about y: profile [[r, y], ...] */
	lathe(cx, cy, cz, profile, m, n = 16) {
		for (let j = 0; j + 1 < profile.length; j++) {
			const [r0, y0] = profile[j], [r1, y1] = profile[j + 1], sl = norm([y1 - y0, r0 - r1, 0]);
			for (let i = 0; i < n; i++) {
				const a = i / n * TAU, b = (i + 1) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
				const na = [ca * sl[0], sl[1], sa * sl[0]], nb = [cb * sl[0], sl[1], sb * sl[0]];
				const A = [cx + ca * r0, cy + y0, cz + sa * r0], B = [cx + cb * r0, cy + y0, cz + sb * r0], C = [cx + cb * r1, cy + y1, cz + sb * r1], D = [cx + ca * r1, cy + y1, cz + sa * r1];
				if (r0 > 1e-4) this.tri(A, B, C, m, [i / n, y0], [(i + 1) / n, y0], [(i + 1) / n, y1], na, nb, nb);
				if (r1 > 1e-4) this.tri(A, C, D, m, [i / n, y0], [(i + 1) / n, y1], [i / n, y1], na, nb, na);
			}
		}
	}
	line(a, b, w = .05, c = [.2, .13, .08]) { this.L.push([...a, ...b, w, c, this.g]); }
	/** hanging line */
	sag(a, b, s, w, c, n = 8) { let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = add(mul(a, 1 - t), mul(b, t)); q[1] -= s * 4 * t * (1 - t); this.line(p, q, w, c); p = q; } }
	/** instance another scene */
	add(o, { yaw = 0, pos = [0, 0, 0], scale = 1, pitch = 0, roll = 0 } = {}) {
		const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
		const rot = (x, y, z) => { let y1 = y * cr - z * sr, z1 = y * sr + z * cr, x1 = x * cp - y1 * sp; y1 = x * sp + y1 * cp; return [x1 * cy - z1 * sy, y1, x1 * sy + z1 * cy]; };
		const base = this.mats.length; this.mats.push(...o.mats);
		for (let i = 0; i < o.P.length; i += 3) { const p = rot(o.P[i], o.P[i + 1], o.P[i + 2]), n = rot(o.N[i], o.N[i + 1], o.N[i + 2]); this.P.push(p[0] * scale + pos[0], p[1] * scale + pos[1], p[2] * scale + pos[2]); this.N.push(...n); }
		for (const u of o.UV) this.UV.push(u); for (const m of o.M) this.M.push(m + base);
		const gb = this.g + 1; let mx = 0; for (const g of o.G) { this.G.push(g + gb); if (g > mx) mx = g; } this.g = gb + mx + 1;
		for (const l of o.L) this.L.push([...add(mul(rot(l[0], l[1], l[2]), scale), pos), ...add(mul(rot(l[3], l[4], l[5]), scale), pos), l[6] * scale, l[7], l[8] + gb]);
	}
}

export function camera({ pos, target, fov = 40, shift = [0, 0] }) {
	const f = norm(sub(target, pos)), r = norm(cross([0, 1, 0], f)), u = cross(f, r), k = 1 / Math.tan(fov * Math.PI / 360);
	return { pos, f, r, u, k, shift, ray(sx, sy, W, H) { const x = ((sx + .5) / W * 2 - 1 - shift[0]) * W / H / k, y = (1 - (sy + .5) / H * 2 - shift[1]) / k; return norm(add(f, add(mul(r, x), mul(u, y)))); },
		project(p, W, H) { const d = sub(p, pos), z = dot(d, f); return [((dot(d, r) / z * k * H / W + shift[0]) + 1) / 2 * W, (1 - (dot(d, u) / z * k + shift[1])) / 2 * H, z]; } };
}

export function raster(S, cam, W, H, { mirror = false, lineMin = .9, near = .5, skipMat } = {}) {
	const iw = new Float32Array(W * H), tid = new Int32Array(W * H).fill(-1), B1 = new Float32Array(W * H), B2 = new Float32Array(W * H), n = S.M.length, P = S.P, { r, u, f, k, pos, shift } = cam, my = mirror ? -1 : 1;
	const X = [0, 0, 0], Y = [0, 0, 0], Q = [0, 0, 0];
	const proj = (i, j) => {
		const dx = P[i] - pos[0], dy = P[i + 1] * my - pos[1], dz = P[i + 2] - pos[2], z = dx * f[0] + dy * f[1] + dz * f[2]; Q[j] = z;
		X[j] = ((dx * r[0] + dy * r[1] + dz * r[2]) / z * k * H / W + shift[0] + 1) * .5 * W; Y[j] = (1 - ((dx * u[0] + dy * u[1] + dz * u[2]) / z * k + shift[1])) * .5 * H;
	};
	for (let t = 0; t < n; t++) {
		if (skipMat && skipMat(S.M[t], t)) continue;
		proj(t * 9, 0); proj(t * 9 + 3, 1); proj(t * 9 + 6, 2);
		if (Q[0] < near || Q[1] < near || Q[2] < near) continue;
		const x0 = X[0], y0 = Y[0], x1 = X[1], y1 = Y[1], x2 = X[2], y2 = Y[2], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
		if (Math.abs(area) < 1e-9) continue;
		const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - .5)), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), yb = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - .5));
		if (xa > xb || ya > yb) continue;
		const i0 = 1 / Q[0], i1 = 1 / Q[1], i2 = 1 / Q[2], ia = 1 / area;
		for (let y = ya; y <= yb; y++) for (let x = xa, o = y * W + xa; x <= xb; x++, o++) {
			const px = x + .5, py = y + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * ia, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * ia, w0 = 1 - w1 - w2;
			if (w0 < 0 || w1 < 0 || w2 < 0) continue;
			const w = w0 * i0 + w1 * i1 + w2 * i2;
			if (w > iw[o]) { iw[o] = w; tid[o] = t; B1[o] = w1 * i1 / w; B2[o] = w2 * i2 / w; }
		}
	}
	S.L.forEach((l, li) => {
		const pj = (x, y, z) => { const d = [x - pos[0], y * my - pos[1], z - pos[2]], zz = dot(d, f); return [((dot(d, r) / zz * k * H / W + shift[0]) + 1) * .5 * W, (1 - (dot(d, u) / zz * k + shift[1])) * .5 * H, zz]; };
		const a = pj(l[0], l[1], l[2]), b = pj(l[3], l[4], l[5]); if (a[2] < near || b[2] < near) return;
		const zm = (a[2] + b[2]) / 2, hw = Math.max(l[6] * k * H / zm * .25, lineMin / 2), dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy || 1e-6;
		const xa = Math.max(0, Math.floor(Math.min(a[0], b[0]) - hw)), xb = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + hw)), ya = Math.max(0, Math.floor(Math.min(a[1], b[1]) - hw)), yb = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + hw));
		for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
			const t = clamp(((x + .5 - a[0]) * dx + (y + .5 - a[1]) * dy) / len2), ex = a[0] + dx * t - x - .5, ey = a[1] + dy * t - y - .5;
			if (ex * ex + ey * ey > hw * hw) continue;
			const w = mix(1 / a[2], 1 / b[2], t), o = y * W + x; if (w * 1.0005 > iw[o]) { iw[o] = w; tid[o] = -2 - li; }
		}
	});
	return { iw, tid, B1, B2, W, H, mirror };
}

function depthMap(S, dir, size, skip) {
	const d = norm(dir), s = norm(cross(Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0], d)), t = cross(d, s), P = S.P, n = P.length / 3; let lo = [1e9, 1e9], hi = [-1e9, -1e9];
	const A = new Float32Array(n), B = new Float32Array(n), C = new Float32Array(n);
	for (let i = 0, k = 0; i < n; i++, k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; A[i] = x * s[0] + y * s[1] + z * s[2]; B[i] = x * t[0] + y * t[1] + z * t[2]; C[i] = x * d[0] + y * d[1] + z * d[2]; if (A[i] < lo[0]) lo[0] = A[i]; if (A[i] > hi[0]) hi[0] = A[i]; if (B[i] < lo[1]) lo[1] = B[i]; if (B[i] > hi[1]) hi[1] = B[i]; }
	const sx = (size - 2) / (hi[0] - lo[0]), sy = (size - 2) / (hi[1] - lo[1]), map = new Float32Array(size * size).fill(-1e9);
	for (let q = 0; q < n; q += 3) {
		if (skip && skip(S.M[q / 3])) continue;
		const x0 = (A[q] - lo[0]) * sx, y0 = (B[q] - lo[1]) * sy, x1 = (A[q + 1] - lo[0]) * sx, y1 = (B[q + 1] - lo[1]) * sy, x2 = (A[q + 2] - lo[0]) * sx, y2 = (B[q + 2] - lo[1]) * sy, ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
		if (Math.abs(ar) < 1e-9) continue; const ia = 1 / ar;
		const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), xb = Math.min(size - 1, Math.floor(Math.max(x0, x1, x2) - .5)), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), yb = Math.min(size - 1, Math.floor(Math.max(y0, y1, y2) - .5));
		for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
			const w1 = ((x + .5 - x0) * (y2 - y0) - (x2 - x0) * (y + .5 - y0)) * ia, w2 = ((x1 - x0) * (y + .5 - y0) - (x + .5 - x0) * (y1 - y0)) * ia; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
			const c = C[q] * (1 - w1 - w2) + C[q + 1] * w1 + C[q + 2] * w2, o = y * size + x; if (c > map[o]) map[o] = c;
		}
	}
	return { d, vis(x, y, z, bias) { const a = ((x * s[0] + y * s[1] + z * s[2]) - lo[0]) * sx | 0, b = ((x * t[0] + y * t[1] + z * t[2]) - lo[1]) * sy | 0; if (a < 0 || b < 0 || a >= size || b >= size) return 1; return x * d[0] + y * d[1] + z * d[2] + bias >= map[b * size + a] ? 1 : 0; }, texel: Math.max(1 / sx, 1 / sy) };
}

export function lights(S, { sun, sunCol = [1.32, 1.0, .66], sky = [.40, .46, .62], ground = [.34, .27, .2], n = 28, size = 3072, aoSize = 1024, skipShadow }) {
	const sm = depthMap(S, sun, size, skipShadow), ao = [];
	for (let i = 0; i < n; i++) { const y = Math.sqrt((i + .5) / n) * .97 + .02, a = i * 2.39996, r = Math.sqrt(1 - y * y); ao.push(depthMap(S, [Math.cos(a) * r, y, Math.sin(a) * r], aoSize, skipShadow)); }
	return { sm, ao, sun: norm(sun), sunCol, sky, ground };
}

const O = { r: 0, g: 0, b: 0, ink: 0, glow: 0 };
/** G-buffer -> colour (display space), shade for hatching, ink from edges and textures */
export function shade(S, cam, R, LT, { haze = [.93, .80, .62], hazeK = 0, inkCol = [.20, .115, .07], bgInk = true, edge = 1, lineW = 1, shadowTint = [1, 1, 1] } = {}) {
	const { W, H, iw, tid, B1, B2 } = R, my = R.mirror ? -1 : 1, col = new Float32Array(W * H * 3), dark = new Float32Array(W * H), ink = new Float32Array(W * H), ang = new Float32Array(W * H), NX = new Float32Array(W * H), NY = new Float32Array(W * H), NZ = new Float32Array(W * H), { sm, ao, sun, sunCol, sky, ground } = LT, P = S.P, N = S.N, UV = S.UV, sb = sm.texel * 1.6, ab = ao[0]?.texel * 1.2;
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const o = y * W + x, t = tid[o]; if (t === -1) continue;
		const z = 1 / iw[o], hz = 1 - Math.exp(-z * hazeK);
		if (t < -1) { const c = S.L[-2 - t][7]; for (let k = 0; k < 3; k++) col[o * 3 + k] = mix(c[k], haze[k], hz * .9); continue; }
		const b1 = B1[o], b2 = B2[o], b0 = 1 - b1 - b2, q = t * 9, uq = t * 6, m = S.mats[S.M[t]];
		const X = P[q] * b0 + P[q + 3] * b1 + P[q + 6] * b2, Y = P[q + 1] * b0 + P[q + 4] * b1 + P[q + 7] * b2, Z = P[q + 2] * b0 + P[q + 5] * b1 + P[q + 8] * b2;
		let nx = N[q] * b0 + N[q + 3] * b1 + N[q + 6] * b2, ny = N[q + 1] * b0 + N[q + 4] * b1 + N[q + 7] * b2, nz = N[q + 2] * b0 + N[q + 5] * b1 + N[q + 8] * b2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		if (nx * (X - cam.pos[0]) + ny * (Y - my * cam.pos[1]) + nz * (Z - cam.pos[2]) > 0) { nx = -nx; ny = -ny; nz = -nz; }
		NX[o] = nx; NY[o] = ny; NZ[o] = nz;
		O.r = m.c[0]; O.g = m.c[1]; O.b = m.c[2]; O.ink = 0; O.glow = 0; O.bump = 0;
		if (m.tex) m.tex(UV[uq] * b0 + UV[uq + 2] * b1 + UV[uq + 4] * b2, UV[uq + 1] * b0 + UV[uq + 3] * b1 + UV[uq + 5] * b2, O, X, Y, Z, z);
		const ndl = nx * sun[0] + ny * sun[1] + nz * sun[2]; let dif = Math.max(0, ndl), sh = 0, back = m.trans ? Math.max(0, -ndl) * m.trans : 0;
		const sg = ndl >= 0 ? 1 : -1;
		if (dif > 0 || back > 0) { const bx = X + nx * sb * sg, by = Y + ny * sb * sg, bz = Z + nz * sb * sg, e = sm.texel * .7; sh = (sm.vis(bx, by, bz, sb) + sm.vis(bx + e, by, bz, sb) + sm.vis(bx, by + e, bz, sb) + sm.vis(bx - e, by, bz + e, sb) + sm.vis(bx, by - e, bz - e, sb)) / 5; }
		let am = 0, aw = 0; for (let i = 0; i < ao.length; i++) { const d = ao[i].d, w = Math.max(0, nx * d[0] + ny * d[1] + nz * d[2] + .25); if (!w) continue; aw += w; am += w * ao[i].vis(X + nx * ab, Y + ny * ab, Z + nz * ab, ab); }
		am = aw ? am / aw : .3; const up = .5 + .5 * ny, amb = (.35 + .65 * am) * (.35 + .65 * am * .9 + .1), S1 = (dif * 1.0 + back) * sh;
		const lit = k => S1 * sunCol[k] + mix(ground[k] * (.4 + .6 * am), sky[k] * amb, up * .75 + .2);
		let cr = O.r * lit(0), cg = O.g * lit(1), cb = O.b * lit(2);
		if (m.gloss) { const vx = cam.pos[0] - X, vy = cam.pos[1] - Y, vz = cam.pos[2] - Z, vl = Math.hypot(vx, vy, vz), hx = vx / vl + sun[0], hy = vy / vl + sun[1], hh = vz / vl + sun[2], hl = Math.hypot(hx, hy, hh), sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hh) / hl), 24) * m.gloss * sh; cr += sp; cg += sp * .85; cb += sp * .55; }
		cr += O.glow; cg += O.glow * .72; cb += O.glow * .34;
		const D = clamp(1 - (S1 * .95 + amb * .42 * (.5 + up * .5)) - O.glow);
		col[o * 3] = mix(cr, haze[0], hz); col[o * 3 + 1] = mix(cg, haze[1], hz); col[o * 3 + 2] = mix(cb, haze[2], hz);
		dark[o] = (m.nohatch ? 0 : D) * (1 - hz * .85); ink[o] = Math.min(1, O.ink) * (1 - hz * .8);
		ang[o] = m.hatch ?? (Math.abs(ny) > .75 ? 0.05 : Math.abs(nx) > Math.abs(nz) ? 1.15 : -.85);
	}
	// contour lines
	const E = new Float32Array(W * H), G = S.G, gid = t => t < -1 ? -5 : t === -1 ? -1 : G[t];
	const step = Math.max(1, Math.round(lineW));
	for (let y = 0; y < H - step; y++) for (let x = 0; x < W - step; x++) {
		const o = y * W + x, a = tid[o]; if (a < -1) continue;
		for (let k = 0; k < 2; k++) {
			const p = k ? o + step * W : o + step, b = tid[p]; if (b === a || b < -1) continue; if (!bgInk && (a === -1 || b === -1)) continue;
			let e = 0; const ga = gid(a), gb = gid(b);
			if (a === -1 || b === -1) e = 1; else {
				const za = 1 / iw[o], zb = 1 / iw[p]; if (Math.abs(za - zb) > .02 * Math.min(za, zb) + .15) e = 1; else if (ga !== gb) e = .8; else { const d = NX[o] * NX[p] + NY[o] * NY[p] + NZ[o] * NZ[p]; if (d < .8) e = Math.min(.8, (.8 - d) * 2 + .3); }
			}
			if (e) { const z = 1 / Math.max(iw[o], iw[p]), f = 1 - (1 - Math.exp(-z * hazeK)) * .85; e *= f * edge; const near = iw[o] > iw[p] ? o : p; E[near] = Math.max(E[near], e); if (lineW > 1.5) E[near + (k ? 1 : W)] = Math.max(E[near + (k ? 1 : W)] || 0, e * .8); }
		}
	}
	for (let i = 0; i < E.length; i++) if (E[i] > ink[i]) ink[i] = E[i];
	return { W, H, col, dark, ink, ang, tid, iw, inkCol };
}

/** box downsample by integer factor */
export function down(a, W, H, ch, f) {
	const w = W / f | 0, h = H / f | 0, r = new Float32Array(w * h * ch), k = 1 / (f * f);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) { let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += a[((y * f + j) * W + x * f + i) * ch + c]; r[(y * w + x) * ch + c] = s * k; }
	return r;
}
/** Kuwahara: turns smooth shading into brush-like patches */
export function kuwahara(col, W, H, R, mask) {
	const out = new Float32Array(col.length);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const o = (y * W + x) * 3; if (mask && !mask[y * W + x]) continue; let best = 1e9, br = col[o], bg = col[o + 1], bb = col[o + 2];
		for (let q = 0; q < 4; q++) {
			const sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1; let r = 0, g = 0, b = 0, l2 = 0, l1 = 0, n = 0;
			for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) { if (i * i + j * j > R * R + 1) continue; const xx = x + sx * i, yy = y + sy * j; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const p = yy * W + xx; if (mask && !mask[p]) continue; const cr = col[p * 3], cg = col[p * 3 + 1], cb = col[p * 3 + 2], l = cr * .35 + cg * .5 + cb * .15; r += cr; g += cg; b += cb; l1 += l; l2 += l * l; n++; }
			if (n < 3) continue; const v = l2 / n - (l1 / n) ** 2; if (v < best) { best = v; br = r / n; bg = g / n; bb = b / n; }
		}
		out[o] = br; out[o + 1] = bg; out[o + 2] = bb;
	}
	return out;
}
/** hatching amount 0..1 at a pixel: line width follows darkness */
export function hatch(x, y, d, a, s) {
	if (d <= .16) return 0;
	const wob = (noise(x * .02, y * .02) - .5) * s * 1.6, c = (x * Math.sin(a) + y * Math.cos(a) + wob) / s, t = Math.abs((c - Math.floor(c)) * 2 - 1), brk = noise(x * .06 + 9, y * .06), th = clamp((d - .16) * 1.05) * (.75 + .5 * brk);
	let v = clamp((th - t) * s * .45);
	if (d > .62) { const c2 = (x * Math.sin(a + 1.25) + y * Math.cos(a + 1.25) + wob) / (s * 1.1), t2 = Math.abs((c2 - Math.floor(c2)) * 2 - 1); v = Math.max(v, clamp((clamp((d - .58) * 1.1) - t2) * s * .45)); }
	return v;
}
export const paper = (x, y) => 1 + (fbm(x * .35, y * .35, 2) - .5) * .040 + (hash(x | 0, y | 0) - .5) * .035 + (noise(x * .011, y * .013) - .5) * .05;

export function png(path, W, H, get, alpha = false) {
	const ch = alpha ? 4 : 3, raw = Buffer.alloc((W * ch + 1) * H), p = [0, 0, 0, 1];
	for (let y = 0; y < H; y++) { let o = y * (W * ch + 1) + 1; for (let x = 0; x < W; x++) { get(x, y, p); for (let c = 0; c < ch; c++) raw[o++] = clamp(p[c]) * 255 + .5 | 0; } }
	const table = png.t ??= Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
	const crc = b => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
	const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, d.length + 8)), d.length + 8); return b; };
	const hd = Buffer.alloc(13); hd.writeUInt32BE(W); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = alpha ? 6 : 2;
	writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 4 })), chunk('IEND', Buffer.alloc(0))]));
}
