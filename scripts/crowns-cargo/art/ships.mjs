// Ship builder: lofted hull, castles, gun ports, stern gallery, beakhead, masts, yards, sails and rigging, all from a short spec.
// Local axes: +x bow, +y up, starboard is -z. Unit: metre. Waterline at y = 0.
import { Scene, hex, mix, mix3, smooth, clamp, noise, fbm, add, sub, mul, norm, cross, rng } from './engine.mjs';

const GOLD = [.86, .62, .24], CREAM = [.93, .85, .69], ROPE = [.24, .155, .09];

export const SPECS = {
	// player: "Boa Esperança"-like merchant flagship, deep blue upperworks and brass
	flagship: { L: 34, B: 9.6, H: 4.3, aft: 4.4, fore: 1.7, guns: 7, wood: '#8a5a33', paint: '#24506b', trim: GOLD, sail: '#f2e3c2', flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .80, h: 31, sq: [[17, 8.2, 8.6, 9.0], [25.5, 17.4, 5.2, 7.7]] }, { s: .50, h: 36, sq: [[19, 8.6, 9.8, 10.2], [29.5, 19.6, 6.0, 8.8]] }, { s: .20, h: 25, lateen: [17] }] },
	pinnace: { L: 21, B: 6.2, H: 2.9, aft: 2.1, fore: .6, guns: 4, wood: '#9a6a3c', paint: '#7f2f22', trim: GOLD, sail: '#f0dfba', flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .72, h: 21, sq: [[12.5, 5.6, 5.8, 6.2], [18, 12.8, 3.6, 5.2]] }, { s: .30, h: 19, lateen: [13.5] }] },
	raider: { L: 33, B: 8.6, H: 4.1, aft: 3.3, fore: 1.4, guns: 8, wood: '#54382a', paint: '#2b2420', trim: [.55, .24, .15], sail: '#cdb68d', patched: 1, stripe: '#8e2f22', flag: '#1d1715', emblem: 'glass',
		masts: [{ s: .80, h: 29, sq: [[16, 7.8, 8.0, 8.4], [24, 16.4, 4.9, 7.2]] }, { s: .50, h: 34, sq: [[18, 8.2, 9.2, 9.6], [28, 18.6, 5.6, 8.3]] }, { s: .20, h: 23, lateen: [16] }] },
	brig: { L: 25, B: 7, H: 3.3, aft: 1.9, fore: .8, guns: 5, wood: '#5f4430', paint: '#5e2a1e', trim: [.62, .45, .22], sail: '#d8c49b', patched: 1, flag: '#1d1715', emblem: 'glass',
		masts: [{ s: .74, h: 25, sq: [[14, 6.4, 6.8, 7.2], [21, 14.3, 4.2, 6.1]] }, { s: .36, h: 26, sq: [[15, 6.8, 7, 7.4], [22, 15.3, 4.3, 6.3]] }] },
	sloop: { L: 18, B: 5.4, H: 2.5, aft: 1.5, fore: .4, guns: 3, wood: '#6b4c33', paint: '#3d3a2c', trim: [.55, .40, .2], sail: '#c9ae80', patched: 1, flag: '#1d1715', emblem: 'glass',
		masts: [{ s: .70, h: 17, lateen: [12.5] }, { s: .30, h: 15, lateen: [10.5] }] },
	// player's first ship: a caravel, square sail forward and two lateens; three guns a side, two more ports shut until she is better armed
	caravel: { L: 23.5, B: 7, H: 3.0, aft: 2.35, fore: .7, guns: 5, open: [1, 2, 3], wood: '#9c6b3b', paint: '#24506b', trim: GOLD, sail: '#f4e6c6', cross: 1, flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .76, h: 23.5, sq: [[13.8, 6.2, 6.4, 6.8], [20, 14.1, 4, 5.8]] }, { s: .47, h: 23, lateen: [16.2] }, { s: .17, h: 16.5, lateen: [11.2] }] },
	fluyt: { L: 30, B: 8.4, H: 4.4, aft: 3.2, fore: 1.0, guns: 2, wood: '#94673d', paint: '#41603f', trim: GOLD, sail: '#efdfbd', flag: '#d9a441', emblem: 'none',
		masts: [{ s: .80, h: 27, sq: [[15, 7.6, 7.4, 7.8], [22, 15.3, 4.6, 6.6]] }, { s: .48, h: 31, sq: [[17, 8, 8.2, 8.6], [25.5, 17.4, 5, 7.3]] }, { s: .18, h: 21, lateen: [14.5] }] },
	// ---- step 3: the ships a captain can buy, each known by its outline, and the pirates' own
	// low and quick, two gaff sails and a jib
	swift: { L: 20, B: 5.3, H: 2.25, aft: .95, fore: .25, guns: 4, beak: .10, spritRise: .24, wood: '#a87443', paint: '#8a5a1e', trim: [.93, .85, .69], sail: '#f3e4c2', flag: '#c23b22', emblem: 'crown', jib: 1,
		masts: [{ s: .66, h: 20.5, gaff: [10.6, 5.2, 6.4, 4.2] }, { s: .33, h: 22.5, gaff: [11.8, 6.6, 8.6, 5.0] }] },
	// round as a pear, a narrow high stern, no beakhead, tall masts with narrow sails
	flute: { L: 31, B: 9.6, H: 5.5, aft: 3.6, fore: .5, guns: 4, open: [0, 1, 2, 3], beak: 0, gallery: 0, tumble: .40, round: 1, wood: '#8f6a3f', paint: '#4c6b45', trim: GOLD, sail: '#efe0bd', flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .82, h: 32, sq: [[17, 9.2, 5.9, 6.3], [26, 17.6, 3.9, 5.4]] }, { s: .50, h: 37, sq: [[19.2, 9.6, 6.6, 7.0], [30, 19.9, 4.2, 6.0]] }, { s: .16, h: 25, lateen: [16.5] }] },
	// two masts: square sails forward, a great gaff sail with a square topsail aft
	brigantine: { L: 26.5, B: 7.2, H: 3.1, aft: 1.5, fore: .7, guns: 6, beak: .12, wood: '#8a5a33', paint: '#2d5a52', trim: GOLD, sail: '#f2e3c2', flag: '#c23b22', emblem: 'crown', jib: 1,
		masts: [{ s: .74, h: 29.5, sq: [[14.6, 6.4, 7.0, 7.4], [21.8, 15, 5.0, 6.4], [27, 22.3, 3.1, 4.5]] }, { s: .37, h: 30, gaff: [15.6, 8.4, 11.6, 5.2], sq: [[24.6, 18.6, 4.0, 5.8]] }] },
	// long and low, one unbroken row of guns, three tiers of sail
	frigate: { L: 37, B: 9.0, H: 4.1, aft: 1.9, fore: .8, guns: 10, beak: .15, wood: '#6f4a2c', paint: '#1f3a52', trim: [.90, .70, .32], band: '#c99a3e', sail: '#f5e9cd', flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .81, h: 37, sq: [[16.6, 7.4, 8.4, 8.8], [25.4, 17.1, 6.0, 7.8], [32.4, 26, 3.7, 5.3]] }, { s: .52, h: 42, sq: [[18.4, 7.8, 9.6, 10], [28.6, 18.9, 6.8, 8.9], [36.8, 29.3, 4.2, 6.1]] }, { s: .22, h: 32, lateen: [17], sq: [[26.4, 19.8, 4.0, 5.6]] }] },
	// step 4: the same two ships drawn apart for small sizes. The fluyt: fatter, pale wood, tan sails, only two sails on the fore mast's side of her;
	// the frigate: nearly black, a broad cream gun band, white sails and headsails
	flute2: { L: 29, B: 10.6, H: 6.6, aft: 3.4, fore: .5, guns: 4, open: [0, 1, 2, 3], beak: 0, gallery: 0, tumble: .44, round: 1, wood: '#c0904f', paint: '#5d8f4e', trim: [.96, .90, .72], sail: '#d79a55', flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .84, h: 25, sq: [[17.4, 9.8, 6.4, 6.8]] }, { s: .48, h: 33, sq: [[19.6, 10.4, 7.6, 8.0], [28.4, 20.3, 4.6, 6.8]] }, { s: .14, h: 23, lateen: [15] }] },
	frigate2: { L: 37, B: 9.0, H: 4.1, aft: 1.9, fore: .8, guns: 10, beak: .15, jib: 1, wood: '#3f2d25', paint: '#1b2f45', trim: [.95, .80, .42], band: '#f0dca4', sail: '#fdf6e4', flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .81, h: 37, sq: [[16.6, 7.4, 8.4, 8.8], [25.4, 17.1, 6.0, 7.8], [32.4, 26, 3.7, 5.3]] }, { s: .52, h: 42, sq: [[18.4, 7.8, 9.6, 10], [28.6, 18.9, 6.8, 8.9], [36.8, 29.3, 4.2, 6.1]] }, { s: .22, h: 32, lateen: [17], sq: [[26.4, 19.8, 4.0, 5.6]] }] },
	// the first ship of the other three captains: the same caravel in their colours, so that boxes and gun places stay the same
	caravelHale: { L: 23.5, B: 7, H: 3.0, aft: 2.35, fore: .7, guns: 5, open: [1, 2, 3], wood: '#8a5c36', paint: '#7d2a22', trim: GOLD, sail: '#f1e6cc', cross: 1, flag: '#24405e', emblem: 'crown',
		masts: [{ s: .76, h: 23.5, sq: [[13.8, 6.2, 6.4, 6.8], [20, 14.1, 4, 5.8]] }, { s: .47, h: 23, lateen: [16.2] }, { s: .17, h: 16.5, lateen: [11.2] }] },
	caravelAnnika: { L: 23.5, B: 7, H: 3.0, aft: 2.35, fore: .7, guns: 5, open: [1, 2, 3], wood: '#a4754a', paint: '#c98f2e', trim: GOLD, sail: '#efe0bb', cross: 1, flag: '#1f1d22', emblem: 'crown',
		masts: [{ s: .76, h: 23.5, sq: [[13.8, 6.2, 6.4, 6.8], [20, 14.1, 4, 5.8]] }, { s: .47, h: 23, lateen: [16.2] }, { s: .17, h: 16.5, lateen: [11.2] }] },
	caravelMarco: { L: 23.5, B: 7, H: 3.0, aft: 2.35, fore: .7, guns: 5, open: [1, 2, 3], wood: '#94603a', paint: '#2f6b4f', trim: GOLD, sail: '#f6e2b8', cross: 1, flag: '#b8431f', emblem: 'crown',
		masts: [{ s: .76, h: 23.5, sq: [[13.8, 6.2, 6.4, 6.8], [20, 14.1, 4, 5.8]] }, { s: .47, h: 23, lateen: [16.2] }, { s: .17, h: 16.5, lateen: [11.2] }] },
	// high castles, four masts, two rows of guns
	galleon: { L: 38, B: 11.4, H: 5.2, aft: 7.4, fore: 3.6, guns: 8, row2: 1, beak: .15, wood: '#80502c', paint: '#8a2f22', trim: GOLD, sail: '#f1dfb8', cross: 1, flag: '#c23b22', emblem: 'crown',
		masts: [{ s: .82, h: 36, sq: [[20, 10.6, 9.0, 9.4], [29.6, 20.5, 5.4, 8.0]] }, { s: .55, h: 42, sq: [[22.5, 10.4, 10.8, 11.3], [34.5, 23.1, 6.6, 9.6]] }, { s: .28, h: 32, lateen: [21] }, { s: .08, h: 26, lateen: [17] }] },
	// grab: built on the west coast of India on a galley's lines, with a long low prow open over the water, a high stern and a mixed rig
	// three great lateens on a slim hull with a spur and an overhanging stern: a Mediterranean build far from home
	grab: { L: 28, B: 7.4, H: 3.0, aft: 2.5, fore: 0, guns: 6, beak: .22, gallery: 0, spur: 1, wood: '#6d4527', paint: '#7a2f22', trim: [.88, .72, .42], sail: '#dcc698', stripe: '#a3532c', flag: '#1d1715', emblem: 'glass',
		masts: [{ s: .66, h: 25, sq: [[14.5, 6.6, 7.4, 7.9], [21.5, 14.8, 4.4, 6.6]] }, { s: .22, h: 21, lateen: [15.5] }] },
	xebec: { L: 30, B: 6.9, H: 2.7, aft: 1.7, fore: .3, guns: 7, beak: .17, gallery: 0, spur: 1, wood: '#4d3a2e', paint: '#2f3f3c', trim: [.70, .30, .16], sail: '#c9b58a', stripe: '#35505a', flag: '#1d1715', emblem: 'glass',
		masts: [{ s: .82, h: 25, lateen: [18.5] }, { s: .50, h: 29, lateen: [21.5] }, { s: .14, h: 20, lateen: [14] }] },
};

export function ship(type, { furled = false, brace = .22, wind = [0, 0, 1], damage = 0, seed = 5, guns = true, crew = true } = {}) {
	const q = typeof type === 'string' ? SPECS[type] : type, S = new Scene(), R = rng(seed), { L, B, H } = q, hb = B / 2, wood = hex(q.wood), paint = hex(q.paint), trim = q.trim;
	const sheer = s => H + (s < .5 ? 2.3 * (.5 - s) ** 1.8 : 3.4 * (s - .5) ** 2.1) * H * .42;
	const top = s => sheer(s) + q.aft * (.55 * (1 - smooth(.33, .345, s)) + .45 * (1 - smooth(.155, .17, s))) + q.fore * smooth(.80, .812, s) + .0;
	const full = s => s < .5 ? mix(.62, 1, Math.sin(Math.PI * s) ** .8) : (1 - ((s - .5) / .5) ** 2.6) ** .6;
	const wl = s => s < .5 ? mix(.22, .96, smooth(-.02, .42, s)) : (1 - ((s - .5) / .5) ** 1.9) ** .82 * .96;
	const ro = q.round ? (s, v) => { const a = .26 + .74 * smooth(-.04, .17, s) ** .7; return mix(a, Math.max(a, .8), smooth(.62, 1.15, v)); } : () => 1, half = (s, y) => { const h = sheer(s), v = y / h; if (v < 0) return hb * wl(s) * (1 + v * .9) * ro(s, 0); const b = v < .55 ? mix(wl(s), full(s), Math.sin(v / .55 * Math.PI / 2)) : full(s) * (1 - (q.tumble ?? .15) * Math.min(1.5, (v - .55) / .45) ** 1.25); return hb * b * ro(s, v); };
	const hx = (s, y) => (s - .5) * L + smooth(.62, 1, s) * y * .34 - (1 - smooth(0, .22, s)) * y * .2;
	const pt = (s, y, side) => [hx(s, y), y, half(s, y) * side];
	const gy = .60, gs = Array.from({ length: q.guns }, (_, i) => mix(.17, .80, (i + .5) / q.guns)), gs2 = q.row2 ? [.20, .255, .31, .862, .915] : [];
	const hull = S.mat({ hatch: .12, c: wood, gloss: .10, tex(u, v, o) {
		const s = u, y = v, d = (y - (sheer(s) - H)) / H, xm = s * L, n = fbm(xm * .5, y * 5, 3), pl = Math.abs((((y - sheer(s)) / .34) % 1 + 1) % 1 - .5) * 2, st = Math.floor((y - sheer(s)) / .34);
		let c = mul(wood, .78 + n * .5), ink = pl > .86 ? .32 : 0; if (Math.abs(((xm + st * 2.7) / 5.1) % 1) < .012) ink = .4;
		if (d < .10) { c = mix3(mul(wood, .42), [.20, .22, .18], .5); }
		if (d > .985) { // painted upperworks with a row of ornament
			c = mul(paint, .85 + n * .35); const e = y - (sheer(s) - H * .015), rl = top(s) - y; ink *= .5;
			const k = Math.abs((xm / 1.15) % 1 - .5) * 2, ro = Math.abs(((e - .62) / .42)); if (e > .1 && k + ro < .78) { c = trim; if (k + ro > .62) ink = .7; if (k + ro < .28) c = mul(paint, .7); }
			if (e < .14 || rl < .34 || Math.abs(e - 1.24) < .07) { c = mul(trim, .95); } if (Math.abs(e - .16) < .05 || Math.abs(rl - .36) < .05) ink = .8;
			if (q.aft > 2 && s < .3 && e > 1.55 && rl > .7) { const wx = Math.abs((xm / 1.7) % 1 - .5) * 1.7, wy = Math.abs(e - 2.15); if (wx < .34 && wy < .42) { c = [.16, .12, .10]; o.glow = .5; if (wx > .26 || wy > .34) { c = trim; o.glow = 0; } if (Math.abs(wx) < .04 || Math.abs(wy) < .04) { o.glow = 0; ink = .8; } } }
		}
		for (const [a, b] of [[.40, .475], [.80, .865]]) if (d > a && d < b) { c = mul(wood, .5); ink = Math.max(ink * .5, d > b - .012 || d < a + .012 ? .85 : .1); }
		if (q.band && d > .47 && d < .74) { c = mul(hex(q.band), .82 + n * .35); ink *= .5; if (d > .725 || d < .485) ink = .8; }
		if (guns && q.row2) for (const g of gs2) { const dx = Math.abs(s - g) * L, dy = Math.abs(y - sheer(s) - .72); if (dx < .5 && dy < .46) { c = [.10, .065, .05]; ink = .9; if (dx > .36 || dy > .32) { c = trim; ink = dx > .45 || dy > .41 ? .8 : 0; } } }
		if (guns) for (const g of gs) { const dx = Math.abs(s - g) * L, dy = Math.abs(d - gy) * H; if (dx < .56 && dy < .50) { c = [.10, .065, .05]; ink = .9; if (dx > .42 || dy > .37) { c = trim; ink = dx > .51 || dy > .46 ? .8 : 0; } } }
		if (damage && noise(xm * .9 + seed, y * 1.4) > 1.02 - damage * .4 && d < .98) { c = [.09, .06, .05]; ink = .8; }
		o.r = c[0]; o.g = c[1]; o.b = c[2]; o.ink = ink;
	} });
	const NU = 96, rows = [-1.6, -.5, 0]; for (let i = 1; i <= 18; i++) rows.push(i / 18);
	const P = (i, j, side) => { const s = i / NU, y = rows[j] <= 0 ? rows[j] : rows[j] * top(s); return [pt(s, y, side), [s, y]]; };
	S.g++;
	const nr = (i, j, side) => { const s = i / NU, y = Math.max(-.5, rows[j] <= 0 ? rows[j] : rows[j] * sheer(s)), e = .004, a = pt(Math.min(.999, s + e), y, side), b = pt(Math.max(0, s - e), y, side), c = pt(Math.min(s, .998), y + .05, side), d = pt(Math.min(s, .998), y - .05, side); let n = norm(cross(sub(a, b), sub(c, d))); if (n[2] * side < 0) n = mul(n, -1); return n; };
	for (const side of [-1, 1]) for (let i = 0; i < NU; i++) for (let j = 0; j + 1 < rows.length; j++) {
		const [a, ua] = P(i, j, side), [b, ub] = P(i + 1, j, side), [c, uc] = P(i + 1, j + 1, side), [d, ud] = P(i, j + 1, side), na = nr(i, j, side), nb = nr(i + 1, j, side), nc = nr(i + 1, j + 1, side), nd = nr(i, j + 1, side);
		S.tri(a, b, c, hull, ua, ub, uc, na, nb, nc); S.tri(a, c, d, hull, ua, uc, ud, na, nc, nd);
	}
	// stern: gallery windows, carved frame, emblem
	const Ts = top(0), Th = Ts + 1.5, stern = S.mat({ hatch: .1, c: paint, tex(u, v, o) {
		const y = v, w = half(0, Math.min(y, Ts)), z = u * w, n = fbm(z, y * 4, 2), base = sheer(0); let c = mul(paint, .85 + n * .4), ink = 0;
		if (y < base * .62) { c = mul(wood, .7 + n * .5); if (Math.abs((y / .34) % 1 - .5) > .44) ink = .35; }
		const row = (y0, h, cnt) => { if (y > y0 && y < y0 + h) { const k = (z / w * .5 + .5) * cnt, f = Math.abs(k % 1 - .5) * 2, g = Math.abs((y - y0) / h - .5) * 2; if (Math.abs(z) < w * .86 && f < .72 && g < .8) { c = [.30, .19, .10]; o.glow = .62; if (f > .56 || g > .66) { c = trim; o.glow = 0; ink = .3; } else if (Math.abs(f - .02) < .06 || g < .08) { o.glow = .1; ink = .7; } } else { c = mul(paint, .7); } } };
		row(base * .70, base * .32, 5); row(base * 1.12, Math.min(1.7, q.aft * .42), 4);
		for (const l of [base * .64, base * 1.06, base * 1.12 + Math.min(1.7, q.aft * .42) + .12]) if (Math.abs(y - l) < .15) { c = trim; ink = Math.abs(y - l) > .1 ? .8 : (Math.abs((z / .5) % 1) < .15 ? .5 : 0); }
		const yc = Ts + .1, r = Math.hypot(z / 1.25, (y - yc) / 1.0); if (r < .95) { c = q.emblem === 'crown' ? [.70, .19, .11] : [.14, .10, .08]; if (r > .78) { c = trim; } if (q.emblem === 'crown') { const zz = Math.abs(z), yy = y - yc; if ((yy > -.42 && yy < -.2 && zz < .55) || (yy >= -.2 && yy < .42 - Math.abs((zz % .37) - .185) * 2.6 && zz < .56)) c = [.95, .75, .33]; } if (Math.abs(r - .78) < .05 || r > .9) ink = .8; }
		if (Math.abs(z) > w * .9) { c = trim; ink = Math.abs((y / .55) % 1) < .12 ? .7 : 0; }
		o.r = c[0]; o.g = c[1]; o.b = c[2]; o.ink = ink;
	} });
	S.g++;
	for (let i = 0; i < 16; i++) for (let j = 0; j < 22; j++) { const f = (a, b) => { const u = a / 8 - 1, tp = Ts + 1.5 * Math.cos(u * Math.PI / 2) ** .7, y = mix(-.4, tp, b / 22), w = half(0, Math.min(y, Ts)) * (y > Ts ? 1 : 1); return [[hx(0, y) - .02 - .25 * Math.cos(u * 1.4), y, u * w], [u, y]]; }; const a = f(i, j), b = f(i + 1, j), c = f(i + 1, j + 1), d = f(i, j + 1); S.tri(a[0], b[0], c[0], stern, a[1], b[1], c[1]); S.tri(a[0], c[0], d[0], stern, a[1], c[1], d[1]); }
	// decks and rails
	const deck = S.mat({ c: [.72, .55, .36], tex(u, v, o) { const k = Math.abs((v * 9) % 1); const n = noise(u * 30, v * 40); o.r *= .85 + n * .25; o.g *= .85 + n * .25; o.b *= .85 + n * .25; o.ink = k < .1 ? .5 : 0; } }), rail = S.mat({ c: mul(trim, .92), gloss: .2 }), dkw = S.mat({ c: mul(wood, .62) }), gold = S.mat({ c: GOLD, gloss: .6 });
	S.g++; S.patch((u, v) => { const s = u * .985 + .005, y = top(s) - 1.05; return [hx(s, y), y, (v * 2 - 1) * half(s, y) * .97]; }, 160, 2, deck, 1, 2);
	for (const side of [-1, 1]) { S.g++; let p = null; for (let i = 0; i <= 90; i++) { const s = i / 90 * .985, y = top(s) + .06, c = [hx(s, y), y, half(s, y) * side]; if (p) S.tube(p, c, .13, .13, rail, 5); p = c; } }
	let _l, _g; function lidMat() { return _l ??= S.mat({ c: [.66, .19, .11] }); } function gunMat() { return _g ??= S.mat({ c: [.17, .15, .14], gloss: .5 }); }
	// gun port lids and barrels
	if (guns) for (const side of [-1, 1]) for (const [gi, g] of gs.entries()) {
		const y = sheer(g) - H + gy * H, c = pt(g, y, side), lid = lidMat(); S.g++;
		const yt = y + .46, a = pt(g, yt, side), w = .5, out = .72; if (q.open && !q.open.includes(gi)) { const e = pt(g, yt - .92, side); S.quad([a[0] - w, yt, a[2] + side * .05], [a[0] + w, yt, a[2] + side * .05], [e[0] + w, yt - .92, e[2] + side * .06], [e[0] - w, yt - .92, e[2] + side * .06], lid); continue; }
		S.quad([a[0] - w, yt, a[2]], [a[0] + w, yt, a[2]], [a[0] + w, yt + .42, a[2] + side * out], [a[0] - w, yt + .42, a[2] + side * out], lid);
		S.tube([c[0], y - .05, c[2] - side * .3], [c[0], y + .02, c[2] + side * .85], .22, .19, gunMat(), 8);
	}
	if (guns) for (const side of [-1, 1]) for (const g of gs2) { const y = sheer(g) + .72, a = pt(g, y + .42, side), c = pt(g, y, side); S.g++; S.quad([a[0] - .45, a[1], a[2]], [a[0] + .45, a[1], a[2]], [a[0] + .45, a[1] + .38, a[2] + side * .62], [a[0] - .45, a[1] + .38, a[2] + side * .62], lidMat()); S.tube([c[0], y - .05, c[2] - side * .3], [c[0], y, c[2] + side * .7], .18, .15, gunMat(), 8); }
	// quarter galleries
	if (q.aft > 2 && q.gallery !== 0) for (const side of [-1, 1]) {
		const y0 = sheer(.05) * .62, y1 = sheer(.05) * 1.28, gm = S.mat({ hatch: .1, c: paint, tex(u, v, o) { const f = Math.abs((u / .8) % 1 - .5) * 2, g = v / (y1 - y0); if (g > .28 && g < .78 && f < .7) { o.r = .3; o.g = .19; o.b = .1; o.glow = .6; if (f > .55) { o.glow = 0;[o.r, o.g, o.b] = trim; } o.ink = Math.abs(g - .53) < .03 ? .7 : 0; } else if (Math.abs(g - .2) < .06 || g > .86) { [o.r, o.g, o.b] = trim; o.ink = .15; } } });
		S.g++; const xa = hx(.01, (y0 + y1) / 2), z0 = half(.05, y0) * side, zz = z0 + side * .55; S.box(xa, y0, Math.min(z0 - side * .5, zz), xa + 3.0, y1, Math.max(z0 - side * .5, zz), gm);
		for (const [ya, yb, ta] of [[y1, y1 + .9, .15], [y0, y0 - .9, .1]]) { const zi = z0 - side * .5, A = [xa - .15, ya, zz + side * .12], B = [xa + 3.15, ya, zz + side * .12], C = [xa + 2.3, yb, zi + side * .4], D = [xa + .7, yb, zi + side * .4]; S.g++; S.quad(A, B, C, D, rail); S.tri(A, D, [xa - .15, ya, zi], rail); S.tri(B, C, [xa + 3.15, ya, zi], rail); }
	}
	// beakhead and bowsprit
	const xb = hx(1, sheer(1) * .7), yb = sheer(1) * .72, bk = L * (q.beak || .13); S.g++; const head = q.beak !== 0;
	const knee = t => [xb - .6 + t * bk, yb - .4 + t * t * 1.5]; if (head) for (let i = 0; i < 8; i++) { const a = knee(i / 8), b = knee((i + 1) / 8), h = t => 1.5 * (1 - t) + .35, ta = h(i / 8), tb = h((i + 1) / 8); for (const z of [-.16, .16]) S.quad([a[0], a[1] - ta, z], [b[0], b[1] - tb, z], [b[0], b[1], z], [a[0], a[1], z], dkw); S.quad([a[0], a[1], -.16], [b[0], b[1], -.16], [b[0], b[1], .16], [a[0], a[1], .16], rail); S.quad([a[0], a[1] - ta, -.16], [b[0], b[1] - tb, -.16], [b[0], b[1] - tb, .16], [a[0], a[1] - ta, .16], dkw); }
	const tip = knee(1); if (head) for (const side of q.spur ? [] : [-1, 1]) for (const dy of [0, .85]) { const s0 = .955, y0 = sheer(s0) * (.72 + dy * .2), a = pt(s0, y0, side); let p = a; S.g++; for (let i = 1; i <= 8; i++) { const t = i / 8, c = [mix(a[0], tip[0], t), mix(a[1], tip[1] + .1, t) - Math.sin(t * Math.PI) * .55, a[2] * (1 - t) ** 1.2]; S.tube(p, c, .14, .12, rail, 5); p = c; } }
	if (head && !q.spur && L > 22) S.g++, S.lathe(tip[0] + .15, tip[1] - .3, 0, [[.1, -.4], [.42, 0], [.36, .7], [.5, 1.0], [.3, 1.25], [.36, 1.55], [.26, 1.85], [0, 2.0]], gold, 10);
	const bs0 = [hx(.93, 0) - 1, sheer(1) * .98 + q.fore * .3, 0], bl = L * (q.spur ? .30 : q.jib ? .40 : .43), ba = q.spritRise ?? (q.spur ? .16 : .42), bs = add(bs0, [bl * Math.cos(ba), bl * Math.sin(ba), 0]); S.g++; const spar = S.mat({ c: [.60, .41, .24], gloss: .15, hatch: .9 }); S.tube(bs0, bs, .32, .14, spar, 8);
	// sails
	const cs = hex(q.sail), sailM = S.mat({ sail: true, trans: .62, hatch: 1.35, c: cs, tex(u, v, o) {
		const n = fbm(u * 5 + 3, v * 7, 3), seam = Math.abs((u * 9) % 1 - .5) * 2; let k = .90 + n * .2, c = mul(cs, k); o.ink = seam > .965 ? .28 : 0; if (Math.abs(v - .2) < .012) o.ink = .3; if (v > .19 && v < .21 && Math.abs((u * 18) % 1 - .5) < .1) o.ink = .6;
		if (u < .012 || u > .988 || v > .985) { c = mul(cs, .72); o.ink = .3; }
		if (q.stripe && Math.abs((v * 3.2) % 1 - .5) < .17) c = mix3(c, hex(q.stripe), .72);
		if (q.cross) { const x = Math.abs(u - .5), y = v - .50, d = Math.abs((x % .115) - .0575); if (u > .001 && ((y > .10 && y < .155 && x < .17) || (y <= .085 && y > -.12 + d * 1.5 && x < .17))) c = mix3(c, [.72, .20, .12], .85); }
		if (q.patched) { const px = Math.floor(u * 5), py = Math.floor(v * 5); if (((px * 7 + py * 13 + seed * 3) % 11) === 0) { const fu = u * 5 % 1, fv = v * 5 % 1; if (fu > .15 && fu < .8 && fv > .2 && fv < .85) { c = mul(cs, .74); if (fu < .2 || fu > .75 || fv < .25 || fv > .8) o.ink = .55; } } }
		if (damage && noise(u * 9 + seed, v * 9) > 1.03 - damage * .3) { c = [.25, .17, .12]; o.ink = .8; }
		o.r = c[0]; o.g = c[1]; o.b = c[2];
	} });
	const latM = q.cross ? S.mat({ ...S.mats[sailM], tex: (u, v, o, ...r) => { q.cross = 0; S.mats[sailM].tex(u, v, o, ...r); q.cross = 1; } }) : sailM;
	const jibM = q.jib ? S.mat({ ...S.mats[sailM], tex: (u, v, o) => { const n = fbm(u * 5 + 3, v * 7, 3), sm = Math.abs((v * 7) % 1 - .5) * 2, c = mul(cs, .92 + n * .18); o.r = c[0]; o.g = c[1]; o.b = c[2]; o.ink = sm > .95 ? .28 : u < .03 || u > .97 || v > .97 ? .35 : 0; } }) : 0;
	const yard = (mx, y, w, br) => { const d = [Math.sin(br), 0, Math.cos(br)], c = [mx + .55, y, 0]; S.g++; S.tube(c, add(c, mul(d, w)), .24, .1, spar, 7); S.tube(c, add(c, mul(d, -w)), .24, .1, spar, 7); return s => add(c, mul(d, w * s)); };
	const tops = [], deckY = s => top(s) - 1.05;
	for (const [mi, m] of q.masts.entries()) {
		const mx = hx(m.s, 0), y0 = deckY(m.s) - .5, low = m.gaff && !m.sq ? m.gaff[0] + m.gaff[3] * .62 + 1 : m.gaff ? m.gaff[0] + 1.6 : m.lateen ? m.h * .74 : (m.sq[0][0] + 1.2); S.g++; S.tube([mx, y0, 0], [mx, low + 1, 0], .42 * L / 34, .32 * L / 34, spar, 9); S.tube([mx + .3, low - .6, 0], [mx + .3, m.h, 0], .24 * L / 34, .08, spar, 7);
		if (L > 22) { S.g++; S.lathe(mx, low - .1, 0, [[.35, -.7], [1.25, 0], [1.45, .75]], S.mat({ c: mul(wood, 1.05), hatch: 1.4 }), 14); }
		tops.push({ mx, low, h: m.h, m }); const br = brace;
		if (m.sq) m.sq.forEach(([yt, yf, wt, wf], k) => {
			const Y = yard(mx, yt, wt * 1.12, br), n = [Math.cos(br), 0, -Math.sin(br)], d = [Math.sin(br), 0, Math.cos(br)], hh = yt - yf; S.g++;
			if (furled) { let p = null; for (let i = 0; i <= 26; i++) { const u = i / 13 - 1, r = (.5 * (1 - Math.abs(u) ** 3) + .12) * (i % 3 ? 1 : .72) * L / 34, c = add(Y(u * .9), [.05, .32, 0]); if (p) S.tube(p.c, c, p.r, r, sailM, 8); p = { c, r }; } return; }
			const dep = hh * .40; S.patch((u, v) => { const a = u * 2 - 1, w = mix(wt, wf, v) * (1 - .055 * Math.sin(Math.PI * v)), fo = dep * Math.max(0, 1 - a * a) ** .62 * Math.sin(Math.PI * (.0 + .80 * v)) ** .85 + .35, y = yt - .1 - hh * v + v * v * (1 - a * a) * hh * .13; return [mx + .55 + n[0] * fo + d[0] * a * w, y, n[2] * fo + d[2] * a * w]; }, 22, 18, sailM);
			for (const a of [-1, 1]) { const ft = [mx + .9 + d[0] * a * wf * .98, yf - .1, d[2] * a * wf * .98]; if (k === 0) { S.line(ft, pt(Math.max(.03, m.s - .2), top(Math.max(.03, m.s - .2)), a), .07, ROPE); S.line(ft, pt(Math.min(.97, m.s + .14), sheer(.8), a), .06, ROPE); } }
			S.line(Y(-1), [mx + .3, yt + hh * .28, 0], .05, ROPE); S.line(Y(1), [mx + .3, yt + hh * .28, 0], .05, ROPE);
		});
		if (m.gaff) { // fore-and-aft sail between a gaff and a boom, behind the mast: [throat, luff, foot, gaff]
			const [yt, lf, ft, gl] = m.gaff, x0 = mx - .45, A = [x0, yt - lf, 0], T = [x0, yt, 0], K = [x0 - gl * .78, yt + gl * .62, .5], C = [x0 - ft, yt - lf + .7, .9], sd = wind[2] >= 0 ? 1 : -1; K[2] *= sd; C[2] *= sd;
			S.g++; S.tube(T, add(K, mul(sub(K, T), .06)), .17, .09, spar, 7); S.g++; S.tube([A[0], A[1] - .15, 0], add([C[0], C[1] - .15, C[2]], mul(sub(C, A), .05)), .18, .11, spar, 7); S.g++;
			S.patch((u, v) => { const e = add(mul(T, 1 - u), mul(K, u)), f = add(mul(A, 1 - u), mul(C, u)), p = add(mul(e, 1 - v), mul(f, v)), b = Math.sin(Math.PI * u) ** .75 * Math.sin(Math.PI * (.12 + v * .8)) * ft * .15; return [p[0], p[1], p[2] + b * sd]; }, 18, 14, latM);
			S.line(add(K, [0, .1, 0]), [mx + .3, m.sq ? low + 1 : m.h * .9, 0], .05, ROPE); S.line(C, [hx(.02, Ts), Ts + .5, 0], .06, ROPE);
		}
		if (m.lateen) {
			const yl = m.lateen[0], ll = yl * 1.32, A = [mx + ll * .42, yl * .50 + deckY(m.s) * .32, .55], T = [mx - ll * .42, m.h * .93, .55], C = [mx - ll * .50, deckY(m.s) + 2.6, .4]; S.g++; const mid = mul(add(A, T), .5); S.tube(mid, A, .22, .1, spar, 7); S.tube(mid, T, .22, .08, spar, 7); S.g++;
			if (furled) { let p = null; for (let i = 0; i <= 22; i++) { const t = i / 22, c = add(add(mul(A, 1 - t), mul(T, t)), [0, -.25, 0]), r = (.36 * Math.sin(Math.PI * clamp(t * .9 + .06)) + .08) * (i % 3 ? 1 : .72); if (p) S.tube(p.c, c, p.r, r, sailM, 7); p = { c, r }; } }
			else S.patch((u, v) => { const e = add(mul(A, 1 - u), mul(T, u)), f = add(mul(A, 1 - u), mul(C, u)), p = add(mul(e, 1 - v), mul(f, v)), b = Math.sin(Math.PI * u) ** .7 * Math.sin(Math.PI * v) * ll * .11 + u * Math.sin(Math.PI * v) * .8; return [p[0] - u * Math.sin(v * Math.PI) * -.4, p[1], p[2] + b * (wind[2] >= 0 ? 1 : -1)]; }, 18, 14, latM);
			S.line(C, [hx(.02, Ts), Ts + .6, 0], .06, ROPE);
		}
	}
	// rigging
	for (const [i, t] of tops.entries()) {
		const s0 = t.m.s, nS = L > 28 ? 6 : 4;
		for (const a of [-1, 1]) { const base = [], hi = [t.mx, t.low - .2, a * .35]; S.g++; for (let k = 0; k < nS; k++) { const s = s0 + .012 - k * .028 * 30 / L * L / 30, y = top(Math.max(.01, s)); base.push([hx(s, y), y, half(Math.max(.01, s), y) * a * 1.03]); S.line(base[k], hi, .085, ROPE); } const nR = Math.floor((t.low - base[0][1]) / .62); for (let r = 1; r < nR; r++) { const f = r / nR; S.line(add(mul(base[0], 1 - f), mul(hi, f)), add(mul(base[nS - 1], 1 - f), mul(hi, f)), .04, ROPE); } if (t.m.sq) for (const k of [-.5, .5]) S.line([t.mx + k, t.low + .7, a * 1.4 * L / 34], [t.mx + .3, t.h * .86, 0], .05, ROPE); S.line([t.mx + .3, t.h * .9, 0], [hx(Math.max(.02, s0 - .2), 0), top(Math.max(.02, s0 - .2)), half(Math.max(.02, s0 - .2), sheer(.1)) * a], .05, ROPE); }
		const prev = tops[i - 1]; if (!prev) { S.line([t.mx, t.low, 0], add(mul(bs0, .45), mul(bs, .55)), .10, ROPE); S.line([t.mx + .3, t.h * .9, 0], bs, .07, ROPE); }
		else { S.line([t.mx, t.low, 0], [prev.mx - .3, deckY(prev.m.s) + 1.2, 0], .10, ROPE); S.line([t.mx + .3, t.h * .9, 0], [prev.mx, prev.low + 1, 0], .07, ROPE); }
	}
	S.line(bs, [xb + .4, 1.0, 0], .09, ROPE);
	// spritsail
	if (q.jib && !furled) { const t = tops[0], H0 = [t.mx + .5, t.h * .80, 0], F0 = add(mul(bs0, .06), mul(bs, .94)), sd = wind[2] >= 0 ? 1 : -1; for (const [k, top2, f] of [[0, .97, 1], [1, .60, .56]]) { const hd = add(mul(H0, top2), mul(F0, 1 - top2)), tk = add(mul(bs0, 1 - f), mul(F0, f)), cl = [t.mx + 1.6 + k * .6 + (1 - k) * 1.4, deckY(t.m.s) + 2.0 + (1 - k) * .8, 1.3 * sd]; hd[1] = mix(F0[1], H0[1], top2); S.g++; S.line(tk, hd, .07, ROPE); S.patch((u, v) => { const e = add(mul(hd, 1 - v), mul(tk, v)), c = add(mul(hd, 1 - v), mul(cl, v)), p = add(mul(e, 1 - u), mul(c, u)); p[2] += sd * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) ** .7 * L * .045; return p; }, 12, 14, jibM); } }
	if (!furled && L > 28 && !q.jib && !q.spur) { const c = add(mul(bs0, .28), mul(bs, .72)), w = L * .16; S.g++; S.tube(add(c, [0, -.3, 0]), add(c, [w * .2, -.3, w]), .17, .08, spar, 6); S.tube(add(c, [0, -.3, 0]), add(c, [-w * .2, -.3, -w]), .17, .08, spar, 6); S.g++; S.patch((u, v) => { const a = u * 2 - 1; return [c[0] + a * w * .18 + (1 - a * a) * Math.sin(Math.PI * v * .8) * 1.5 + .1, c[1] - .4 - v * L * .115 + v * v * (1 - a * a) * .5, a * w * .92]; }, 12, 8, sailM); }
	// flags
	const fc = hex(q.flag), fl = (p, len, h0, h1, em) => { const wd = norm(wind), fm = S.mat({ flag: true, trans: .7, c: fc, hatch: 1.4, tex(u, v, o) { const x = u * len, y = (v - .5) * mix(h0, h1, u); let c = mul(fc, .9 + noise(u * 8, v * 5) * .2); if (em === 'crown') { const xx = x - len * .42, zz = Math.abs(xx); if ((y > h0 * .10 && y < h0 * .2 && zz < h0 * .3) || (y <= h0 * .1 && y > -h0 * .25 + Math.abs((zz % (h0 * .2)) - h0 * .1) * 2 && zz < h0 * .3)) c = [.97, .78, .34]; if (v < .07 || v > .93) c = [.95, .75, .32]; } if (em === 'glass') { const xx = x - len * .42, k = Math.abs(xx) < Math.abs(y) * .75 + .06 && Math.abs(y) < h0 * .27; if (k) c = [.88, .80, .64]; if (Math.abs(Math.abs(y) - h0 * .30) < h0 * .04 && Math.abs(xx) < h0 * .27) c = [.75, .24, .14]; } o.r = c[0]; o.g = c[1]; o.b = c[2]; } }); S.g++; S.patch((u, v) => { const side = norm(cross(wd, [0, 1, 0])), wv = Math.sin(u * len * 1.5 + p[0]) * .32 * Math.min(1, u * 3), y = -(v - .5) * mix(h0, h1, u) - u * u * len * .10 + Math.sin(u * len * 1.1) * .12; return add(add(p, mul(wd, u * len)), add(mul(side, wv), [0, y, 0])); }, 22, 6, fm); };
	for (const t of tops) fl([t.mx + .3, t.h - .3, 0], L * (t.h === Math.max(...q.masts.map(m => m.h)) ? .24 : .16), .9, .12, '');
	const es = [hx(0, Ts) - .3, Ts + .4, 0], et = add(es, [-1.4, L * .19, 0]); S.g++; S.tube(es, et, .1, .06, spar, 6); fl(add(et, [0, -1.5, 0]), L * .17, 2.7 * L / 32, 2.6 * L / 32, q.emblem);
	// lanterns
	const glass = S.mat({ c: [1, .86, .5], nohatch: 1, tex(u, v, o) { o.glow = .5; if ((u * 6) % 1 < .16) { o.glow = 0; o.r = .4; o.g = .26; o.b = .1; } } }); S.g++;
	for (const z of L > 28 ? [-1.9, 1.9] : [0]) { const x = hx(0, Ts) - .5, y = Ts + 1.1; S.tube([x + .4, Ts, z], [x, y, z], .06, .06, gold, 5); S.lathe(x, y, z, [[.12, 0], [.34, .12], [.42, .8]], glass, 10); S.lathe(x, y + .8, z, [[.5, 0], [.3, .28], [.08, .5], [0, .8]], gold, 10); }
	if (crew) { const cl = ['#8d2f22', '#c9b48a', '#2f4d5c', '#5b4a35', '#b98a3a'].map(c => S.mat(c)), skin = [[.80, .58, .42], [.55, .36, .24], [.70, .48, .33]].map(c => S.mat({ c })), hat = S.mat('#33241c'); for (let i = 0; i < L / 2.6; i++) { const s = mix(.05, .9, R()), y = deckY(s), z = (R() * 1.5 - .75) * half(s, y), x = hx(s, y); S.g++; S.lathe(x, y, z, [[.18, 0], [.24, .8], [.30, 1.35], [.1, 1.55]], cl[R() * 5 | 0], 7); S.lathe(x, y + 1.5, z, [[.05, 0], [.15, .12], [.13, .28], [0, .34]], skin[R() * 3 | 0], 7); S.lathe(x, y + 1.76, z, [[.3, 0], [.15, .03], [.12, .16], [0, .18]], hat, 7); } }
	S.info = { top, sheer, half, hx, tops, gs, gy, H, L };
	return S;
}
