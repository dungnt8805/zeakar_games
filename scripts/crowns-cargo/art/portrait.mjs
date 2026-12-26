// Portraits: sculpted as signed distance fields on real head measurements (1 unit = 11.8 cm), lit by the evening sun, finished as coloured engravings.
// node portrait.mjs W H ss out.png who[:expression] [x,y,h frame]   people and expressions are described in cast.mjs
// LIVE=1 in the environment: brushwork on the skin and more light in the eyes (cover of the site's list, and a test). Without it nothing changes.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { clamp, mix, mix3, smooth, noise, fbm, norm, png, TAU } from './engine.mjs';
import { finish } from './bake.mjs';
import { person } from './cast.mjs';
const { sqrt, abs, max, min, sin, cos, exp, floor, atan2 } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
const smin = (a, b, k) => { k *= 1.45; const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k * (1 / 6); }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / c / c) ** 2); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const sph = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); };

// who: a person of cast.mjs with an expression, e.g. ines:amused
const who = isMainThread ? process.argv[6] ?? 'ines:calm' : workerData.view, F = person(who), P = F.pose, LIVE = +(process.env.LIVE ?? 0), LS = (F.light?.[0] ?? -1) < 0 ? -1 : 1;
const cy = cos(P.hy), sy = sin(P.hy), cp = cos(P.hp), sp = sin(P.hp), cr = cos(P.hr), sr = sin(P.hr), bc = cos(P.by), bs = sin(P.by);
// world (x right, y up, z to the viewer) -> head space
const [HW, HH, HL] = F.head ?? [1, 1, 1], HS = min(HW, HH, HL), FW = P.fwd ?? 0; // skull: width, height, length
const toHead = (x, y, z) => { y += .8; z += .1 - FW; let a = x * cy - z * sy, c = x * sy + z * cy, b = y; const b1 = b * cp - c * sp, c1 = b * sp + c * cp; b = b1; c = c1; const a1 = a * cr - b * sr; b = a * sr + b * cr; return [a1 / HW, (b - .8 + .5) / HH - .5, (c - .1) / HL]; };
const dirHead = (x, y, z) => { const o = toHead(0, -.8, -.1), p = toHead(x, y - .8, z - .1); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };
const EX = F.eye.x, EY = .045, EZ = F.eye.z, ER = .118, gaze = dirHead(...norm(P.gaze)), EW = F.eye.w, MW = F.mouth.w, MY = F.mouth.y;

const curve = (pts, n) => { const at = t => { const k = min(pts.length - 2, floor(t)), f = t - k, q = i => pts[clamp(i, 0, pts.length - 1)], [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)]; return a.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f * f + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f * f * f)); }; return Array.from({ length: n + 1 }, (_, i) => at(i / n * (pts.length - 1))); };
let SH = 0, M = 0; // material of the nearest surface: 1 skin 2 eye 3 hair 4 hat 5 band 6 shirt 7 coat 8 gold 9 scarf 10 leather 11 feather
// eye opening in the face plane: negative inside. s = -1 inner corner, 1 outer corner
const lidUp = (s, q) => F.eye.up * (max(0, 1 - s * s)) ** .72 * (1 - .16 * s) * (1 + (q < 0 ? F.eye.asym : -F.eye.asym)) + F.eye.tilt * s, lidLo = s => -F.eye.lo * (max(0, 1 - s * s)) ** .85 * (1 + .18 * s) + F.eye.tilt * s;
const lipLine = x => MY + F.mouth.lift * (abs(x) / MW) ** 1.8 + F.mouth.asym * x * smooth(0, MW, abs(x));
function skin(x, y, z) {
	const ax = abs(x), sx = sqrt(x * x + .0006), J = F.jaw, N = F.nose, C = F.cheek;
	let d = ell(x, y - .30, z + .13, .665, .70, .84);
	d = smin(d, ell(x, y - .24, z - .10, .515, .50, .555), .16);
	d = smin(d, ell(x, y + .14, z - .10, .465, .62, .515), .18);
	// jaw: ramus, body, chin
	d = smin(d, cap(ax, y, z, .515, -.02, -.02, J.w, J.y, .04, .085, .10), .14);
	d = smin(d, cap(ax, y, z, J.w, J.y, .04, J.cw, J.cy + .02, .47, .10, .085), .15);
	d = smin(d, ell(x, y - J.cy, z - J.cz, J.cw + .07, .095, .105), .11);
	// flesh of cheek and mouth, then the cheekbone over it
	d = smin(d, ell(ax - .27, y + .36, z - .33, .19, .27, C.fat), .22);
	d = smin(d, ell(x, y + .49, z - .435, .255, .235, .185), .22);
	d = smin(d, cap(ax, y, z, .285, -.135, .495, .535, -.045, .16, C.bone, C.bone * .85), .13);
	d = smin(d, ell(ax - .30, y + .20 - F.smile * .03, z - .50, .10, .075, .06 + F.smile * .035), .12);
	if (F.stout) { d = smin(d, ell(ax - .33, y + .56, z - .24, .21, .23, .27), .16); d = smin(d, ell(x, y + .90, z - .16, .36, .15 * F.stout, .33), .14); }
	// brow
	d = smin(d, cap(sx, y, z, .05, .165, .600, .36, .185, .455, F.brow.ridge, F.brow.ridge * .9), .10);
	d = smax(d, -ell(ax - EX + .012, y - EY + .004, z - EZ - .215, .155, .092, .115), .10);
	// nose: root, bridge, tip, wings
	d = smin(d, cap(x, y, z, N.bend * .3, .125, .598, N.bend, -.055, N.hump, .040, .050), .115);
	d = smin(d, cap(x, y, z, N.bend, -.055, N.hump, 0, N.y + .035, N.tip - .045, .050, .054), .09);
	d = smin(d, ell(x, y - N.y - .012, z - N.tip + .050, .064, .052, .058), .06);
	d = smin(d, ell(sx - N.wing, y - N.y + .010, z - N.tip + .145, .042, .042, .070), .038);
	d = smax(d, -ell(sx - N.wing * .62, y - N.y + .048, z - N.tip + .105, .022, .014, .034), .016);
	d = smax(d, -cap(x, y, z, 0, N.y - .085, .730, 0, MY + .070, .690, .008, .012), .05);
	// fold from nose to mouth
	d = smax(d, -(cap(ax, y, z, N.wing + .060, N.y + .01, .668, MW + .055, MY + .02, .580, .004, .004) - F.fold * .010), .05 + .03 * (1 - F.fold));
	// lips
	const ly = y - lipLine(x), hw = MW, op = F.mouth.open;
	d = smin(d, ell(sx - hw * .30, ly - .030 - op * .4, z - .622, hw * .62, F.mouth.up * .80, .050), .060);
	d = smin(d, ell(x, ly + .044 + op, z - .614, hw * .60, F.mouth.lo * .74, .060), .050);
	d = smax(d, -cap(sx, ly + op * .5, z, 0, 0, .690, hw, 0, .575, .003 + op * .7, .002), .022);
		d = smax(d, -ell(x, y - MY + .125, z - .695, .13, .030, .050), .06);
	// lids
	const qx = ax - EX, qy = y - EY, qz = z - EZ, s = qx / EW, ball = sph(qx, qy, qz, ER + .020), u = lidUp(s, x), l = lidLo(s), open = max(qy - u, l - qy, abs(qx) - EW) * .8;
	d = smin(d, max(ball, -open), .030);
	if (F.eye.bag) d = smin(d, ell(qx - .01, qy + .088, qz - .095, .105, .030, .040), .035);
	d = max(d, -max(open, -qz));
	// neck, its two cords, the throat
	const K = F.neck; d = smin(d, cap(x, y, z, 0, -.55, -.20, 0, -1.85, -.36, K, K * 1.10), .12);
	d = smin(d, cap(ax, y, z, .43, -.50, -.22, .10, -1.50, .03, .050, .050), .16); if (F.throat) d = smin(d, ell(x, y + 1.10, z - .09, .07, .10, .07), .08);
	const ex = ax - .600, ey = y + .06, ez = z + .06; if (ex > -.25) { let e = ell(ex - ez * -.30, ey - ez * -.15, ez, .050, .165, .100); e = smax(e, -ell(ex - .055, ey - .02, ez - .02, .04, .11, .06), .03); d = smin(d, e, .04); }
	return d;
}
const strands = (s, a) => (sin(s * 46 + sin(a * 5) * 1.4) * .5 + sin(s * 95 + a * 9) * .3 + sin(s * 23 - a * 3) * .5);
function hair(x, y, z) {
	const H = F.hair, ax = abs(x);
	if (H.type === 'curls') { // H.v: how full, H.len: how far down the sides
		const v = H.v ?? .05, q = 11 / (1 + v * 3), cu = (noise(x * q + 7 + z * 3, y * q + z * q * .8) - .5) * (.015 + v * .75) + (noise(x * 31 + z * 9, y * 31 - z * 17) - .5) * .022; let d = ell(x, y - .27 - v * .4, z + .17, .675 + v, .735 + v, .87 + v) - cu; const cut = ell(x, y + .36 - H.line, z - .66, .60, .885 - H.line * .3, .74); d = smax(d, -cut + (noise(x * 21 + 5, y * 21) - .5) * .05, .03); return smax(d, -(y + (H.len ?? .10) + z * .35), .06 + v * .4); } let d = ell(x, y - .27, z + .17, .735, .78, .92); if (d < .5) d += strands(H.flow ? atan2(x, y - .05) * .62 : y * .82 - z * .46 + ax * .25, z + x) * .0085 - (H.flow ? (H.vol ?? 0) * smooth(.2, .9, y) : 0) - (H.tousle ? max(-.1, noise(atan2(x, y - .05) * 5.5 + z * 1.6, z * 2.3 + 4) - .35) * H.tousle + (noise(atan2(x, y - .05) * 13 + z * 3, z * 4) - .3) * H.tousle * .3 : 0);
	const cut = ell(x, y + .36 - H.line, z - .66, .60, .885, .74); d = smax(d, -cut + (H.flow ? (noise(atan2(x, y) * 34, z * 9) - .5) * .030 + (noise(atan2(x, y) * 7, 3) - .5) * .05 : 0), H.flow ? .03 : .06); d = smax(d, -(y + .60 - z * -.35), .1);
	if (H.type === 'short') { d = smax(d, -(y + .10 - z * -.35), .06); if (H.pate) d = smax(d, -max(hypot(x / .50, (z - .12) / .80) - 1, -(y - .20)) * .45, .025); if (H.knot) d = min(d, H.pate ? cap(x, y, z, 0, .90, -.66, 0, 1.10, .10, .105, .085) + strands(x * 2.4, y) * .006 : ell(x, y - 1.12, z + .14, .155, .17, .155) + strands(atan2(x, z + .14) * .4, y) * .012, hypot(hypot(x, z + (H.pate ? .55 : .14)) - (H.pate ? .07 : .10), y - (H.pate ? .95 : .985)) - .030); if (H.tail) d = smin(d, cap(x, y, z, 0, -.02, -.98, 0, -.62, -1.16, .13, .05) + strands(x * 2, y) * .01, .08); return d; }
	if (H.type === 'long') { // hair to the shoulders, parted, slightly waved
		for (const s of [-1, 1]) { const wv = .05 * sin(y * 5 + s) * smooth(.1, -1, y), X = x - s * (.60 + .10 * smooth(0, -1.2, y)) + wv * s, Z = z + .16 - wv, ph = atan2(X, Z), en = .10 * sin(ph * 5 + s) + .05 * sin(ph * 11), q = ell(X, y + .47 - en, Z, .20 + .03 * sin(y * 7 + s * 2), .98, .47), t = (sin(ph * 14 + y * 2) * .012 + sin(ph * 31 + y * 3) * .006) * smooth(.3, -.3, y); d = smin(d, smax(q + t, y - .42, .1), .08); } return d; }
	for (const s of [-1, 1]) { const q = cap(x, y, z, s * .625, .10, .08, s * .60, -.36, -.42, .12, .19) + strands((y + z * -.9) * .9, x * 3) * .008; d = smin(d, q, .10); }
	if (H.crown) { const R0 = ell(x, y - .22, z + .17, .72, .77, .90), yy = y - .66 + z * .30, a = atan2(x, z + .17), w = .145; for (let i = 0; i < 2; i++) { const ph = a * 11 + i * Math.PI, q = hypot((R0 - .06 - .04 * cos(ph)) , yy - .075 * sin(ph)) - w * .62; if (q < d) d = min(d, q + sin(ph * 5 + yy * 30) * .004); } }
	if (H.bun) d = min(d, ell(x, y - .52, z + .92, .27, .25, .24) + strands(atan2(x, y - .52) * .5, z) * .012);
	return smin(d, ell(x, y + .52, z + .62, .42, .32, .30), .16);
}
// beard and moustache: how far the hair stands off the skin
function beard(x, y, z) {
	const B = F.beard; if (!B || z < -.1 || y > .1) return 0; const ax = abs(x), ly = y - lipLine(x) * .999; let t = 0;
	if (B.tash) { const c = .062 + .02 * (1 - ax / MW) + (B.curl ?? 0) * max(0, ax - .1), w = .036 * smooth(MW + .08, MW - .06, ax) * smooth(.004, .035, ax); t = max(t, B.tash * smooth(1, .3, abs(ly - c + ax * .22) / max(w, .001)) * (w > .003 ? 1 : 0)); }
	if (B.chin) t = max(t, B.chin * smooth(1, .2, hypot(ax / B.cw, (y - F.jaw.cy - .03) / B.ch)) * smooth(-.07, -.10, ly));
	if (B.full) { const yb = -.66 + .62 * clamp((ax - .17) / .38) ** .75, jaw = smooth(yb + .05, yb - (B.thin ? .22 : .07), y) * mix(1, smooth(-.080, -.15, ly), smooth(.27, .15, ax)); t = max(t, B.full * (B.thin ? mix(B.thin, 1, smooth(-.32, -.82, y)) : 1) * jaw * smooth(-1.02 + ax * .5, -.86 + ax * .35, y) * (B.thin ? smooth(-.12, .30, z) : smooth(.0, .12, z + .12))); }
	return t;
}
const braidPts = [[-.46, -.66, -.52], [-.66, -.98, -.26], [-.82, -1.28, .16], [-.86, -1.62, .47], [-.84, -2.04, .66], [-.82, -2.46, .74]];
let bAl = 0, bPh = 0;
// a real plait: three strands on a figure of eight around a hanging line
const BR = curve(braidPts, 24);
function braid(x, y, z) {
	const b = max(x + .34, y + .50, -3.05 - y, -1.45 - x); if (b > .26) return SH ? 9 : b; let best = 9, al = 0, len = 0, bi = 0, bt = 0;
	for (let i = 0; i < 24; i++) { const a = BR[i], e = BR[i + 1], dx = e[0] - a[0], dy = e[1] - a[1], dz = e[2] - a[2], L = sqrt(dx * dx + dy * dy + dz * dz), px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (L * L)), q = hypot(px - dx * t, py - dy * t, pz - dz * t); if (q < best) { best = q; al = len + t * L; bi = i; bt = t; } len += L; }
	const a = BR[bi], e = BR[bi + 1], cx = x - mix(a[0], e[0], bt), cyy = y - mix(a[1], e[1], bt), cz = z - mix(a[2], e[2], bt), dy = (e[1] - a[1]), dz = e[2] - a[2], l = hypot(dy, dz), w = cz * (-dy / l) + cyy * (dz / l), k = al / len, sc = mix(1.12, .70, k); let d = 9;
	for (let i = 0; i < 3; i++) { const ph = al * 9.6 / mix(1, .82, k) + i * TAU / 3, sx = .082 * sc * sin(ph), sz = .046 * sc * sin(2 * ph), ux = cx - sx, uz = w - sz, q = hypot(ux, uz * 1.05) - .082 * sc; if (q < d) { d = q; bAl = al * 9 - cos(ph) * 2; bPh = ux * 20 + uz * 6 + i * 3 - cos(ph) * al * 0; } }
	d = d * .72 + sin(bPh * 6) * .0022; const n = braidPts[5]; d = max(d, best - .3);
	const tf = cap(x, y, z, n[0], n[1] - .03, n[2], n[0] + .05, n[1] - .46, n[2], .074, .012) + strands((x - n[0]) * 2.4, y * .6) * .010 + max(0, n[1] - .40 + .4 * sin((x - n[0]) * 70) * .1 - y) * .8; if (tf < d) { bPh = (x - n[0]) * 26; d = tf; } return d;
}
const locks = (F.hair.locks ?? []).map(p => curve(p, 11)), LR = Array.from({ length: 12 }, (_, i) => .040 * (1 - i / 11.5) ** .8 + .003);
function lock(x, y, z) { if (!locks.length) return 9; const b = max(.28 - abs(x), -1.0 - y, y - .62, z - .75, .0 - z); if (b > .26) return SH ? 9 : b; let d = 9; for (const L of locks) { if (L[5][0] * x < 0) continue; for (let i = 0; i < 11; i++) { const p = L[i], q = L[i + 1]; d = min(d, cap(x, y, z, p[0], p[1], p[2], q[0], q[1], q[2], LR[i], LR[i + 1])); } } return d === 9 ? .3 : d + sin((x * .9 + z * .4) * 150 + y * 9) * .003; }
// hat space: tilted
const HA = F.hat ?? {}, HT = HA.tilt ?? 0, HP = HA.pitch ?? 0, hc = cos(HT), hs = sin(HT), pc = cos(HP), ps = sin(HP);
function hatSpace(x, y, z) { y -= .56; z += .14; const a = x * hc - y * hs; let b = x * hs + y * hc; const c = z * pc - b * ps * -1 * -1; b = b * pc + z * ps; return [a, b, c]; }
const crownR = y => HA.r - HA.taper * clamp(y / HA.h) - (HA.pinch ?? 0) * smooth(.2, 1, y / HA.h) ** 2;
function hat(X, Y, Z) {
	if (HA.type === 'cap') { const [x, y, z] = hatSpace(X, Y, Z); return max(abs(ell(x, y + .29, z + .03, .775, .82, .965)) - .024, -(y - HA.y + .10 * z)) * .9 - .012 * smooth(.09, .03, abs(y - HA.y + .10 * z - .06)); }
	if (HA.type === 'scarf') { const [x, y, z] = hatSpace(X, Y, Z), v = HA.vol ?? 0, k = y - HA.y - .16 * z, fo = .016 * sin(y * 16 + x * 7 + sin(z * 5) * 1.5) + .010 * sin(y * 29 - x * 13 + z * 11); let d = max(abs(ell(x, y + .29 - v * .9, z + .03 + v * .5, .765 + v * .5, .82 + v, .955 + v * .5) + fo) - .028, -k) * .8; if (HA.roll) d = smin(d, hypot(ell(x, y + .29, z + .03, .77, .82, .96) - HA.roll * .6, (k - HA.roll) * .8) - HA.roll * (1 + .16 * sin(atan2(x, z) * 9 + y * 24)), .03) * .8; const s = HA.knot ?? 0; if (s) { d = smin(d, ell(x - s * .66, y - .10, z + .42, .13, .12, .13) + .012 * sin(y * 50), .04); for (const [l, o] of [[.62, .05], [.46, -.06]]) { const t = clamp((.10 - y) / l), w = .05 + .10 * t; d = min(d, max(abs(x - s * (.74 + .06 * sin(t * 5 + o * 20))) - .022, abs(z + .46 + o * 1.6 + .10 * t) - w, y - .12, -(y - .10 + l)) * .7); } } return d; }
	if (HA.type === 'wrap') { // a long cloth wound round the head: rolls that cross over the brow, a soft crown above, the end tucked in at the side
		const [x, y, z] = hatSpace(X, Y, Z), v = HA.vol ?? .1, E = ell(x, y + .29 - v * .5, z + .05, .735, .80 + v * .6, .93), k = y - HA.y - .16 * z; if (E > .5) return E - .2;
		let d = max(ell(x, y + .12 - v * .5, z + .16 + v * .5, .80 + v * .5, .74 + v * .7, .92 + v * .4) + (.014 * sin(x * 9 + z * 5 + sin(y * 6) * 1.2) + .008 * sin(x * 21 - y * 8)) * smooth(.1, .4, y), -k);
		for (const [y0, t, w, r] of [[.03, .20, .125, .125], [.17, -.30, .130, .155], [.32, .26, .125, .165], [.47, -.20, .12, .150]]) { const c = k - y0 - t * x + .02 * sin(x * 5 + y0 * 20), f = .007 * sin(c * 42 + sin(x * 4 + y0 * 9) * 1.5); d = smin(d, (hypot(max(0, E) / r, c / w) - 1) * r * .8 + f, .010); }
		const s = HA.knot ?? 0; if (s) { const tx = x - s * .62, ty = y - .16, tz = z - .42, a = atan2(tx, ty); d = smin(d, ell(tx, ty, tz, .17, .15, .15) + .016 * sin(a * 5 + tz * 16), .012); d = smin(d, ell(tx * .85 - ty * .5 * s, ty * .85 + tx * .5 * s - .20, tz + .06, .085, .20, .10) + .010 * sin(tx * 50), .02); }
		return d * .72; }
	if (HA.type === 'beret') { const [x, y, z] = hatSpace(X, Y, Z), a = atan2(x, z), top = ell(x - .16, y - .13 + .10 * x, z + .10, 1.06 + .03 * sin(a * 3), .26, 1.08) - .010 * sin(a * 11 + 1) * smooth(.4, 1, hypot(x, z)), bd = max(abs(ell(x, y + .29, z + .03, .765, .82, .955)) - .035, -(y + .10 - .10 * z), y - .16); return smin(top, bd, .05) * .8; }
	const [x, y, z] = hatSpace(X, Y, Z), r = hypot(x, z * .97), a = atan2(x, z), R = HA.R + .04 * sin(a * 3 + 1);
	const lift = HA.lift * smooth(.75, 1.5, r) * (.35 + .65 * (.5 - .5 * cos(a * 2)) + .55 * max(0, cos(a - .15)) ** 2) + .02 * sin(a * 5 + 1) * smooth(.9, 1.5, r) - .03;
	const brim = max(abs(y - lift) - .024, r - R) * .72;
	let crown = smax(r - crownR(y) - .012 * sin(a * 3 + y * 5), y - HA.h + .06 * x + (HA.dent ?? 0) * exp(-((x / .22) ** 2)), .13); crown = max(crown, -y - .03) * .85;
	return smin(brim, crown, .07);
}
function band(X, Y, Z) { const [x, y, z] = hatSpace(X, Y, Z), r = hypot(x, z * .97); return max(abs(r - crownR(y) - .005) - .028, abs(y - .135) - .085) * .8; }
const FEA = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return HA.fea ? HA.fea(t) : [-.50 - .62 * t - .42 * t * t, .20 + 1.05 * t - 1.02 * t * t, .60 - .95 * t]; });
let fAl = 0, fAc = 0, fT = 0; // plume coordinates of the last query, used by paint()
function feather(X, Y, Z) {
	const [x, y, z] = hatSpace(X, Y, Z), bd = max(-1.75 - x, x + .22, y - (HA.fea ? 1.9 : .75), .0 - y); if (bd > .26) return SH ? 9 : bd; let best = 9, al = 0, ac = 0, az = 0, len = 0;
	for (let i = 0; i < 20; i++) { const a = FEA[i], b = FEA[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = sqrt(dx * dx + dy * dy + dz * dz), px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (l * l)), ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, d = sqrt(ex * ex + ey * ey + ez * ez); if (d < best) { best = d; fT = (i + t) / 20; al = len + t * l; const q = sqrt(dx * dx + dy * dy); ac = (ex * -dy + ey * dx) / q; az = sqrt(max(0, d * d - ac * ac)); } len += l; }
	const s = ac < 0 ? 1.12 : .92, fr = noise(al * 26 - abs(ac) * 16 + (ac < 0 ? 40 : 0), 3), w = (.035 + (HA.fw ?? .205) * sin(clamp(fT * .93 + .05) ** .72 * Math.PI) ** .65) * s * (.72 + .34 * fr); fAl = al; fAc = ac;
	return max(abs(ac) - w, az - .030 * (1 - abs(ac) / .3) - .012 * sin(al * 60 - abs(ac) * 42) * smooth(0, .06, abs(ac)), .0 + best - .3) * .62;
}
function body(x, y, z) { // body space
	const ax = abs(x); let d = cap(ax, y, z, .25, -1.82, -.36, .98, -2.10, -.34, .26, .30); d = smin(d, ell(x, y + 2.75, z + .22, .93, 1.05, .60), .35); d = smin(d, ell(ax - .34, y + 2.62, z - .16, .36, .40, .30), .30); d = smin(d, cap(ax, y, z, 1.08, -2.18, -.34, 1.30, -3.5, -.12, .31, .29), .14); return d;
}
const UP = F.up ?? .30, SW = F.shoulders, toBody = (x, y, z) => [(x * bc - z * bs) / SW, y - UP, (x * bs + z * bc) / 1.06];
const openW = y => F.open * (.13 + .34 * smooth(-2.9, -1.75, y));
// things people carry: F.props = [{ k: cap|box|ring|ball|hand, on: head (else body), c: colour, ... }]
const rotM = ([a, b, c] = [0, 0, 0]) => { const X = [cos(a), sin(a)], Y = [cos(b), sin(b)], Q = [cos(c), sin(c)]; return (x, y, z) => { let t = x * Q[0] + y * Q[1]; y = y * Q[0] - x * Q[1]; x = t; t = x * Y[0] - z * Y[1]; z = z * Y[0] + x * Y[1]; x = t; t = y * X[0] + z * X[1]; z = z * X[0] - y * X[1]; return [x, t, z]; }; };
const PROPS = (F.props ?? []).map(q => ({ ...q, R: rotM(q.rot), C: q.k === 'cap' ? q.a.map((v, i) => (v + q.b[i]) / 2) : q.p, B: q.k === 'cap' ? hypot(q.a[0] - q.b[0], q.a[1] - q.b[1], q.a[2] - q.b[2]) / 2 + max(q.r, q.r2 ?? 0) : q.k === 'box' ? hypot(...q.s) : q.k === 'ring' ? q.R0 + q.r : q.k === 'ball' ? max(...q.s) : .5 }));
let PI = null;
function prop(q, X, Y, Z) { // distance to one of them
	if (q.k === 'cap') { const d = cap(X, Y, Z, ...q.a, ...q.b, q.r, q.r2 ?? q.r); if (!q.flat) return d; const ab = q.a.map((v, i) => q.b[i] - v), l = hypot(...ab), t = ((X - q.a[0]) * ab[0] + (Y - q.a[1]) * ab[1] + (Z - q.a[2]) * ab[2]) / l; return max(d, -t, t - l); }
	const [x, y, z] = q.R(X - q.p[0], Y - q.p[1], Z - q.p[2]);
	if (q.k === 'box') { const e = q.e ?? .02, a = abs(x) - q.s[0] + e, b = abs(y) - q.s[1] + e, c = abs(z) - q.s[2] + e; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - e; }
	if (q.k === 'ring') return hypot(hypot(x, y) - q.R0, z) - q.r;
	if (q.k === 'ball') return ell(x, y, z, ...q.s);
	// a closed hand, knuckles to the viewer; m mirrors it; point: the first finger is straight
	const S = q.size ?? 1, u = x * (q.m ?? 1) / S, v = y / S, w = z / S; let d = ell(u - .01, v, w - .01, .155, .175, .10); for (let i = 0; i < 4; i++) { const fy = .125 - i * .083, l = [0, .02, .01, -.02][i]; d = i === 0 && q.point ? smin(d, cap(u, v, w, .10, fy, .07, -.34, fy + .10, .10, .050, .036), .02) : min(smin(d, cap(u, v, w, .12, fy, .06, -.02 - l, fy, .135, .052, .047), .012), cap(u, v, w, -.02 - l, fy, .135, -.12, fy - .01, .06, .047, .042)); } return smin(d, cap(u, v, w, .08, .12, .08, -.07, .19, .13, .052, .042), .02) * S;
}
let BD = 0;
function map(X, Y, Z) {
	let d = 1e9; M = 0; const h = toHead(X, Y, Z), hx = h[0], hy = h[1], hz = h[2], near = hypot(hx, hy - .15, hz);
	if (near < 2.7) {
		let e = skin(hx, hy, hz); d = e; M = 1; if (F.beard && e < .3) { const t = beard(hx, hy, hz); if (t > .004) { const q = e - t - strands(hx * 1.3 + hy * .35, hz + hy) * .010 * smooth(.01, .04, t); if (F.hair.type === 'curls') { const g = e - t - (noise(hx * 30, hy * 30 + hz * 12) - .5) * .028 * smooth(.01, .05, t); if (g < d) { d = g * .8; M = 13; } } else if (q < d) { d = q * .8; M = 13; } } }
		if (near < 1.6) { e = min(sph(hx - EX, hy - EY, hz - EZ, ER), sph(hx + EX, hy - EY, hz - EZ, ER)); if (e < d) { d = e; M = 2; } }
		if (F.hair.type !== 'none') { e = min(hair(hx, hy, hz), lock(hx, hy, hz)); if (e < d) { d = e; M = 3; } }
		if (HA.type) { e = hat(hx, hy, hz); if (e < d) { d = e; M = 4; } if (HA.type === 'brim') { e = band(hx, hy, hz); if (e < d) { d = e; M = 5; } } if (HA.plume) { e = feather(hx, hy, hz); if (e < d) { d = e; M = 11; } }
			if (HA.badge) { const [bx, by, bz] = hatSpace(hx, hy, hz); e = max(hypot(bx + .60, by - .14, bz - .50) - .10, -(hypot(bx + .66, by - .14, bz - .56) - .05)); if (e < d) { d = e; M = 8; } } }
		if (F.ring && hx * F.ring > 0) { const ring = hypot(hypot(abs(hx) - .645, hy + .300) - .052, hz + .06) - .012; if (ring < d) { d = ring; M = 8; } }
		for (const q of PROPS) if (q.on === 'head') { const c = hypot(hx - q.C[0], hy - q.C[1], hz - q.C[2]) - q.B; if (c > .25) { if (c < d) d = c; continue; } e = prop(q, hx, hy, hz) * .9; if (e < d) { d = e; M = 16; PI = q; } }
		if (F.specs) { const sx = abs(hx), q = hypot(hypot(sx - EX, hy - EY + .055) - .150, hz - .735 + sx * .22) - .011, br = cap(sx, hy, hz, 0, EY + .0, .775, EX - .145, EY - .035, .725, .011, .011), tm = cap(sx, hy, hz, EX + .15, EY - .03, .645, .62, EY + .0, .05, .010, .010); e = F.cord ? min(q, br) : min(q, br, tm); if (e < d) { d = e; M = 8; }
			if (F.cord) { e = min(cap(sx, hy, hz, EX + .15, EY - .05, .650, .655, -.02, .08, .016, .016), cap(sx, hy, hz, .655, -.02, .08, .60, -.36, .10, .016, .016), sph(sx - .60, hy + .42, hz - .10, .040)); if (e < d) { d = e; M = 20; } }
			if (F.thread) { const tx = hx + EX - .15; e = min(hypot(tx, hy - EY + .035, hz - .73) - .030 - .006 * sin(tx * 260), cap(hx, hy, hz, -EX + .16, -.03, .735, -EX + .22, -.13, .76, .008, .006)); if (e < d) { d = e; M = 20; } } }
		d *= HS;
	} else d = (near - 2.3) * HS;
	if (Y < -.4) {
		let e; if (F.hair.type === 'braid') { e = braid(X, Y, Z); if (e < d) { d = e; M = 3; BD = bPh; } const T = braidPts[5], ty = Y - T[1] - .02, tie = max(hypot(X - T[0], Z - T[2]) - .088 - .010 * sin(ty * 70), abs(ty) - .075) * .85; if (tie < d) { d = tie; M = 9; } }
		const [x, y, z] = toBody(X, Y, Z), b = body(x, y, z), ax = abs(x), w = openW(y);
		const fold = (sin(y * 9 + x * 6 + sin(x * 4) * 2) * .010 + sin(y * 17 - ax * 9) * .005) * (F.inner ? .3 : 1);
		e = b - .015 - fold * 1.2 - (F.inner ? .02 : .035) * exp(-(((ax - .06) / .05) ** 2)); e = max(e, (y + 1.72 - .10 * ax)); if (e < d) { d = e * .9; M = F.inner && !(F.push && ax > .8) ? 14 : 6; }
		if (F.inner) for (let i = 0; i < 9; i++) { const by = -1.95 - i * .20, r = hypot(x, y - by); if (r < .2 && z > 0) { e = max(r - .040, abs(b - .05) - .035); if (e * .9 < d) { d = e * .9; M = 8; } } }
		const cf = sin(y * 4 + ax * 7 + 1.5 * sin(ax * 3)) * .014 * smooth(.5, 1, ax) + sin(y * 11 - ax * 15) * .006; e = smax(b - .085 - cf, -(ax - w + (z < 0 ? 9 : 0)), .03); if (F.push && ax > .8) e = max(e, -(y + 2.72)); e = max(e, y + 1.70 - .12 * ax); if (e < d) { d = e * .85; M = 7; }
		// turned-back coat edge
		const fur = F.fur ? noise(x * 26 + z * 9, y * 26) * .035 - .02 : 0, lap = max(abs(b - .125 - max(0, fur)) - .022 - fur, abs(ax - w - F.lapel - .06 * smooth(-2.4, -1.9, y)) - F.lapel - .05 * smooth(-2.5, -1.9, y), -z, y + 1.80); if (lap * .8 < d) { d = lap * .8; M = 12; }
		if (F.cloak) { // boat cloak: hangs from the shoulders, collar turned up
			const cw2 = .50 + .20 * smooth(-1.9, -3.2, y), fo = (sin(ax * 17 + y * 1.3) * .022 + sin(ax * 31 - y * 2) * .009) * smooth(-1.7, -2.6, y); e = max(abs(b - .17 - fo - .05 * smooth(-1.8, -3, y)) - .030, z > -.2 ? cw2 - ax : -9, y + 1.72); if (e * .7 < d) { d = e * .7; M = 15; }
			const r = hypot(x, (z + .20) * .92), a = abs(atan2(x, z + .20)), rr = .56 + .16 * smooth(-1.80, -1.05, y) + .015 * sin(a * 9), top = -1.02 - .16 * smooth(1.5, .7, a) + .05 * smooth(2, 3, a); e = max(abs(r - rr) - .035, y - top, -1.95 - y, (.72 - a) * .6); if (e * .75 < d) { d = e * .75; M = 15; }
			e = hypot(x - .52, y + 1.98, max(0, abs(b - .24) - .02)) - .085; if (z > 0 && e < d) { d = e; M = 8; } }
		if (F.tube) { const T = F.tube, q = cap(x, y, z, T[0], T[1], T[2], T[3], T[4], T[5], .175, .175), l = hypot(T[3] - T[0], T[4] - T[1], T[5] - T[2]), t = ((x - T[0]) * (T[3] - T[0]) + (y - T[1]) * (T[4] - T[1]) + (z - T[2]) * (T[5] - T[2])) / l; e = max(q + (t > .06 && t < .30 ? -.022 : 0), -t - .02); if (e * .85 < d) { d = e * .85; M = t < .30 ? 8 : 10; } }
		for (const q of PROPS) if (q.on !== 'head') { const c = hypot(x - q.C[0], y - q.C[1], z - q.C[2]) - q.B; if (c > .25) { if (c * .9 < d) d = c * .9; continue; } e = prop(q, x, y, z) * .85; if (e < d) { d = e; M = q.k === 'hand' || q.skin ? 17 : 16; PI = q; } }
		if (F.stand) { const r = hypot(x, (z + .20) * .92), a = abs(atan2(x, z + .20)); e = max(abs(r - .50 - .10 * smooth(-1.80, -1.05, y)) - .032, y - F.stand + .10 * smooth(1.1, .5, a), -1.95 - y, (.42 - a) * .5); if (e * .75 < d) { d = e * .75; M = 7; } }
		if (F.collar === 'cross') for (const [m, h] of [[-1, .145], [1, .195]]) { const u = x * m, w0 = u + .47 + (y + 1.62) * .62; e = max(abs(b - h) - .030, abs(w0) * .85 - .150, y + 1.60 - .3 * max(0, ax - .3), z < -.05 ? 1 : -1, m > 0 ? -9 : u - .16); if (e * .75 < d) { d = e * .75; M = 12; } }
		if (F.push && ax > .85) { const t = -(y + 2.62); e = max((b - .10 - .045 * exp(-((t / .10) ** 2)) - .012 * sin(y * 40 + x * 8) * smooth(.2, 0, t)) * .8, abs(t + .01) - .11); if (e < d) { d = e; M = 7; } }
		// collar
		if (F.collar === 'falling') { const q = b - .150 - .03 * sin(ax * 9 + 1) * smooth(.3, .8, ax), L = F.collarLen ?? 0, lace = F.lace ? .022 * abs(sin(ax * 30)) : 0, cl = max(abs(q) - .018, -(y + 2.18 + L + lace + .10 * smooth(.2, .7, ax) - .42 * smooth(.62, 1.0, ax)), y + 1.66, .10 + .32 * clamp((-1.72 - y) / .5) * (1 - L * 1.6) - ax + (z < 0 ? -1 : 0), ax - .86); if (cl * .8 < d) { d = cl * .8; M = 6; } }
		if (F.beads) { const a = atan2(x, z + .20), k = floor(a / .115 + .5) * .115, yk = -1.80 - .20 * smooth(.6, 1, cos(k)), rr = .43 + .12 * smooth(-1.6, -2.1, yk); if (abs(a) < 1.9) { e = hypot(x - sin(k) * rr, y - yk, z + .20 - cos(k) * rr * 1.05) - .036; if (e * .8 < d) { d = e * .8; M = 18; } } }
		if (F.shawl) { const q = x * .75 + (y + 2.35) * .66, fo = sin(q * 26) * .016; e = max(abs(b - .17 - fo) - .026, abs(q + .02) - .30, y + 1.78 - .1 * ax); if (e * .7 < d) { d = e * .7; M = 19; } }
		if (F.collar === 'golilla') { const r = hypot(x, (z + .20) * .95), up = y + 1.56 - .10 * smooth(.4, .95, r) + .30 * z * .5, cl = max(abs(up) - .014, r - .93 - .04 * smooth(-.3, .5, z), .36 - r, .06 * smooth(0, 1, z) - ax + (z < .1 ? -1 : 0)); if (cl * .8 < d) { d = cl * .8; M = 6; } }
		if (F.collar === 'ruff') { const a = atan2(x, z + .16), r = hypot(x, (z + .16) * .95), up = y + 1.52 + .10 * smooth(.35, 1, r) + z * .10 - .055 * sin(a * 34) * smooth(.36, .55, r), cl = max(abs(up) - .030, r - .84, .34 - r); if (cl * .42 < d) { d = cl * .42; M = 6; } }
		if (F.scarf) {
			// a rolled square of cloth, tied in front with a flat knot: two short ends with a hem, one over the other
			const a = atan2(x, z + .14), r = hypot(x, (z + .16) * .92), drop = .20 * smooth(-.3, .5, z), tw = .016 * sin(a * 7 + (y + 1.5 + drop) * 26) + .008 * sin(a * 17 + y * 40), sc = hypot(r - .415, (y + 1.52 + drop) * .72) - .098 - tw; if (sc * .7 < d) { d = sc * .7; M = 9; }
			const kx = x - .02, ky = y + 1.80, kz = z - .315; e = ell(kx * .96 + ky * .28, ky * .96 - kx * .28, kz, .118, .086, .088) - .010 * sin(kx * 60 + ky * 30); e = smax(e, -(hypot(ky + kx * .9 - .02, kz - .10) - .012), .02); if (e * .8 < d) { d = e * .8; M = 9; }
			for (const [sx, sl, wd, dz] of [[-.34, .50, .205, .035], [.62, .40, .185, 0]]) { const t = -(ky + .02) / sl, q = kx - sx * -ky, wt = mix(.060, wd, clamp(t) ** .7), sheet = b - .20 - dz - .026 * sin(q / wt * 3.4 + sx * 3 + t) * smooth(0, .35, t) - .010 * sin(q / wt * 8) * smooth(.5, .1, t); e = max(abs(sheet) - .020 - .03 * smooth(.35, 0, t), abs(q) - wt, ky + .02, -(ky + sl + q * sx * 1.5)); if (e * .62 < d) { d = e * .62; M = 9; } }
		}
		if (F.baldric) { const bl = (x * .80 + (y + 2.45) * .62), be = max(abs(b - .115) - .03, abs(bl) - .095, -z - .1, y + 1.95); if (be * .85 < d) { d = be * .85; M = 10; } }
		if (F.cut) for (let i = 0; i < 4; i++) { const by = -2.02 - i * .25, bx = openW(by) + F.lapel * 2 + .085; for (const s of [-1, 1]) { const q = hypot(x - s * bx, y - by) + sin(atan2(y - by, x - s * bx) * 5 + i) * .012; if (q < .1 && z > 0) { e = max(q - .034, abs(b - .10) - .020); if (e * .8 < d) { d = e * .8; M = 6; } } } }
		if (F.buttons) for (let i = 0; i < 4; i++) { const by = -2.22 - i * .28, bx = openW(by) + F.lapel * 2 + .085; for (const s of [-1, 1]) { const r = hypot(x - s * bx, y - by); if (r < .2 && z > 0) { const R = F.oddButtons ? [.052, .040, .060, .046, .036, .056, .050, .042][i * 2 + (s > 0)] : .042; e = max(r - R, abs(b - .115) - .030 + r * r * 4); if (e * .9 < d) { d = e * .9; M = 8; } } } }
		if (F.chain) { const cx = abs(x) - .60 * smooth(-3.0, -1.75, y) ** .7, tw = sin((y * 1.0 + ax * .5) * 62), e2 = hypot(cx * .8, b - .165) - .030 - .010 * tw; if (y < -2.12 && z > 0 && y > -2.95) { if (e2 * .6 < d) { d = e2 * .6; M = 8; } } const md = max(hypot(x, y + 3.02) - .13, abs(b - .165) - .035); if (z > 0 && md * .9 < d) { d = md * .9; M = 8; } }
	}
	return SW < .8 ? d * SW : d;
}

const SK = F.skin, lips = F.lips;
const nearSeg = (x, y, q) => seg(x, y, q[0], q[1], q[2], q[3])[0];
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)); return [sqrt((px - ax - dx * t) ** 2 + (py - ay - dy * t) ** 2), t]; };
function paint(m, X, Y, Z, n, o) {
	const [x, y, z] = toHead(X, Y, Z), ax = abs(x); o.g = 0; o.ink = 0; o.sp = 0; let c = [.5, .5, .5];
	if (m === 1) {
		const W = F.weather; c = [...SK]; const f = (a, b, r, k, q = .8) => exp(-(((ax - a) / r) ** 2) - (((y - b) / (r * q)) ** 2)) * k, mot = fbm(x * 9 + 3, y * 9 + z * 4, 3) - .5;
		c = mix3(c, F.flush, clamp(f(.32, -.16, .17, .42 * W) + f(0, -.20, .12, .45 * W, 1.2) + f(.0, .38, .32, .16 * W, .5) + f(0, F.jaw.cy, .14, .16) + mot * .35 * W)); c = mix3(c, mul3(SK, [.80, .74, .74]), f(EX - .02, .03, .12, .50) + f(.0, .06, .10, .15)); c = mix3(c, mul3(SK, [.88, .92, .93]), smooth(-.45, -.75, y) * .35);
		if (F.stubble && z > -.05) { const st = smooth(-.24 - .1 * smooth(.3, .5, ax) * -1.6, -.42, y) * smooth(-1.05, -.80, y); c = mix3(c, mul3(SK, [.62, .64, .68]), st * F.stubble * (.75 + .5 * noise(x * 60, y * 60))); }
		const line = (d, w, k) => { if (d < w * 2.2) { const q = smooth(w * 2.2, w * .3, d) * k; c = mix3(c, mul3(SK, [.50, .37, .32]), q * .8); o.ink = max(o.ink, d < w ? q * .55 : 0); } };
		if (z > .2) {
			const ly = y - lipLine(x), r = ax / MW, up = F.mouth.up * (1 - r ** 1.7) * (1 - .20 * exp(-((ax / .030) ** 2))), lo = F.mouth.lo * sqrt(max(0, 1 - (r * 1.06) ** 2)), op = F.mouth.open, a = smooth(.007, -.007, ly - up - op * .4) * smooth(.012, -.010, -ly - lo - op) * smooth(1.0, .88, r); c = mix3(c, ly > -op * .5 ? mul3(lips, [.84, .80, .82]) : lips, a * F.mouth.tint); o.sp = a * .12;
			if (r < 1.06) { const e = abs(ly + op * .5), w = (.0068 + op * .6) * (1.12 - r * .75); if (e < w) o.ink = .88; else if (e < w * 1.8) o.ink = max(o.ink, .3); } line(hypot(ax - MW - .004, ly * .8), .008, .45);
			// folds that age and use have drawn
			{ const [d1, t1] = seg(ax, y, F.nose.wing + .058, F.nose.y + .02, MW + .050, MY + .035); line(d1 + .012 * sin(t1 * Math.PI) * 0, .0055, max(0, F.fold) * sin(clamp(t1 * .8 + .1) * Math.PI) * .8); }
			for (let k = 0; k < 3; k++) { const [d1, t1] = seg(ax, y, EX + EW + .025, EY - .005 + (k - 1) * .016, EX + EW + .125, EY + (k - 1) * .052 - .004); line(d1, .0036, F.crow * (1 - t1) ** .7 * .95); }
			for (let k = 0; k < 3; k++) line(abs(y - .355 - k * .085 - .018 * sin(ax * 5 + k) - .03 * ax), .0042, F.furrow * smooth(.34, .10, ax) * (.65 + .35 * sin(x * 13 + k * 2)));
			if (F.frown) { const [d1] = seg(ax, y, .052 + .10 * (y - .19) ** 2 * 9, .165, .046, .215); line(d1, .0052, F.frown * .7); }
			line(abs(y - EY + .086 + .012 * cos((ax - EX) * 14)), .0045, (F.eye.bag ? .7 : .28) * smooth(EW * 1.0, EW * .2, abs(ax - EX + .02)));
			if (F.scar) { const [p, q, u, v] = F.scar, [d1, t1] = seg(x, y, p, q, u, v); if (d1 < .012) { const k = smooth(.012, .004, d1); c = mix3(c, mul3(SK, [1.12, 1.02, 1.0]), k * .9); if (d1 > .005 && d1 < .009) o.ink = max(o.ink, .16); } }
		}
		if (F.burn && z > .2) { const d1 = nearSeg(x, y, F.burn) + (noise(x * 40, y * 40) - .5) * .02; c = mix3(c, mul3(SK, [1.14, .92, .90]), smooth(.050, .015, d1) * .75); if (abs(d1 - .042) < .004) o.ink = max(o.ink, .22); }
		if (F.inkEar) { const q = hypot(ax - .60, y + .20, z + .06); if (x < 0 && q < .11) c = mix3(c, [.08, .08, .14], smooth(.10, .07, q + (noise(x * 30, y * 30 + z * 20) - .5) * .03) * .85); }
		const qx = ax - EX, qy = y - EY, s = qx / EW;
		if (z > .3 && abs(s) < 1.35 && abs(qy) < .16) { const u = lidUp(clamp(s, -1, 1), x), l = lidLo(clamp(s, -1, 1)), du = qy - u, dl = l - qy, th = F.eye.lash * (.55 + .5 * smooth(-1, .8, s));
			if (abs(s) < 1.03 && du > -.012 && du < th) o.ink = .95; else if (abs(s) < 1 && dl > -.008 && dl < .0065) { o.ink = max(o.ink, .30); c = mix3(c, F.flush, .35); }
			const cr0 = abs(qy - u - F.eye.crease * (1 - .35 * s * s)); if (cr0 < .0052 && abs(s) < 1.02) o.ink = max(o.ink, .62); if (du > 0 && du < F.eye.crease) c = mix3(c, mul3(SK, [.78, .68, .66]), .35); if (s < -.98 && s > -1.12 && abs(qy + .012) < .012) c = mix3(c, F.flush, .6); }
		// brows, in short strokes; each side has its own height
		const B = F.brow, sd = x < 0 ? 1 : 0, bx = (ax - .070) / B.len, k0 = clamp(bx), bmid = B.y + B.arch * sin(k0 * 2.15) - B.fall * k0 ** 2.2 + B.inner * (1 - k0) ** 1.8 + (sd ? B.left : B.right) * sin(clamp(k0 * 1.1 + .12) * Math.PI), bw = B.w * (1 - .70 * k0 ** 1.5) * smooth(-.03, .14, bx) * (.86 + .28 * noise(bx * 9, sd)); if (bx > -.03 && bx < 1 && z > .15) { const e = abs(y - bmid) / bw; if (e < 1.12) { const st = sin((ax * .95 - (y - bmid) * (1.8 - k0 * 1.2)) * 170 + noise(x * 40, y * 40) * 5), k = clamp((1.12 - e) * 1.9) * (.80 + .20 * st) * (F.burn ? smooth(.018, .040, nearSeg(x, y, F.burn)) : 1); c = mix3(c, B.c, k * .93); o.ink = max(o.ink, k * .22); } }
		if (F.freckles) for (let l = 0; l < 2; l++) { const q = l ? 23 : 14, gx = x * q + l * 7, gy = y * q, ix = floor(gx), iy = floor(gy), h1 = hash2(ix + l * 91, iy), h2 = hash2(iy + 37, ix + l * 53), h3 = hash2(ix * 3 + 5, iy * 7 + l); const wgt = f(.20, -.16, .24, 1, .62) * F.freckles; if (h1 < wgt && z > .3) { const dd = hypot(gx - ix - .25 - h2 * .5, (gy - iy - .25 - h3 * .5)), r = .07 + h3 * .10; c = mix3(c, mul3(SK, [.74, .58, .48]), .46 * smooth(r * 1.6, r * .3, dd)); } }
		if (LIVE) { const q = strokes(x, y, z), t = q[0] - .5, w = q[1] - .5; c = c.map((k, i) => k * (1 + t * .13 + w * [.05, -.06, -.12][i])); o.st = t; const hot = f(0, F.nose.y + .05, .075, 1, 1.1) + f(.30, -.10, .12, .7, .6) + f(.0, MY - .055, .07, .8, .4) + f(.12, .42, .20, .35, .5); o.sp += hot * .34 * smooth(-.15, .25, t); }
	} else if (m === 2) {
		const s = x < 0 ? -1 : 1, q = norm([x - s * EX, y - EY, z - EZ]), a = Math.acos(clamp(q[0] * gaze[0] + q[1] * gaze[1] + q[2] * gaze[2], -1, 1)), qs = (abs(x) - EX) / EW; c = mix3([.86, .80, .70], [.70, .47, .38], smooth(.55, 1.0, abs(qs)) * .7);
		if (a < .47) { const u = q[0] - gaze[0], v = q[1] - gaze[1], fi = noise(atan2(v, u) * 9, 2); c = mix3(F.iris[0], F.iris[1], clamp(fi * .7 + (-v) * 1.8)); if (a > .40) c = mul3(F.iris[0], [.42, .42, .45]); if (a < .19) c = [.045, .03, .028]; if (LIVE && a >= .19) { const lit = clamp(.55 - (u * LS * -1 * .0 + v) * 2.0) * smooth(.42, .34, a); c = mix3(c, F.iris[1].map((k, i) => min(1, k * 1.7 + [.10, .07, .03][i])), lit * .85); }
			if (LIVE ? hypot(u - LS * .15, (v - .16) * .9) < .098 : hypot(u + .15, v - .15) < .075) { c = [1, .96, .88]; o.g = LIVE ? .6 : .35; } else if (LIVE && hypot(u + LS * .17, v + .17) < .045) { c = [.95, .84, .66]; o.g = .12; } } else if (LIVE) c = c.map((k, i) => k * [1.10, 1.10, 1.12][i]);
		const du = lidUp(clamp(qs, -1, 1), x) - (y - EY); c = c.map(k => k * mix(.48, 1, smooth(0, .040, du))); o.sp = .18; o.eye = 1;
	} else if (m === 3 && F.hair.type === 'curls') { const n1 = noise(x * 26 + z * 8, y * 26 - z * 15); c = mix3(F.hair.c[0], F.hair.c[1], n1 ** 1.5); if (F.hair.grey) c = mix3(c, [.70, .67, .62], smooth(1 - F.hair.grey * .75, 1.05 - F.hair.grey * .4, noise(x * 27 + z * 19, y * 27 - z * 16)) * (.5 + .5 * F.hair.grey)); o.ink = noise(x * 44 + z * 12, y * 44 - z * 25) > .72 ? .5 : 0; o.sp = .10 * n1;
	} else if (m === 3) { const br = BD && Y < -.62 && F.hair.type === 'braid' && toHead(X, Y, Z)[1] < -.5, s = br ? BD * .14 : F.hair.type === 'long' && y < .2 ? atan2(ax - .62, z + .16) * .22 + .02 * sin(y * 5) : F.hair.flow ? atan2(x, y - .05) * .62 : y * .82 - z * .46 + ax * .25, n1 = noise(s * 30, br ? Y * 3 : F.hair.type === 'long' ? y * 1.4 : z * 2 + x * 2); c = mix3(F.hair.c[0], F.hair.c[1], n1); if (F.hair.grey) c = mix3(c, [.72, .68, .62], F.hair.streak ? F.hair.grey * smooth(.10, .05, abs(s - F.hair.streak[0] + (x * F.hair.streak[1] < 0 ? 9 : 0) + .02 * sin(y * 4))) : smooth(.58, .72, noise(s * 11 + 4, y * .7)) * F.hair.grey); o.ink = noise(s * 62, F.hair.type === 'long' ? y * 2 : z * 3 + x) > .70 ? .5 : 0; o.sp = .20 * n1; }
	else if (m === 13) { const cu = F.hair.type === 'curls', n1 = cu ? noise(x * 30, y * 30 + z * 12) : noise(x * 34 + y * 9, y * 7 + z * 5); c = mix3(F.beard.c[0], F.beard.c[1], n1); o.ink = (cu ? noise(x * 52 + z * 9, y * 52) : noise(x * 60 + y * 16, y * 9)) > .68 ? .45 : 0; }
	else if (m === 14) { const n1 = fbm(X * 11, Y * 11, 3); c = F.inner.map(k => k * (.80 + n1 * .4)); if (F.slash && abs((toBody(X, Y, Z)[1] * 5 + abs(toBody(X, Y, Z)[0]) * 3) % 1 + .5) < .05) o.ink = .4; }
	else if (m === 4) { const h = hatSpace(x, y, z), n1 = fbm(x * 7, y * 7 + z * 5, 3); c = HA.c.map(k => k * (.86 + n1 * .42)); if (HA.stripe) { const q = ((h[1] - h[2] * .16 + h[0] * .1) * HA.stripe[1] % 1 + 1) % 1; if (q < (HA.stripe[2] ?? .30)) c = HA.stripe[0].map(k => k * (.86 + n1 * .42)); if (q < .02 || abs(q - (HA.stripe[2] ?? .30)) < .02) o.ink = .35; } const r = hypot(h[0], h[2] * .97); if (HA.edge && r > HA.R - .07) { c = HA.edge; } if (HA.edge && abs(r - HA.R + .07) < .008) o.ink = .8; o.sp = .06; }
	else if (m === 5) { c = [...HA.band]; const h = hatSpace(x, y, z); if (HA.piping && abs(abs(h[1] - .135) - .06) < .010) c = HA.piping; }
	else if (m === 6) { const n1 = fbm(X * 9, Y * 9, 2); c = [.95 - n1 * .05, .90 - n1 * .06, .79 - n1 * .07]; }
	else if (m === 7) { const n1 = fbm(X * 14, Y * 14, 3); c = F.coat.map(k => k * (.86 + n1 * .36)); o.sp = .05; const b = toBody(X, Y, Z);
		if (F.patch && b[2] > 0) { const [px, py, pr] = F.patch, u = (b[0] - px) / pr, v = (b[1] - py) / pr, q = max(abs(u) * .92, v - .02, -v - 1.2 + abs(u) ** 1.8 * .9); if (q < .95) c = mul3(c, [.56, .58, .62]); if (abs(q - .95) < .045) o.ink = sin(atan2(v, u) * 26) > -.1 ? .75 : .1; if (abs(q - 1.10) < .05 && noise(u * 9, v * 9) > .55) o.ink = .3; }
		if (F.inkSleeve && b[0] * F.inkSleeve > .8) { const q = fbm(b[0] * 5 + 3, b[1] * 5, 3), w = smooth(-2.0, -2.7, b[1]) * .22; if (q > .74 - w) c = mix3(c, [.09, .10, .17], .55 + .3 * noise(b[0] * 9, b[1] * 20)); } }
	else if (m === 16) { const q = PI, n1 = fbm(X * 14, Y * 14, 3); c = q.c.map(k => k * (.84 + n1 * .34)); o.sp = q.gloss ?? .04; const [bx, by, bz] = q.on === 'head' ? [x, y, z] : toBody(X, Y, Z);
		if (q.bands || q.roll) { const ab = q.a.map((v, i) => q.b[i] - v), l = hypot(...ab), t = ((bx - q.a[0]) * ab[0] + (by - q.a[1]) * ab[1] + (bz - q.a[2]) * ab[2]) / l / l; for (const [t0, t1, col] of q.bands ?? []) if (t > t0 && t < t1) c = col ? [...col] : c.map(k => k * .45); if (q.roll && t > .985) o.ink = abs((hypot(bx - q.b[0], by - q.b[1], bz - q.b[2]) * 34) % 1 - .5) < .16 ? .7 : 0; }
		if (q.tex) { q.tex(q.R(bx - q.p[0], by - q.p[1], bz - q.p[2]), c, o); } }
	else if (m === 17) c = mix3(SK, F.flush, .22 + (fbm(X * 9, Y * 9, 3) - .5) * .4);
	else if (m === 18) { c = [...F.beads]; o.sp = .3; }
	else if (m === 19) { const b = toBody(X, Y, Z), q = b[0] * .75 + (b[1] + 2.35) * .66, t = b[0] * .66 - b[1] * .75, f1 = v => v - floor(v) - .5; c = F.shawl.map(k => k * (.86 + fbm(X * 12, Y * 12, 3) * .3)); if (abs(abs(q + .02) - .25) < .02 || hypot(f1(q * 7), f1(t * 7)) < .20) c = [.88, .72, .36]; }
	else if (m === 20) c = F.cord ?? [.78, .20, .13];
	else if (m === 15) { const n1 = fbm(X * 12, Y * 12, 3); c = F.cloak.map(k => k * (.84 + n1 * .36)); }
	else if (m === 12) { const n1 = noise(X * 18, Y * 18); c = F.facing.map(k => k * (.9 + n1 * .2)); const b = toBody(X, Y, Z), ww = F.lapel + .05 * smooth(-2.5, -1.9, b[1]), e = abs(abs(b[0]) - openW(b[1]) - F.lapel - .06 * smooth(-2.4, -1.9, b[1])); if (F.fur) { const q = noise(X * 40 + Y * 6, Y * 22); c = c.map(k => k * (.7 + q * .6)); o.ink = q > .72 ? .5 : 0; } else if (e > ww - .030) { c = c.map(k => k * .80); o.ink = abs(e - ww + .030) < .005 ? .7 : 0; } }
	else if (m === 8) { c = F.oddButtons && Y < -1.8 && abs(toBody(X, Y, Z)[0]) > .1 ? [[.90, .66, .27], [.78, .78, .74], [.62, .20, .14], [.88, .82, .66]][(floor(Y * 3.57 + 40) * 2 + (toBody(X, Y, Z)[0] > 0 ? 1 : 0) + 40) % 4] : [.90, .66, .27]; o.sp = .6; }
	else if (m === 9) { const n1 = noise(X * 13 + Y * 9, Y * 13); c = F.scarf === true ? [.70 + n1 * .08, .19 + n1 * .04, .115] : F.scarf ?? [.70, .19, .12]; const b = toBody(X, Y, Z); if (Y < -1.45 && noise(b[0] * 26 + b[1] * 5, b[1] * 5) > .76) o.ink = .22; }
	else if (m === 10) { const n1 = fbm(X * 8, Y * 8, 3); c = [.44 + n1 * .14, .25 + n1 * .09, .13 + n1 * .04]; const b = toBody(X, Y, Z), bl = abs(b[0] * .80 + (b[1] + 2.45) * .62); if (abs(bl - .070) < .006 && (b[1] * 16 + b[0] * 8) % 1 < -.35) o.ink = .7; }
	else if (m === 11) { feather(x, y, z); const k = noise(fAl * 34 - abs(fAc) * 24 + (fAc < 0 ? 40 : 0), 3); c = mix3(HA.plume[0], HA.plume[1], smooth(HA.pAt ?? .45, (HA.pAt ?? .45) + (HA.pSoft ?? .55), fT + (k - .5) * .25)); o.ink = abs(fAc) < .010 ? .75 : k > .74 ? .5 : 0; }
	return c;
}

// strokes of a flat brush laid along the turn of the face: [light and dark, warm and cool]
const dab = (p, q, a, l, w, k) => { const u0 = p * cos(a) + q * sin(a), v = (-p * sin(a) + q * cos(a)) / w + (noise(u0 * 7 + k, q * 7) - .5) * .7, r = floor(v), u = u0 / l + hash2(r, k) * 7, c = floor(u), at = (c, r) => hash2(c * 1.7 + k, r * 2.3), fu = smooth(.86, 1, u - c) * .5, fv = smooth(.72, 1, v - r) * .5; return mix(mix(at(c, r), at(c + 1, r), fu), at(c, r + 1), fv); };
const strokes = (x, y, z) => { const p = x * 1.05, q = y + z * .35, s = x < 0 ? 1 : -1, A = dab(p, q, s * .85, .20, .062, 3), B = dab(p, q, s * .35 + 1.1, .13, .046, 11); return [A * .6 + B * .4, dab(p, q, s * .6, .26, .10, 23)]; };
const mul3 = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]], hash2 = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
export function rows(W, H, y0, y1, frame) {
	const n = W * (y1 - y0), col = new Float32Array(n * 3), dark = new Float32Array(n), ink = new Float32Array(n), ang = new Float32Array(n), mat = new Int8Array(n), dep = new Float32Array(n), nor = new Float32Array(n * 3), o = {}, L = norm(F.light ?? [-.62, .40, .72]), rim = norm([.85 * (F.rim ?? 1), .25, -.35]), CZ = 9;
	for (let yy = y0; yy < y1; yy++) for (let xx = 0; xx < W; xx++) {
		const i = (yy - y0) * W + xx, u = (xx + .5 - W / 2) / H * frame.h + frame.x, v = frame.y - (yy + .5) / H * frame.h, rd = norm([u * .0 + (u - frame.x) / 9, (v - frame.y + frame.h / 2) / 9 , -1]), ro = [u - (u - frame.x) / 9 * 3.2 , v - (v - frame.y + frame.h / 2) / 9 * 3.2, 3.2]; let t = 0, hit = 0;
		for (let s = 0; s < 110; s++) { const d = map(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t); if (d < .0012) { hit = 1; break; } t += d * .86; if (t > 6.5) break; } if (!hit) continue;
		const X = ro[0] + rd[0] * t, Y = ro[1] + rd[1] * t, Z = ro[2] + rd[2] * t, m = M, pi = PI; const e = .003, a = map(X + e, Y - e, Z - e), b = map(X - e, Y - e, Z + e), c = map(X - e, Y + e, Z - e), d = map(X + e, Y + e, Z + e), nn = norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
		o.eye = 0; o.st = 0; PI = pi; const al = paint(m, X, Y, Z, nn, o), ndl = nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2]; let sh = ndl > -.3 ? 1 : 0; if (sh) { SH = 1; const jt = m === 1 ? hash2(xx * .731, yy * .417) : .5; let q = .03 + .05 * jt; const k = m === 2 || m === 1 ? 5.4 : 14; for (let s = 0; s < (m === 1 ? 44 : 26); s++) { const d = map(X + nn[0] * .012 + L[0] * q, Y + nn[1] * .012 + L[1] * q, Z + nn[2] * .012 + L[2] * q); sh = min(sh, k * d / q); if (sh < .01 || q > 3) break; q += m === 1 ? clamp(d * (.35 + .35 * jt), .018, .16) : clamp(d, .03, .25); } sh = clamp(sh); sh = sh * sh * (3 - 2 * sh); SH = 0; }
		SH = 1; let ao = 0, w = 1; for (let k = 1; k <= 5; k++) { const h = (.045 * k * k * .5 + .02) * (m === 1 ? .85 + .3 * hash2(yy * .37, xx * .59 + k) : 1); ao += (h - map(X + nn[0] * h, Y + nn[1] * h, Z + nn[2] * h)) * w; w *= .62; } SH = 0; ao = clamp(1 - ao * 2.0);
		const skn = m === 1 || m === 17, wrap = skn ? .28 : .08, df = max(0, (ndl + wrap + o.st * .24) / (1 + wrap)), up = nn[1] * .5 + .5, rm = max(0, nn[0] * rim[0] + nn[1] * rim[1] + nn[2] * rim[2]) ** 1.6 * smooth(.0, .8, 1 - nn[2]) * ao, hv = norm([L[0], L[1], L[2] + 1]), spc = max(0, nn[0] * hv[0] + nn[1] * hv[1] + nn[2] * hv[2]) ** (m === 8 ? 26 : m === 2 ? 60 : 16) * o.sp * sh;
		const s2 = skn || m === 2 ? mix(.16, 1, sh) : sh, k3 = [0, 1, 2].map(k => df * s2 * [1.02, .84, .62][k] * 1.16 + ao * mix([.30, .22, .19][k], [.34, .37, .43][k], up) * 1.05 + rm * [.55, .42, .28][k] + (skn ? (1 - s2) * df * [.16, .05, .02][k] + .03 : 0));
		for (let k = 0; k < 3; k++) col[i * 3 + k] = al[k] * k3[k] * 1.12 + spc * [1, .88, .66][k] + o.g; const S = df * s2 + ao * .34 + rm * .5; if (LIVE && skn) { const e = clamp(1 - S), h = 4 * e * (1 - e); col[i * 3] *= 1.06 + h * .06; col[i * 3 + 1] *= 1.04 - h * .05; col[i * 3 + 2] *= 1.02 + e * .16 - h * .06; } dark[i] = clamp(1 - S * .98) * (skn ? LIVE ? .42 : .74 : m === 2 ? 0 : 1); ink[i] = o.ink; ang[i] = skn ? .62 : m === 3 ? 1.3 : m === 4 ? .15 : m === 6 ? 1.1 : -.7; mat[i] = m; dep[i] = t; nor[i * 3] = nn[0]; nor[i * 3 + 1] = nn[1]; nor[i * 3 + 2] = nn[2];
	}
	return { col, dark, ink, ang, mat, dep, nor };
}

if (!isMainThread) { const { W, H, y0, y1, frame } = workerData, r = rows(W, H, y0, y1, frame); parentPort.postMessage({ y0, ...r }); }
else if (process.argv[1].endsWith('portrait.mjs')) {
	const [, , Wf, Hf, ss, out] = process.argv, W = Wf * ss, H = Hf * ss, frame = process.argv[7] ? (([x, y, h]) => ({ x, y, h }))(process.argv[7].split(',').map(Number)) : F.frame, G = { col: new Float32Array(W * H * 3), dark: new Float32Array(W * H), ink: new Float32Array(W * H), ang: new Float32Array(W * H), mat: new Int8Array(W * H), dep: new Float32Array(W * H), nor: new Float32Array(W * H * 3) }, step = 24; let next = 0;
	await Promise.all(Array.from({ length: 16 }, async () => { while (next < H) { const y0 = next, y1 = min(H, y0 + step); next = y1; const r = await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { W, H, y0, y1, frame, view: who } }); w.once('message', ok); w.once('error', no); }); for (const k in G) G[k].set(r[k], y0 * W * (k === 'col' || k === 'nor' ? 3 : 1)); } }));
	const tid = new Int32Array(W * H); for (let i = 0; i < W * H; i++) tid[i] = G.mat[i] ? 1 : -1;
	const E = G.ink; const st = ss > 1 ? 2 : 1; for (let y = 0; y < H - st; y++) for (let x = 0; x < W - st; x++) { const i = y * W + x; for (const j of [i + st, i + st * W]) { const a = G.mat[i], b = G.mat[j]; if (!a && !b) continue; let e = 0; if (!a || !b) e = 1; else { const dz = abs(G.dep[i] - G.dep[j]), dn = G.nor[i * 3] * G.nor[j * 3] + G.nor[i * 3 + 1] * G.nor[j * 3 + 1] + G.nor[i * 3 + 2] * G.nor[j * 3 + 2]; if (dz > .07) e = .95; else if (a !== b && a !== 2 && b !== 2) e = .7; else if (dn < .72 && a !== 1 && a !== 13) e = .5; } if (e) { const k = !b || a && G.dep[i] < G.dep[j] ? i : j; E[k] = max(E[k], e); } } }
	{ const c = Float32Array.from(E); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (c[i] >= .94) for (const j of [i - 1, i + 1, i - W, i + W]) if (G.mat[j]) E[j] = max(E[j], c[i] * .9); } }
	const f = finish({ W, H, ...G, tid }, +ss, { spacing: 5.4 * Hf / 1000, brush: Hf > 800 ? 3 : 2, hatchK: .60, inkK: .95, ink: [.20, .105, .06], sat: 1.05 });
	png(out, f.w, f.h, f.rgb, true); console.log('portrait', f.w, f.h);
}
