// Captain Ines Duarte: sculpted as a signed distance field, lit by the harbour's evening sun, finished as a coloured engraving.
// node portrait.mjs W H ss out.png [view]   view: hero (three-quarter bust) or medal (profile)
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { clamp, mix, mix3, smooth, noise, fbm, norm, png, TAU } from './engine.mjs';
import { finish } from './bake.mjs';
const { sqrt, abs, max, min, sin, cos, exp, floor, atan2 } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
const smin = (a, b, k) => { k *= 1.45; const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k * (1 / 6); }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / c / c) ** 2); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const sph = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); };

const V = { hero: { hy: .40, hp: -.03, hr: -.075, by: .24, gaze: [.13, .03, 1] }, medal: { hy: 1.55, hp: 0, hr: 0, by: 1.15, gaze: [1, 0, 0] } };
const view = isMainThread ? process.argv[6] ?? 'hero' : workerData.view, P = V[view];
const cy = cos(P.hy), sy = sin(P.hy), cp = cos(P.hp), sp = sin(P.hp), cr = cos(P.hr), sr = sin(P.hr), bc = cos(P.by), bs = sin(P.by);
// world (x right, y up, z to the viewer) -> head space
const toHead = (x, y, z) => { y += .8; z += .1; let a = x * cy - z * sy, c = x * sy + z * cy, b = y; const b1 = b * cp - c * sp, c1 = b * sp + c * cp; b = b1; c = c1; const a1 = a * cr - b * sr; b = a * sr + b * cr; return [a1, b - .8, c - .1]; };
const dirHead = (x, y, z) => { const o = toHead(0, -.8, -.1), p = toHead(x, y - .8, z - .1); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };
const EX = .268, EY = .015, EZ = .530, ER = .170, gaze = dirHead(...norm(P.gaze));

let SH = 0, M = 0; // material of the nearest surface: 1 skin 2 eye 3 hair 4 hat 5 band 6 shirt 7 coat 8 gold 9 scarf 10 leather 11 feather
function skin(x, y, z) {
	const ax = abs(x), sx = sqrt(x * x + .0009); // soft symmetry
	let d = ell(x, y - .30, z + .12, .70, .72, .84);
	d = smin(d, ell(x, y + .13, z - .09, .585, .72, .645), .24);
	d = smin(d, cap(ax, y, z, .445, -.33, .02, .08, -.785, .44, .16, .115), .26);
	d = smin(d, ell(x, y + .755, z - .47, .150, .115, .125), .20);
	d = smin(d, ell(x, y + .44, z - .20, .440, .36, .455), .30); d = smin(d, ell(ax - .33, y + .20, z - .385, .20, .16, .19), .34);
	d = smin(d, cap(sx, y, z, 0, .12, .615, .34, .165, .50, .055, .06), .16);
	d = smax(d, -ell(ax - .265, y - .03, z - .815, .175, .115, .185), .20);
	d = smin(d, cap(x, y, z, 0, .11, .640, 0, -.25, .775, .040, .046), .14);
	d = smin(d, ell(x, y + .295, z - .790, .056, .052, .064), .075);
	d = smin(d, ell(sx - .066, y + .320, z - .715, .040, .036, .056), .06);
	d = smax(d, -ell(sx - .038, y + .354, z - .752, .020, .013, .028), .022);
	d = smin(d, ell(x, y + .52, z - .50, .22, .20, .175), .30);
	d = smax(d, -cap(x, y, z, 0, -.40, .81, 0, -.462, .795, .012, .018), .06);
	// lips
	const ly = y - .040 * (x / .15) ** 2;
	d = smin(d, ell(sx - .055, ly + .533, z - .665, .095, .032, .060), .045);
	d = smin(d, ell(x, ly + .606, z - .660, .108, .042, .064), .045);
	d = smax(d, -cap(sx, ly, z, 0, -.566, .748, .155, -.566, .650, .005, .004), .022);
	d = smax(d, -sph(x, y + .690, z - .80, .06), .06);
	// lids: a slightly larger ball with an almond opening
	const qx = ax - EX, qy = y - EY, qz = z - EZ, ball = sph(qx, qy, qz, ER + .017), t = qx * .10, up = sph(qx + .004, qy + .104 - t, 0, .186), lo = sph(qx + .004, qy - .148 - t, 0, .218), open = max(up, lo);
	d = smin(d, max(ball, -open), .028); d = max(d, -max(open, -(qz)));
	// neck
	d = smin(d, cap(x, y, z, 0, -.60, -.16, 0, -1.75, -.34, .335, .37), .14);
	d = smin(d, cap(ax, y, z, .36, -.60, -.24, .08, -1.42, .06, .07, .07), .12);
	// ear
	const ex = ax - .655, ey = y + .07, ez = z + .02; if (ex > -.25) { let e = ell(ex - ez * -.25, ey - ez * -.15, ez, .055, .165, .105); e = smax(e, -ell(ex - .06, ey - .02, ez - .02, .04, .11, .06), .03); d = smin(d, e, .04); }
	return d;
}
const strands = (s, a) => (sin(s * 46 + sin(a * 5) * 1.4) * .5 + sin(s * 95 + a * 9) * .3 + sin(s * 23 - a * 3) * .5);
function hair(x, y, z) {
	const ax = abs(x); let d = ell(x, y - .27, z + .17, .775, .80, .93); if (d > .5) d = d; else { const s = y * .82 - z * .46 + ax * .25; d += strands(s, z + x) * .0085; }
	const part = .0; const cut = ell(x, y + .36, z - .66, .70 - part, .885, .74); d = smax(d, -cut, .06); d = smax(d, -(y + .60 - z * -.35), .1);
	// sweep over the ear into a tied tail
	for (const s of [-1, 1]) { const q = cap(x, y, z, s * .66, .10, .10, s * .62, -.36, -.42, .13, .20) + strands((y + z * -.9) * .9, x * 3) * .008; d = smin(d, q, .10); }
	d = smin(d, ell(x, y + .52, z + .62, .42, .32, .30), .16); return d;
}
const braidPts = [[-.50, -.74, -.50], [-.70, -1.00, -.22], [-.76, -1.28, .10], [-.74, -1.64, .36], [-.70, -2.04, .52], [-.68, -2.42, .57]];
function braid(x, y, z) { let d = 9; { const b = max(x + .34, y + .54, -2.95 - y); if (b > .26) return SH ? 9 : b; } for (let i = 0; i + 1 < braidPts.length; i++) { const a = braidPts[i], b = braidPts[i + 1]; for (let k = 0; k < 2; k++) { const t = k / 2 + .1, sd = (i * 2 + k) & 1 ? 1 : -1, ox = sd * .055; const cx = mix(a[0], b[0], t) + ox, cy = mix(a[1], b[1], t), cz = mix(a[2], b[2], t), r = .158 - (i + k / 2) * .012; const rx = x - cx, ry = y - cy, rz = z - cz, u = rx * .83 + ry * .55 * sd, v = ry * .83 - rx * .55 * sd; d = smin(d, ell(u, v, rz, r * .82, r * 1.42, r) + strands(u * 1.6, v * 2) * .006, .02); } } const e = braidPts[5]; d = smin(d, cap(x, y, z, e[0], e[1] - .05, e[2], e[0] + .03, e[1] - .42, e[2], .075, .015) + strands((x - e[0]) * 2, y) * .006, .02); return d; }
const curve = (pts, n) => { const at = t => { const k = min(pts.length - 2, floor(t)), f = t - k, q = i => pts[clamp(i, 0, pts.length - 1)], [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)]; return a.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f * f + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f * f * f)); }; return Array.from({ length: n + 1 }, (_, i) => at(i / n * (pts.length - 1))); };
const locks = [
	[[-.38, .50, .60], [-.585, .28, .50], [-.655, -.02, .40], [-.625, -.30, .40], [-.655, -.52, .36], [-.61, -.72, .36]], [[-.46, .46, .52], [-.645, .20, .38], [-.685, -.12, .28], [-.665, -.42, .29], [-.70, -.62, .24]],
	[[.40, .48, .60], [.600, .20, .45], [.640, -.10, .37], [.610, -.36, .37], [.630, -.56, .32]] ].map(p => curve(p, 11));
const LR = Array.from({ length: 12 }, (_, i) => .054 * (1 - i / 11.5) ** .8 + .004);
function lock(x, y, z) { const b = max(.30 - abs(x), -.85 - y, y - .62, z - .75, .1 - z); if (b > .26) return SH ? 9 : b; let d = 9; for (const L of locks) { if (L[5][0] * x < 0) continue; for (let i = 0; i < 11; i++) { const p = L[i], q = L[i + 1]; d = min(d, cap(x, y, z, p[0], p[1], p[2], q[0], q[1], q[2], LR[i], LR[i + 1])); } } return d === 9 ? .3 : d + sin((x * .9 + z * .4) * 150 + y * 9) * .003; }
// hat space: tilted
const HT = -.13, HP = .13, hc = cos(HT), hs = sin(HT), pc = cos(HP), ps = sin(HP);
function hatSpace(x, y, z) { y -= .56; z += .14; const a = x * hc - y * hs; let b = x * hs + y * hc; const c = z * pc - b * ps * -1 * -1; b = b * pc + z * ps; return [a, b, c]; }
function hat(X, Y, Z) {
	const [x, y, z] = hatSpace(X, Y, Z), r = hypot(x, z * .97), a = atan2(x, z), R = 1.44 + .04 * sin(a * 3 + 1);
	const lift = .36 * smooth(.75, 1.5, r) * (.35 + .65 * (.5 - .5 * cos(a * 2)) + .55 * max(0, cos(a - .15)) ** 2) + .02 * sin(a * 5 + 1) * smooth(.9, 1.5, r) - .03;
	const brim = max(abs(y - lift) - .024, r - R) * .72;
	const ry = clamp(y / .8), cr0 = .80 - .19 * ry; let crown = smax(r - cr0 - .012 * sin(a * 3 + y * 5), y - .74 + .06 * x, .15); crown = max(crown, -y - .03) * .85;
	return smin(brim, crown, .07);
}
function band(X, Y, Z) { const [x, y, z] = hatSpace(X, Y, Z), r = hypot(x, z * .97); return max(abs(r - .805 + .13 * clamp(y / .8)) - .028, abs(y - .135) - .085) * .8; }
const FEA = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [-.50 - .62 * t - .42 * t * t, .20 + 1.05 * t - 1.02 * t * t, .60 - .95 * t]; });
let fAl = 0, fAc = 0, fT = 0; // plume coordinates of the last query, used by paint()
function feather(X, Y, Z) {
	const [x, y, z] = hatSpace(X, Y, Z), bd = max(-1.75 - x, x + .32, y - .75, .0 - y); if (bd > .26) return SH ? 9 : bd; let best = 9, al = 0, ac = 0, az = 0, len = 0;
	for (let i = 0; i < 20; i++) { const a = FEA[i], b = FEA[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = sqrt(dx * dx + dy * dy + dz * dz), px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (l * l)), ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, d = sqrt(ex * ex + ey * ey + ez * ez); if (d < best) { best = d; fT = (i + t) / 20; al = len + t * l; const q = sqrt(dx * dx + dy * dy); ac = (ex * -dy + ey * dx) / q; az = sqrt(max(0, d * d - ac * ac)); } len += l; }
	const s = ac < 0 ? 1.12 : .92, fr = noise(al * 26 - abs(ac) * 16 + (ac < 0 ? 40 : 0), 3), w = (.035 + .205 * sin(clamp(fT * .93 + .05) ** .72 * Math.PI) ** .65) * s * (.72 + .34 * fr); fAl = al; fAc = ac;
	return max(abs(ac) - w, az - .030 * (1 - abs(ac) / .3) - .012 * sin(al * 60 - abs(ac) * 42) * smooth(0, .06, abs(ac)), .0 + best - .3) * .62;
}
function body(x, y, z) { // body space
	const ax = abs(x); let d = cap(ax, y, z, .25, -1.82, -.36, .98, -2.10, -.34, .26, .30); d = smin(d, ell(x, y + 2.75, z + .22, .93, 1.05, .60), .35); d = smin(d, ell(ax - .34, y + 2.62, z - .16, .36, .40, .30), .30); d = smin(d, cap(ax, y, z, 1.08, -2.18, -.34, 1.30, -3.5, -.12, .31, .29), .14); return d;
}
const UP = .36, toBody = (x, y, z) => [x * bc - z * bs, y - UP, x * bs + z * bc];
const openW = y => .13 + .34 * smooth(-2.9, -1.75, y);
function map(X, Y, Z) {
	let d = 1e9; M = 0; const h = toHead(X, Y, Z), hx = h[0], hy = h[1], hz = h[2], near = hypot(hx, hy - .15, hz);
	if (near < 2.7) {
		let e = skin(hx, hy, hz); d = e; M = 1;
		if (near < 1.6) { e = min(sph(hx - EX, hy - EY, hz - EZ, ER), sph(hx + EX, hy - EY, hz - EZ, ER)); if (e < d) { d = e; M = 2; } }
		e = min(hair(hx, hy, hz), lock(hx, hy, hz)); if (e < d) { d = e; M = 3; }
		e = hat(hx, hy, hz); if (e < d) { d = e; M = 4; } e = band(hx, hy, hz); if (e < d) { d = e; M = 5; } e = feather(hx, hy, hz); if (e < d) { d = e; M = 11; }
		const [bx, by, bz] = hatSpace(hx, hy, hz); e = max(hypot(bx + .60, by - .14, bz - .50) - .125, -1); e = max(e, -(hypot(bx + .66, by - .14, bz - .56) - .055)); if (e < d) { d = e; M = 8; }
		const ring = hypot(hypot(abs(hx) - .70, hy + .335) - .070, hz + .0) - .015; if (ring < d) { d = ring; M = 8; }
	} else d = near - 2.3;
	if (Y < -.4) {
		let e = braid(X, Y, Z); if (e < d) { d = e; M = 3; } const tie = hypot(X + .68, (Y + 2.45) * 1.6, Z - .57) - .100; if (tie < d) { d = tie; M = 9; }
		const [x, y, z] = toBody(X, Y, Z), b = body(x, y, z), ax = abs(x), w = openW(y);
		const fold = (sin(y * 9 + x * 6 + sin(x * 4) * 2) * .010 + sin(y * 17 - ax * 9) * .005);
		e = b - .015 - fold * 1.2 - .035 * exp(-(((ax - .06) / .05) ** 2)); e = max(e, (y + 1.72 - .10 * ax)); if (e < d) { d = e * .9; M = 6; }
		const cf = sin(y * 4 + ax * 7 + 1.5 * sin(ax * 3)) * .014 * smooth(.5, 1, ax) + sin(y * 11 - ax * 15) * .006; e = smax(b - .085 - cf, -(ax - w + (z < 0 ? 9 : 0)) , .03); e = max(e, y + 1.70 - .12 * ax); if (e < d) { d = e * .85; M = 7; }
		// turned-back coat edge
		const lap = max(abs(b - .125) - .022, abs(ax - w - .125 - .06 * smooth(-2.4, -1.9, y)) - .125 - .05 * smooth(-2.5, -1.9, y), -z, y + 1.80); if (lap * .85 < d) { d = lap * .85; M = 12; }
		// falling linen collar
		const q = b - .150 - .03 * sin(ax * 9 + 1) * smooth(.3, .8, ax), cl = max(abs(q) - .018, -(y + 2.18 + .10 * smooth(.2, .7, ax) - .42 * smooth(.62, 1.0, ax)), y + 1.66, .10 + .32 * clamp((-1.72 - y) / .5) - ax + (z < 0 ? -1 : 0), ax - .86); if (cl * .8 < d) { d = cl * .8; M = 6; }
		// neck scarf
		const sc = hypot(hypot(x, (z + .16) * .92) - .375 - .02 * sin(atan2(x, z) * 5 + y * 14), (y + 1.60 + .16 * smooth(-.2, .5, z)) * .78) - .105 - .012 * sin(atan2(x, z) * 9 + y * 30); if (sc * .75 < d) { d = sc * .75; M = 9; } e = min(ell(x - .015, y + 1.80, z - .36, .085, .085, .075), cap(x, y, z, 0, -1.84, .37, -.10, -2.18, .44, .05, .10), cap(x, y, z, .02, -1.84, .36, .12, -2.12, .43, .05, .095)) ; if (e * .9 < d) { d = e * .9; M = 9; }
		// baldric and buttons
		const bl = (x * .80 + (y + 2.45) * .62), be = max(abs(b - .115) - .03, abs(bl) - .095, -z - .1, y + 1.95); if (be * .85 < d) { d = be * .85; M = 10; }
		for (let i = 0; i < 4; i++) { const by = -2.22 - i * .28, bx = openW(by) + .33; for (const s of [-1, 1]) { const bz = .30 + (i > 0 ? .12 : 0); const r = hypot(x - s * bx, y - by); if (r < .2 && z > 0) { e = max(r - .047, abs(b - .115) - .035); if (e * .9 < d) { d = e * .9; M = 8; } } } }
	}
	return d;
}

const SK = [.86, .60, .435], lips = [.70, .30, .235];
function paint(m, X, Y, Z, n, o) {
	const [x, y, z] = toHead(X, Y, Z), ax = abs(x); o.g = 0; o.ink = 0; o.sp = 0; let c = [.5, .5, .5];
	if (m === 1) {
		c = [...SK]; const f = (a, b, r, k) => exp(-(((ax - a) / r) ** 2) - (((y - b) / (r * .8)) ** 2)) * k, bl = f(.36, -.22, .17, .55) + exp(-((x / .10) ** 2) - (((y + .27) / .09) ** 2)) * .35; c = mix3(c, [.84, .40, .29], bl * .75); c = mix3(c, [.72, .45, .34], f(.27, .06, .13, .45));
		if (z > .3) { const ly = y - .040 * (x / .15) ** 2, up = .050 * (1 - (ax / .152) ** 1.6) * (1 - .22 * exp(-((ax / .028) ** 2))), lo = .070 * sqrt(max(0, 1 - (ax / .140) ** 2)), t = ly + .566, a = smooth(.006, -.008, t - up) * smooth(.008, -.008, -t - lo) * smooth(.158, .138, ax); c = mix3(c, t > 0 ? mix3(lips, [.55, .2, .17], .35) : lips, a * .85); o.sp = a * .22; if (abs(t) < .0075 * (1.1 - ax * 2) + .001 && ax < .158) o.ink = .82; const cor = hypot(ax - .160, (t - .002) * .8); if (cor < .007) o.ink = .45; }
		const qx = ax - EX, qy = y - EY, t = qx * .10, up = hypot(qx + .004, qy + .104 - t) - .186, lo = hypot(qx + .004, qy - .148 - t) - .218;
		if (z > .4 && abs(qx) < .24 && abs(qy) < .2) { const open = max(up, lo); const wing = qx > .10 && qx < .205 ? abs(qy - .035 - (qx - .10) * .42 + .035) - .020 * (1 - (qx - .10) / .105) : 1; if (up >= lo - .004 && qy > -.03 && qx > -.150 && open < .022 + .014 * smooth(-.05, .14, qx) || wing < 0) o.ink = .96; else if (open < .007) o.ink = .45; const cr0 = hypot(qx + .004, qy + .085 - t) - .236; if (abs(cr0) < .005 && qy > .03 && abs(qx) < .13) o.ink = max(o.ink, .55); if (qy > .02 && up < .05) c = mix3(c, [.62, .36, .28], .35); }
		// brows, drawn in short strokes
		const bx = (ax - .085) / .37, bmid = .205 + .062 * sin(clamp(bx) * 2.1) - .055 * clamp(bx) ** 2.2 + (x < 0 ? .012 : 0), bw = .040 * (1 - .72 * clamp(bx) ** 1.4) * smooth(-.03, .10, bx); if (bx > -.03 && bx < 1 && z > .2) { const e = abs(y - bmid) / bw; if (e < 1) { const k = clamp((1 - e) * 2.2) * (.70 + .3 * sin((ax * 1.0 - (y - bmid) * 1.6) * 260 + noise(x * 40, y * 40) * 4)); c = mix3(c, [.20, .115, .075], k * .95); o.ink = k * .35; } }
		{ const gx = x * 15, gy = y * 15, ix = floor(gx), iy = floor(gy), h1 = noise(ix * 7.3 + .5, iy * 3.1 + .5), h2 = noise(ix * 2.7 + 9.5, iy * 5.9 + .5); if (h1 > .52 && y < -.07 && y > -.33 && z > .4) { const q = hypot(gx - ix - .3 - h2 * .4, gy - iy - .3 - h1 * .4); c = mix3(c, [.66, .38, .25], .42 * smooth(.20, .08, q)); } }
	} else if (m === 2) {
		const s = x < 0 ? -1 : 1, q = norm([x - s * EX, y - EY, z - EZ]), a = Math.acos(clamp(q[0] * gaze[0] + q[1] * gaze[1] + q[2] * gaze[2], -1, 1)); c = mix3([.93, .885, .80], [.78, .58, .48], smooth(.05, .16, abs(x - s * EX)) * .6);
		if (a < .50) { const u = q[0] - gaze[0], v = q[1] - gaze[1], fi = noise(atan2(v, u) * 9, 2); c = mix3([.42, .23, .10], [.62, .38, .15], clamp(fi * .7 + (-v) * 1.6)); if (a > .43) c = [.16, .09, .06]; if (a < .215) c = [.06, .04, .035]; const hl = hypot(u + .14, v - .16); if (hl < .085) { c = [1, .97, .9]; o.g = .5; } }
		const qy = y - EY, up = hypot(abs(x) - EX + .004, qy + .104 - (abs(x) - EX) * .1) - .186; c = c.map(k => k * mix(.62, 1, smooth(0, .06, -up))); o.sp = .25; o.eye = 1;
	} else if (m === 3) { const br = Y < -1.0, s = br ? X * 9 + Y * 4 : y * .82 - z * .46 + ax * .25, n1 = noise(s * 30, br ? Y * 3 : z * 2 + x * 2); c = mix3([.20, .105, .06], [.47, .255, .13], n1); o.ink = noise(s * 62, z * 3 + x) > .70 ? .5 : 0; o.sp = .28 * n1; }
	else if (m === 4) { const h = hatSpace(x, y, z), n1 = fbm(x * 7, y * 7 + z * 5, 3); c = [.155 + n1 * .08, .235 + n1 * .10, .29 + n1 * .10]; const r = hypot(h[0], h[2] * .97); if (r > 1.37) { c = [.80, .57, .24]; } if (abs(r - 1.37) < .008) o.ink = .8; o.sp = .06; }
	else if (m === 5) { c = [.74, .20, .115]; const h = hatSpace(x, y, z); if (abs(abs(h[1] - .135) - .06) < .010) c = [.88, .64, .28]; }
	else if (m === 6) { const n1 = fbm(X * 9, Y * 9, 2); c = [.95 - n1 * .05, .90 - n1 * .06, .79 - n1 * .07]; }
	else if (m === 7) { const n1 = fbm(X * 14, Y * 14, 3); c = [.17 + n1 * .06, .29 + n1 * .08, .36 + n1 * .08]; o.sp = .05; }
	else if (m === 12) { c = [.76, .55, .27]; const b = toBody(X, Y, Z), e = abs(abs(b[0]) - openW(b[1]) - .125); if (e > .10 + .04 * smooth(-2.5, -1.9, b[1])) { c = [.62, .40, .18]; o.ink = .15; } const k = abs((b[1] * 3.6 + abs(b[0]) * 1) % 1 + .5); if (k < .06) o.ink = .35; }
	else if (m === 8) { c = [.90, .66, .27]; o.sp = .7; }
	else if (m === 9) { const n1 = noise(X * 13 + Y * 9, Y * 13); c = [.74 + n1 * .08, .20 + n1 * .04, .12]; }
	else if (m === 10) { const n1 = fbm(X * 8, Y * 8, 3); c = [.44 + n1 * .14, .25 + n1 * .09, .13 + n1 * .04]; const b = toBody(X, Y, Z), bl = abs(b[0] * .80 + (b[1] + 2.45) * .62); if (abs(bl - .070) < .006 && (b[1] * 16 + b[0] * 8) % 1 < -.35) o.ink = .7; }
	else if (m === 11) { feather(x, y, z); const k = noise(fAl * 34 - abs(fAc) * 24 + (fAc < 0 ? 40 : 0), 3); c = mix3([.80, .30, .17], [.95, .80, .56], smooth(.02, .95, 1 - fT * .9 + (k - .5) * .5)); c = mix3([.96, .90, .76], [.80, .27, .15], smooth(.45, 1.0, fT + (k - .5) * .25)); o.ink = abs(fAc) < .010 ? .75 : k > .74 ? .5 : 0; }
	return c;
}

export function rows(W, H, y0, y1, frame) {
	const n = W * (y1 - y0), col = new Float32Array(n * 3), dark = new Float32Array(n), ink = new Float32Array(n), ang = new Float32Array(n), mat = new Int8Array(n), dep = new Float32Array(n), nor = new Float32Array(n * 3), o = {}, L = norm([-.62, .46, .66]), rim = norm([.85, .25, -.35]), CZ = 9;
	for (let yy = y0; yy < y1; yy++) for (let xx = 0; xx < W; xx++) {
		const i = (yy - y0) * W + xx, u = (xx + .5 - W / 2) / H * frame.h + frame.x, v = frame.y - (yy + .5) / H * frame.h, rd = norm([u * .0 + (u - frame.x) / 9, (v - frame.y + frame.h / 2) / 9 , -1]), ro = [u - (u - frame.x) / 9 * 3.2 , v - (v - frame.y + frame.h / 2) / 9 * 3.2, 3.2]; let t = 0, hit = 0;
		for (let s = 0; s < 110; s++) { const d = map(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t); if (d < .0012) { hit = 1; break; } t += d * .86; if (t > 6.5) break; } if (!hit) continue;
		const X = ro[0] + rd[0] * t, Y = ro[1] + rd[1] * t, Z = ro[2] + rd[2] * t, m = M; const e = .003, a = map(X + e, Y - e, Z - e), b = map(X - e, Y - e, Z + e), c = map(X - e, Y + e, Z - e), d = map(X + e, Y + e, Z + e), nn = norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
		o.eye = 0; const al = paint(m, X, Y, Z, nn, o), ndl = nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2]; let sh = ndl > -.3 ? 1 : 0; if (sh) { SH = 1; let q = .05; const k = m === 2 || m === 1 ? 7 : 14; for (let s = 0; s < 26; s++) { const d = map(X + nn[0] * .012 + L[0] * q, Y + nn[1] * .012 + L[1] * q, Z + nn[2] * .012 + L[2] * q); sh = min(sh, k * d / q); if (sh < .01 || q > 3) break; q += clamp(d, .03, .25); } sh = clamp(sh); sh = sh * sh * (3 - 2 * sh); SH = 0; }
		SH = 1; let ao = 0, w = 1; for (let k = 1; k <= 5; k++) { const h = .045 * k * k * .5 + .02; ao += (h - map(X + nn[0] * h, Y + nn[1] * h, Z + nn[2] * h)) * w; w *= .62; } SH = 0; ao = clamp(1 - ao * 2.0);
		const skn = m === 1, wrap = skn ? .28 : .08, df = max(0, (ndl + wrap) / (1 + wrap)), up = nn[1] * .5 + .5, rm = max(0, nn[0] * rim[0] + nn[1] * rim[1] + nn[2] * rim[2]) ** 1.6 * smooth(.0, .8, 1 - nn[2]) * ao, hv = norm([L[0], L[1], L[2] + 1]), spc = max(0, nn[0] * hv[0] + nn[1] * hv[1] + nn[2] * hv[2]) ** (m === 8 ? 26 : m === 2 ? 60 : 16) * o.sp * sh;
		const s2 = skn || m === 2 ? mix(.16, 1, sh) : sh, k3 = [0, 1, 2].map(k => df * s2 * [1.02, .84, .62][k] * 1.16 + ao * mix([.30, .22, .19][k], [.34, .37, .43][k], up) * 1.05 + rm * [.55, .42, .28][k] + (skn ? (1 - s2) * df * [.16, .05, .02][k] + .03 : 0));
		for (let k = 0; k < 3; k++) col[i * 3 + k] = al[k] * k3[k] * 1.12 + spc * [1, .88, .66][k] + o.g; const S = df * s2 + ao * .34 + rm * .5; dark[i] = clamp(1 - S * .98) * (skn ? .92 : m === 2 ? 0 : 1); ink[i] = o.ink; ang[i] = skn ? .55 + nn[0] * .5 : m === 3 ? 1.3 : m === 4 ? .15 : m === 6 ? 1.1 : -.7; mat[i] = m; dep[i] = t; nor[i * 3] = nn[0]; nor[i * 3 + 1] = nn[1]; nor[i * 3 + 2] = nn[2];
	}
	return { col, dark, ink, ang, mat, dep, nor };
}

if (!isMainThread) { const { W, H, y0, y1, frame } = workerData, r = rows(W, H, y0, y1, frame); parentPort.postMessage({ y0, ...r }); }
else if (process.argv[1].endsWith('portrait.mjs')) {
	const [, , Wf, Hf, ss, out] = process.argv, W = Wf * ss, H = Hf * ss, frame = process.argv[7] ? (([x, y, h]) => ({ x, y, h }))(process.argv[7].split(',').map(Number)) : view === 'hero' ? { x: -.10, y: 1.62, h: 4.55 } : { x: .1, y: 1.8, h: 4.2 }, G = { col: new Float32Array(W * H * 3), dark: new Float32Array(W * H), ink: new Float32Array(W * H), ang: new Float32Array(W * H), mat: new Int8Array(W * H), dep: new Float32Array(W * H), nor: new Float32Array(W * H * 3) }, step = 24; let next = 0;
	await Promise.all(Array.from({ length: 16 }, async () => { while (next < H) { const y0 = next, y1 = min(H, y0 + step); next = y1; const r = await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { W, H, y0, y1, frame, view } }); w.once('message', ok); w.once('error', no); }); for (const k in G) G[k].set(r[k], y0 * W * (k === 'col' || k === 'nor' ? 3 : 1)); } }));
	const tid = new Int32Array(W * H); for (let i = 0; i < W * H; i++) tid[i] = G.mat[i] ? 1 : -1;
	const E = G.ink; const st = ss > 1 ? 2 : 1; for (let y = 0; y < H - st; y++) for (let x = 0; x < W - st; x++) { const i = y * W + x; for (const j of [i + st, i + st * W]) { const a = G.mat[i], b = G.mat[j]; if (!a && !b) continue; let e = 0; if (!a || !b) e = 1; else { const dz = abs(G.dep[i] - G.dep[j]), dn = G.nor[i * 3] * G.nor[j * 3] + G.nor[i * 3 + 1] * G.nor[j * 3 + 1] + G.nor[i * 3 + 2] * G.nor[j * 3 + 2]; if (dz > .07) e = .95; else if (a !== b && a !== 2 && b !== 2) e = .7; else if (dn < .72 && a !== 1) e = .5; } if (e) { const k = !b || a && G.dep[i] < G.dep[j] ? i : j; E[k] = max(E[k], e); } } }
	{ const c = Float32Array.from(E); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (c[i] >= .94) for (const j of [i - 1, i + 1, i - W, i + W]) if (G.mat[j]) E[j] = max(E[j], c[i] * .9); } }
	const f = finish({ W, H, ...G, tid }, +ss, { spacing: 5.4 * Hf / 1000, brush: Hf > 800 ? 3 : 2, hatchK: .60, inkK: .95, ink: [.20, .105, .06], sat: 1.05 });
	png(out, f.w, f.h, f.rgb, true); console.log('portrait', f.w, f.h);
}
