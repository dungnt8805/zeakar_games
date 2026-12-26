// Shared bake helpers: sprite and picture finishing (watercolour + hatching + ink), and PNG -> WebP through the project's headless Chrome helper.
import { raster, shade, down, kuwahara, hatch, paper, clamp, mix } from './engine.mjs';

/** colour, dark, ink at supersampled size -> finished picture in display space */
export function finish(sh, ss, { spacing = 4.2, brush = 3, hatchK = .42, inkK = .92, ink = [.19, .105, .06], sat = 1.08, gamma = 1, gain = 1, vig = 0 } = {}) {
	const { W, H } = sh, w = W / ss | 0, h = H / ss | 0, al = new Float32Array(W * H); for (let i = 0; i < al.length; i++) al[i] = sh.tid[i] !== -1 || sh.full ? 1 : 0;
	const pre = new Float32Array(W * H * 3), hi = new Float32Array(W * H);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (!al[o]) continue; for (let k = 0; k < 3; k++) pre[o * 3 + k] = sh.col[o * 3 + k]; const e = sh.ink[o] * inkK * (.72 + .28 * Math.sin(x * .013 + y * .021) ** 2), t = hatch(x / ss, y / ss, sh.dark[o], sh.ang[o], spacing) * hatchK; hi[o] = Math.max(e, t); }
	const A = down(al, W, H, 1, ss), C = down(pre, W, H, 3, ss), I = down(hi, W, H, 1, ss), D = down(sh.dark, W, H, 1, ss), mask = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) if (A[i] > .01) { mask[i] = 1; for (let k = 0; k < 3; k++) C[i * 3 + k] /= A[i]; I[i] /= A[i]; }
	const K = brush ? kuwahara(C, w, h, brush, mask) : C;
	return { w, h, A, D, I, rgb(x, y, p) { const o = y * w + x, g = paper(x, y), a = I[o]; let r = mix(K[o * 3], C[o * 3], .3), gg = mix(K[o * 3 + 1], C[o * 3 + 1], .3), b = mix(K[o * 3 + 2], C[o * 3 + 2], .3); const l = r * .3 + gg * .55 + b * .15; r = tone(mix(l, r, sat)) * g; gg = tone(mix(l, gg, sat)) * g; b = tone(mix(l, b, sat)) * g; if (gamma !== 1 || vig) { const vx = x / w - .5, vy = y / h - .5, vv = gain * (1 - vig * Math.min(1, (vx * vx * 1.6 + vy * vy * 1.9) * 1.6)); r = Math.pow(Math.max(0, r), gamma) * vv; gg = Math.pow(Math.max(0, gg), gamma) * vv; b = Math.pow(Math.max(0, b), gamma * 1.03) * vv; } p[0] = mix(r, ink[0], a); p[1] = mix(gg, ink[1], a); p[2] = mix(b, ink[2], a); p[3] = A[o]; return p; } };
}
export const tone = x => x < .7 ? x : .7 + (1 - Math.exp(-(x - .7) / .34)) * .32;
import { noise, fbm, norm, add as vadd, mul as vmul, smooth, mix3, dot, hash } from './engine.mjs';

/** evening sky for a view ray: banked clouds lit by the sun, returns [r,g,b,dark] */
export function eveningSky(d, { sun, top = [.36, .52, .60], mid = [.93, .78, .55], low = [.98, .66, .38], cover = .5, seed = 0, scale = 1, rise = 1.9, lit = [1.03, .92, .73], shadeC = [.60, .50, .52], glow = [1, .86, .55], rays = 0 } = {}) {
	const e = clamp(d[1] * rise), az = Math.atan2(d[0], d[2]); let c = e < .30 ? mix3(low, mid, smooth(0, .30, e)) : mix3(mid, top, smooth(.30, .95, e));
	const s = Math.max(0, dot(d, sun)); c = mix3(c, glow, s ** 5 * .7); let dark = smooth(.35, 1, e) * .42;
	const u = az * 3.1 * scale + seed, v = d[1] * 9.5 * scale / (1 + d[1] * 1.2), f = (a, b) => fbm(a + fbm(a * 1.7, b * 1.7, 2) * .5, b * 1.35, 5), den = f(u, v), band = smooth(.02, .12, d[1]) * (1 - smooth(.62, .95, d[1])), th = mix(.66, .44, cover), a = smooth(th, th + .10, den) * band;
	if (a > 0) { const l = clamp((den - f(u + (sun[0] < 0 ? -.10 : .10), v + .14)) * 5 + .55), cl = mix3(shadeC, lit, l), k = mix3(cl, low, .25 * (1 - e)); c = mix3(c, k, a * .9); dark = mix(dark, (1 - l) * .62, a); }
	if (rays) { const ry = d[1] - sun[1] - .16, rx = az - Math.atan2(sun[0], sun[2]); if (ry < 0) { const an = rx / (-ry + .06), q = smooth(.40, .75, noise(an * 5.2 + 3, .5)) * smooth(1.5, .7, Math.abs(an)) * smooth(0, -.05, ry) * smooth(-.42, -.10, ry) * rays; c = mix3(c, glow, q); dark *= 1 - q; } }
	return [c[0], c[1], c[2], dark];
}

/** renders geometry over a calm river with real mirrored reflections */
export function riverScene(S, cam, W, H, LT, { sky, deep = [.10, .27, .32], hazeK = .0020, haze = [.95, .80, .60], lineW = 2, waterY = 0, edge = 1, rough = 1 }) {
	const R = raster(S, cam, W, H, { lineMin: 1.7 }), sh = shade(S, cam, R, LT, { hazeK, haze, lineW, edge }), M = raster(S, cam, W, H, { mirror: true, lineMin: 1.7 }), ms = shade(S, cam, M, LT, { hazeK, haze, lineW: 1 }); sh.full = true;
	const cy = cam.pos[1] - waterY, out = [0, 0, 0];
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const o = y * W + x, d = cam.ray(x, y, W, H); let zw = 1e9, t = 0; if (d[1] < -1e-4) { t = -cy / d[1]; zw = t * dot(d, cam.f); }
		const zg = R.tid[o] === -1 ? 1e9 : 1 / R.iw[o];
		if (zg <= zw && zg < 1e9) continue;
		if (zw > 6000) { const c = sky(d); for (let k = 0; k < 3; k++) sh.col[o * 3 + k] = c[k]; sh.dark[o] = c[3]; sh.ang[o] = .02; sh.ink[o] = 0; continue; }
		const X = cam.pos[0] + d[0] * t, Z = cam.pos[2] + d[2] * t, far = clamp(t / 260), sc = 1 / (1 + t * .012);
		const w1 = noise(X * .22, Z * .75) - .5, w2 = noise(X * .7 + 9, Z * 2.1) - .5, w3 = noise(X * .06, Z * .2 + 5) - .5, nx = (w1 + w2 * .7) * rough, nz = (noise(X * .22 + 40, Z * .75) - .5 + w2 * .6) * rough;
		const mx = clamp(Math.round(x + nx * W * .020 * (.4 + sc)), 0, W - 1), myy = clamp(Math.round(y + (nz + .1) * H * .055 * (.35 + sc)), 0, H - 1), mo = myy * W + mx;
		if (M.tid[mo] === -1) { const c = sky(norm([d[0] + nx * .1, -d[1] + Math.abs(nz) * .22, d[2]])); out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; } else for (let k = 0; k < 3; k++) out[k] = ms.col[mo * 3 + k] * .85;
		const F = clamp(.30 + .62 * Math.pow(1 - Math.min(1, -d[1] * 2.2), 2.2) + w3 * .25), sh2 = 1 + (w1 + w2) * .5; for (let k = 0; k < 3; k++) sh.col[o * 3 + k] = mix(deep[k] * sh2, out[k] * [.96, .98, .97][k], F);
		// engraved wavelets, spaced by perspective
		const V = Math.log(t) * 34, row = Math.floor(V), f = V - row, U = X / t * 46, n1 = noise(U * .55 + row * 7.31, row * 3.7), curve = .5 + .32 * Math.sin(U * 1.1 + row * 2.4) * noise(U * .3, row + .5), th = (n1 - .50) * .75; let ink = th > 0 && Math.abs(f - curve) < th * .5 ? .55 : 0; if (n1 > .80 && Math.abs(f - curve - .30) < .06) for (let k = 0; k < 3; k++) sh.col[o * 3 + k] = mix(sh.col[o * 3 + k], [1, .9, .68][k], .4);
		sh.ink[o] = ink * (1 - far * .75); sh.dark[o] = clamp(.32 - F * .2 - w1 * .4) * .6; sh.ang[o] = .02; const hz = 1 - Math.exp(-t * hazeK * .8); for (let k = 0; k < 3; k++) sh.col[o * 3 + k] = mix(sh.col[o * 3 + k], haze[k], hz);
	}
	return sh;
}
