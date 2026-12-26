// The people of the game, described for portrait.mjs. Lengths: 1 unit = 11.8 cm; a head is 1.87 high. Colours are linear-ish 0..1.
// An expression changes only what a face can change: brows, lids, mouth, cheeks, a little of the pose.
const BASE = {
	pose: { hy: .40, hp: -.03, hr: -.05, by: .24, gaze: [.10, .02, 1] }, frame: { x: -.06, y: 1.62, h: 4.72 },
	eye: { x: .262, z: .470, w: .128, up: .054, lo: .036, tilt: .007, asym: 0, lash: .013, crease: .036, bag: 0 },
	brow: { ridge: .050, y: .172, arch: .050, fall: .045, inner: 0, left: 0, right: 0, len: .37, w: .034, c: [.19, .11, .07] },
	nose: { y: -.265, tip: .800, hump: .700, bend: 0, wing: .078 }, jaw: { w: .435, y: -.44, cw: .085, cy: -.790, cz: .500 }, cheek: { bone: .080, fat: .175 },
	mouth: { w: .195, y: -.525, lift: .0, asym: 0, open: 0, up: .042, lo: .060, tint: .75 },
	smile: 0, fold: .35, crow: .3, furrow: .15, frown: 0, weather: 1, freckles: 0, neck: .345, shoulders: 1.12, open: 1, lapel: .125,
	skin: [.80, .54, .385], flush: [.74, .35, .255], lips: [.66, .345, .275], iris: [[.33, .19, .09], [.52, .33, .15]], hair: { type: 'short', line: 0, c: [[.17, .095, .06], [.40, .22, .115]] },
	coat: [.21, .35, .42], facing: [.76, .55, .27], collar: 'falling',
};
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a?.[k] && !Array.isArray(a[k]) ? merge(a[k], b[k]) : b[k]; return o; };

const PEOPLE = {
	// Captain Inês Duarte, thirty, half her life at sea
	ines: {
		neck: .300, eye: { w: .136, up: .053, lo: .034, tilt: .012, crease: .034, lash: .015 }, brow: { ridge: .040, y: .182, arch: .064, fall: .055, len: .35, w: .029 }, nose: { y: -.250, tip: .782, hump: .698, wing: .064 }, jaw: { w: .418, y: -.45, cw: .072, cy: -.790, cz: .500 }, cheek: { bone: .088, fat: .175 }, mouth: { w: .176, y: -.520, up: .043, lo: .066, tint: .85 }, lips: [.68, .33, .27],
		fold: .12, crow: .42, furrow: .14, freckles: .75, scar: [-.335, .265, -.295, .165], ring: -1,
		hair: { type: 'braid', locks: [[[-.42, .48, .55], [-.575, .26, .43], [-.625, -.02, .33], [-.60, -.30, .33], [-.63, -.56, .28], [-.60, -.80, .29]], [[.42, .46, .55], [.570, .20, .40], [.600, -.10, .32], [.575, -.36, .32], [.60, -.60, .27]]] },
		hat: { type: 'brim', tilt: -.13, pitch: .13, r: .80, taper: .19, h: .74, R: 1.44, lift: .36, c: [.20, .30, .36], edge: [.80, .57, .24], band: [.74, .20, .115], piping: [.88, .64, .28], badge: 1, plume: [[.96, .90, .76], [.80, .27, .15]] },
		scarf: true, baldric: 1, buttons: 1,
		faces: {
			calm: { mouth: { lift: .010 } },
			amused: { smile: 1, mouth: { lift: .040, asym: -.09, w: .192 }, eye: { up: .048, lo: .024 }, brow: { left: .024, right: 0 }, crow: .85, fold: .50, pose: { hr: -.085, hp: -.02 } },
			cover: { smile: 1, mouth: { lift: .046, asym: -.10, w: .198 }, eye: { up: .054, lo: .026 }, brow: { left: .034, right: .004 }, crow: .7, fold: .40, light: [.62, .40, .66], rim: -1, pose: { hy: .34, hr: -.10, hp: .02, gaze: [.03, .0, 1] } },
			back: { light: [-.62, .50, .55], hair: { locks: [] }, pose: { hy: 2.62, hr: 0, hp: .04, by: 2.85, gaze: [.6, 0, -1] } },
			worried: { mouth: { lift: -.020, w: .166, up: .036, lo: .056 }, eye: { up: .061, lo: .035 }, brow: { inner: .050, y: .170, arch: .040, fall: .060 }, frown: .7, furrow: .7, fold: .22, crow: .25, pose: { hy: .36, hp: .035, hr: -.035, gaze: [.02, -.05, 1] } },
		},
	},
	// Rook Tansley of the Magpie, forty-five. Everything on him belonged to somebody else: the lace, the buttons, the feather he paid for with a joke
	rook: {
		pose: { hy: -.36, hp: .03, hr: .055, by: -.22, gaze: [-.06, .0, 1] }, light: [-.60, .42, .72], frame: { x: .06, y: 1.95, h: 5.05 },
		eye: { w: .130, up: .041, lo: .028, tilt: .004, crease: .024, lash: .011, bag: 1, asym: .10 }, brow: { ridge: .060, y: .160, arch: .040, fall: .030, len: .37, w: .038, left: -.006, right: .060, c: [.12, .09, .08] },
		nose: { y: -.300, tip: .835, hump: .748, bend: .022, wing: .076 }, jaw: { w: .430, y: -.490, cw: .086, cy: -.845, cz: .520 }, cheek: { bone: .094, fat: .125 }, mouth: { w: .205, y: -.560, lift: .020, asym: .20, up: .026, lo: .044, tint: .45 },
		smile: .5, fold: .8, crow: .95, furrow: .55, weather: .75, neck: .345, throat: 1, shoulders: 1.20, stubble: .55, scar: [.150, .280, .205, .150],
		skin: [.76, .53, .40], flush: [.70, .36, .28], lips: [.62, .36, .31], iris: [[.26, .34, .36], [.52, .60, .58]],
		hair: { type: 'long', line: .02, grey: .95, streak: [.12, 1], c: [[.075, .065, .065], [.21, .18, .165]] }, beard: { tash: .055, curl: .10, chin: .055, cw: .080, ch: .13, c: [[.10, .08, .075], [.30, .26, .24]] }, ring: 1,
		hat: { type: 'brim', tilt: .11, pitch: .10, r: .78, taper: .22, h: 1.02, R: 1.34, lift: .26, dent: .10, c: [.135, .135, .15], band: [.80, .78, .70], plume: [[.92, .92, .88], [.055, .085, .13]], pAt: .34, pSoft: .10, fw: .088, fea: t => [-.52 - .30 * t - .52 * t * t, .16 + 1.35 * t - .42 * t * t, .52 - .55 * t] },
		coat: [.125, .13, .15], facing: [.30, .30, .33], inner: [.42, .10, .10], collarLen: .10, lace: 1, buttons: 1, oddButtons: 1, open: .85,
		faces: { calm: {},
			// step 3: caught being pleased, and caught being serious
			amused: { smile: 1, mouth: { lift: .052, asym: .10, w: .222, up: .024, lo: .042 }, eye: { up: .034, lo: .022, asym: .04 }, brow: { left: .030, right: .044 }, crow: 1, fold: 1, furrow: .4, pose: { hr: .11, hp: -.03, hy: -.30, gaze: [-.02, .0, 1] } },
			grave: { smile: 0, mouth: { lift: -.022, asym: 0, w: .180, up: .024, lo: .040 }, eye: { up: .042, lo: .031, asym: 0 }, brow: { inner: .034, y: .152, arch: .026, fall: .050, left: 0, right: 0 }, frown: .8, furrow: .95, crow: .35, fold: .65, pose: { hr: .01, hp: .07, hy: -.22, gaze: [.02, -.04, 1] } },
		},
	},
	// Dom Alvaro de Mesquita, Lisbon: seventy, reads everything twice, plays chess
	'governor-lisbon': {
		pose: { hy: .30, hp: .05, hr: -.03, by: .20, gaze: [.05, -.02, 1] }, frame: { x: .02, y: 1.16, h: 2.72 }, specs: 1,
		eye: { up: .044, lo: .030, crease: .026, bag: 1 }, brow: { ridge: .054, y: .175, arch: .050, fall: .060, w: .046, len: .37, c: [.70, .67, .60] }, nose: { y: -.300, tip: .845, hump: .765, wing: .084 }, jaw: { w: .430, y: -.46, cw: .088, cy: -.80 }, cheek: { bone: .088, fat: .135 }, mouth: { w: .182, y: -.545, lift: .020, up: .024, lo: .042, tint: .5 },
		smile: .4, fold: .85, crow: 1, furrow: .9, weather: .7, shoulders: 1.12, skin: [.70, .47, .33], flush: [.66, .33, .25], lips: [.58, .31, .25], iris: [[.20, .12, .07], [.38, .24, .12]],
		hair: { type: 'short', line: 0, c: [[.62, .60, .55], [.88, .86, .80]] }, beard: { tash: .050, full: .070, chin: .13, cw: .19, ch: .22, c: [[.66, .63, .57], [.93, .90, .83]] },
		hat: { type: 'cap', y: .17, c: [.16, .16, .19] }, coat: [.15, .24, .19], facing: [.38, .23, .13], fur: 1, lapel: .16, inner: [.13, .13, .15], chain: 1, open: .9,
	},
	// Sir Edmund Harcastle, London: fifty-eight, stout, polite to carpets
	'governor-london': {
		pose: { hy: .32, hp: -.02, hr: .03, by: .22, gaze: [.10, .0, 1] }, frame: { x: .02, y: 1.62, h: 3.0 }, stout: 1,
		eye: { up: .043, lo: .031, crease: .022, bag: 1 }, brow: { ridge: .050, y: .180, arch: .062, fall: .050, w: .038, len: .36, c: [.42, .30, .20] }, nose: { y: -.265, tip: .820, hump: .708, wing: .092 }, jaw: { w: .500, y: -.49, cw: .115, cy: -.80 }, cheek: { bone: .086, fat: .235 }, mouth: { w: .180, y: -.525, lift: .014, up: .028, lo: .056, tint: .65 },
		smile: .7, fold: .55, crow: .7, furrow: .45, weather: 1.25, neck: .43, shoulders: 1.30, skin: [.83, .57, .45], flush: [.80, .34, .28], lips: [.66, .33, .28], iris: [[.22, .32, .40], [.48, .60, .66]],
		hair: { type: 'long', line: .0, grey: .8, c: [[.32, .23, .16], [.60, .47, .34]] }, beard: { tash: .045, curl: .05, c: [[.40, .30, .21], [.66, .54, .40]] },
		hat: { type: 'brim', tilt: -.05, pitch: .08, r: .80, taper: .16, h: .92, R: 1.28, lift: .10, c: [.15, .14, .14], band: [.34, .30, .26] },
		coat: [.40, .17, .12], facing: [.52, .24, .16], collarLen: .16, inner: [.44, .20, .14], open: .55, lapel: .06,
	},
	// Dona Beatriz de Luzon, Seville: fifty, serves chocolate first and bad news second
	'governor-seville': {
		pose: { hy: .30, hp: -.04, hr: -.04, by: .20, gaze: [.10, .01, 1] }, frame: { x: .02, y: 1.14, h: 2.55 },
		eye: { w: .138, up: .050, lo: .031, tilt: .013, crease: .034, lash: .015 }, brow: { ridge: .042, y: .190, arch: .080, fall: .065, w: .029, len: .36, c: [.10, .07, .06] }, nose: { y: -.275, tip: .808, hump: .728, wing: .068 }, jaw: { w: .420, y: -.45, cw: .076, cy: -.79 }, cheek: { bone: .094, fat: .165 }, mouth: { w: .172, y: -.522, lift: .018, up: .036, lo: .054, tint: .9 },
		smile: .35, fold: .45, crow: .6, furrow: .3, weather: .35, neck: .305, shoulders: 1.08, skin: [.66, .43, .30], flush: [.62, .28, .21], lips: [.56, .24, .20], iris: [[.16, .09, .05], [.34, .20, .10]],
		hair: { type: 'tied', line: .06, grey: .75, c: [[.075, .055, .05], [.23, .17, .14]] }, ring: -1, coat: [.17, .14, .17], facing: [.30, .22, .28], inner: [.20, .16, .20], open: .6, lapel: .06, collar: 'ruff', chain: 1,
	},
	// ---- step 3: across the Atlantic. Officials of the six new ports
	// Amsterdam: forty-seven, dry, winds the harbour clock himself
	'governor-amsterdam': {
		pose: { hy: .32, hp: .02, hr: .04, by: .22, gaze: [.12, .01, 1] }, frame: { x: .02, y: 1.76, h: 3.06 }, eye: { up: .040, lo: .030, crease: .022, tilt: -.004 }, brow: { ridge: .046, y: .186, arch: .036, fall: .040, w: .030, right: .040, c: [.50, .30, .17] }, nose: { y: -.300, tip: .860, hump: .742, wing: .070 }, jaw: { w: .424, y: -.47, cw: .090, cy: -.835, cz: .50 }, cheek: { bone: .092, fat: .115 }, mouth: { w: .176, y: -.560, lift: .010, asym: .08, up: .022, lo: .036, tint: .5 },
		smile: .2, fold: .75, crow: .6, furrow: .5, weather: 1.05, stubble: .45, up: .46, neck: .320, shoulders: 1.06, skin: [.86, .62, .49], flush: [.82, .40, .32], lips: [.66, .38, .33], iris: [[.28, .38, .42], [.58, .70, .72]], hair: { type: 'long', line: .03, grey: .35, c: [[.42, .25, .13], [.70, .46, .26]] },
		hat: { type: 'brim', tilt: .03, pitch: .07, r: .77, taper: .13, h: 1.08, R: 1.22, lift: .05, c: [.115, .115, .125], band: [.20, .20, .21] }, coat: [.115, .115, .13], facing: [.17, .17, .19], inner: [.14, .14, .16], collarLen: .16, open: .4, lapel: .04, buttons: 1,
	},
	// Venice: thirty-nine, has heard your best price already, from someone else
	'governor-venice': {
		pose: { hy: -.34, hp: -.02, hr: -.05, by: -.24, gaze: [-.02, .0, 1] }, light: [-.55, .42, .72], frame: { x: -.02, y: 1.22, h: 2.66 }, eye: { up: .044, lo: .032, tilt: .010, crease: .030, lash: .013 }, brow: { ridge: .054, y: .168, arch: .058, fall: .055, w: .038, len: .38, c: [.075, .055, .05] }, nose: { y: -.300, tip: .845, hump: .775, wing: .070 }, jaw: { w: .428, y: -.46, cw: .078, cy: -.810 }, cheek: { bone: .086, fat: .140 }, mouth: { w: .184, y: -.545, lift: .022, asym: -.07, up: .034, lo: .054, tint: .7 },
		smile: .35, fold: .45, crow: .3, furrow: .2, weather: .55, stubble: .35, up: .46, neck: .345, shoulders: 1.12, skin: [.74, .50, .355], flush: [.68, .33, .25], lips: [.62, .30, .25], iris: [[.18, .15, .08], [.42, .36, .18]], hair: { type: 'curls', v: .09, len: .70, line: .07, c: [[.065, .05, .045], [.22, .155, .12]] },
		hat: { type: 'cap', y: .30, c: [.10, .09, .10] }, coat: [.50, .10, .085], facing: [.62, .56, .48], fur: 1, lapel: .17, inner: [.17, .10, .10], open: .7,
	},
	// Havana: sixty-one, an old soldier, counts guns before he counts guests
	'governor-havana': {
		pose: { hy: .28, hp: -.05, hr: .0, by: .18, gaze: [.10, .02, 1] }, frame: { x: .02, y: 1.18, h: 2.62 }, eye: { up: .038, lo: .028, tilt: -.004, crease: .020, bag: 1 }, brow: { ridge: .066, y: .152, arch: .034, fall: .040, w: .046, len: .37, c: [.42, .39, .36] }, nose: { y: -.290, tip: .840, hump: .756, bend: -.018, wing: .086 }, jaw: { w: .462, y: -.47, cw: .100, cy: -.810, cz: .515 }, cheek: { bone: .096, fat: .125 }, mouth: { w: .190, y: -.550, lift: -.006, up: .022, lo: .042, tint: .45 },
		fold: .85, crow: 1, furrow: .95, frown: .35, weather: 1.1, throat: 1, up: .46, neck: .405, shoulders: 1.24, skin: [.64, .405, .275], flush: [.62, .28, .20], lips: [.54, .29, .24], iris: [[.17, .10, .06], [.36, .22, .12]], scar: [.36, .10, .46, -.30], hair: { type: 'short', flow: 1, line: .13, c: [[.36, .34, .32], [.72, .69, .64]] }, beard: { tash: .066, curl: .10, chin: .075, cw: .10, ch: .17, c: [[.42, .40, .37], [.82, .79, .73]] },
		coat: [.155, .16, .20], facing: [.62, .20, .13], inner: [.42, .28, .15], collar: 'golilla', open: .8, lapel: .09, baldric: 1, buttons: 1,
	},
	// Cartagena: thirty-six, knows every stone of the wall and what each one cost
	'governor-cartagena': {
		pose: { hy: -.30, hp: -.03, hr: .05, by: -.20, gaze: [-.02, .01, 1] }, light: [-.60, .42, .70], frame: { x: -.02, y: 1.30, h: 2.72 }, eye: { w: .138, up: .050, lo: .030, tilt: .018, crease: .028, lash: .016 }, brow: { ridge: .036, y: .184, arch: .058, fall: .055, w: .030, len: .35, left: .022, c: [.07, .05, .045] }, nose: { y: -.255, tip: .790, hump: .690, wing: .076 }, jaw: { w: .436, y: -.45, cw: .078, cy: -.775 }, cheek: { bone: .100, fat: .185 }, mouth: { w: .180, y: -.515, lift: .018, up: .044, lo: .062, tint: .9 },
		smile: .45, fold: .18, crow: .15, furrow: .05, weather: .5, up: .46, neck: .320, shoulders: 1.05, skin: [.62, .395, .265], flush: [.62, .27, .20], lips: [.58, .23, .19], iris: [[.12, .07, .045], [.30, .17, .09]], hair: { type: 'tied', flow: 1, line: .03, bun: 1, c: [[.045, .035, .035], [.17, .125, .105]] }, ring: 1, coat: [.10, .29, .24], facing: [.80, .60, .28], inner: [.90, .84, .70], open: .9, lapel: .05, collar: 'falling', lace: 1, collarLen: .06, chain: 1,
	},
	// Veracruz: fifty-two, captain of the harbour watch before he had the desk; listens longer than is comfortable
	'governor-veracruz': {
		pose: { hy: .30, hp: .02, hr: -.03, by: .20, gaze: [.08, .0, 1] }, frame: { x: .02, y: 1.18, h: 2.62 }, eye: { up: .043, lo: .031, tilt: .004, crease: .026, bag: 1 }, brow: { ridge: .056, y: .176, arch: .044, fall: .045, w: .038, len: .36, c: [.06, .05, .045] }, nose: { y: -.262, tip: .792, hump: .686, wing: .104 }, jaw: { w: .462, y: -.47, cw: .098, cy: -.800 }, cheek: { bone: .094, fat: .160 }, mouth: { w: .204, y: -.530, lift: .010, up: .050, lo: .072, tint: .8 },
		smile: .25, fold: .6, crow: .5, furrow: .45, weather: .3, up: .46, neck: .400, shoulders: 1.22, skin: [.335, .195, .130], flush: [.36, .155, .105], lips: [.35, .165, .135], iris: [[.09, .05, .035], [.22, .13, .08]], hair: { type: 'curls', v: .045, len: .10, line: .03, grey: .5, c: [[.05, .045, .045], [.16, .14, .13]] }, beard: { tash: .034, thin: .25, full: .060, chin: .060, cw: .15, ch: .15, c: [[.07, .06, .06], [.44, .42, .40]] },
		coat: [.20, .23, .30], facing: [.56, .42, .22], inner: [.15, .15, .18], collar: 'golilla', open: .7, lapel: .08, chain: 1, buttons: 1,
	},
	// Salvador: sixty-six, has outlasted four viceroys and their furniture
	'governor-salvador': {
		pose: { hy: -.30, hp: -.02, hr: -.06, by: -.20, gaze: [-.04, .0, 1] }, light: [-.55, .44, .72], frame: { x: -.02, y: 1.36, h: 2.80 }, eye: { w: .130, up: .040, lo: .028, tilt: .004, crease: .024, bag: 1, lash: .012 }, brow: { ridge: .042, y: .186, arch: .064, fall: .060, w: .026, len: .34, c: [.46, .43, .40] }, nose: { y: -.280, tip: .806, hump: .704, wing: .088 }, jaw: { w: .440, y: -.47, cw: .084, cy: -.785 }, cheek: { bone: .094, fat: .195 }, mouth: { w: .178, y: -.530, lift: .030, asym: .05, up: .032, lo: .050, tint: .65 },
		smile: .8, fold: .8, crow: 1, furrow: .55, weather: .55, up: .46, neck: .335, shoulders: 1.06, skin: [.52, .325, .215], flush: [.54, .24, .17], lips: [.48, .22, .18], iris: [[.12, .075, .05], [.30, .18, .10]], hair: { type: 'curls', v: .10, len: .16, line: .05, grey: 1, c: [[.50, .47, .43], [.90, .87, .81]] }, ring: 1,
		coat: [.70, .42, .14], facing: [.86, .74, .50], inner: [.36, .12, .10], open: .7, lapel: .10, collar: 'ruff', chain: 1,
	},

	// ---- six officers for hire
	// gunner: twenty-seven, a brewer's daughter from Antwerp, talks loudly because of the guns
	'officer-gunner': {
		pose: { hy: .34, hp: -.02, hr: -.07, by: .26, gaze: [.10, .0, 1] }, frame: { x: .0, y: 1.22, h: 2.66 }, eye: { w: .134, up: .050, lo: .030, tilt: .006, crease: .030, lash: .013 }, brow: { ridge: .040, y: .176, arch: .040, fall: .040, w: .030, c: [.52, .34, .18] }, nose: { y: -.245, tip: .790, hump: .672, wing: .072 }, jaw: { w: .462, y: -.47, cw: .096, cy: -.780 }, cheek: { bone: .084, fat: .200 }, mouth: { w: .204, y: -.515, lift: .036, asym: .06, up: .036, lo: .056, tint: .8 },
		smile: 1, fold: .35, crow: .35, furrow: .05, freckles: 1, weather: 1.25, up: .46, neck: .370, shoulders: 1.16, skin: [.86, .59, .455], flush: [.84, .36, .27], lips: [.72, .34, .28], iris: [[.22, .36, .44], [.50, .68, .74]], scar: [-.44, .02, -.38, -.18], hair: { type: 'tied', flow: 1, line: .02, c: [[.52, .33, .15], [.82, .60, .32]] }, hat: { type: 'scarf', y: -.10, tilt: -.05, knot: 1, c: [.17, .30, .44], stripe: [[.86, .80, .66], 3.2] },
		coat: [.40, .28, .17], facing: [.50, .36, .22], open: 1, lapel: .08, collar: 'falling', baldric: 1,
	},
	// carpenter: fifty-nine, from the Basque coast, knocks on every plank he passes
	'officer-carpenter': {
		pose: { hy: -.36, hp: .05, hr: .03, by: -.26, gaze: [-.06, .02, 1] }, light: [-.55, .42, .74], frame: { x: .02, y: 1.18, h: 2.62 }, eye: { up: .036, lo: .026, tilt: -.006, crease: .018, bag: 1, asym: -.08 }, brow: { ridge: .070, y: .148, arch: .026, fall: .040, w: .052, len: .38, c: [.44, .40, .35] }, nose: { y: -.320, tip: .890, hump: .775, bend: .012, wing: .096 }, jaw: { w: .470, y: -.50, cw: .104, cy: -.865, cz: .535 }, cheek: { bone: .100, fat: .115 }, mouth: { w: .196, y: -.585, lift: .012, up: .018, lo: .036, tint: .35 },
		smile: .3, fold: 1, crow: 1, furrow: 1, weather: 1.35, stubble: 1, throat: 1, up: .46, neck: .395, shoulders: 1.26, skin: [.72, .47, .335], flush: [.72, .33, .25], lips: [.58, .34, .28], iris: [[.20, .24, .20], [.46, .52, .42]], hair: { type: 'curls', v: .05, len: .06, line: .10, grey: .9, c: [[.34, .32, .29], [.74, .71, .65]] },
		coat: [.42, .26, .14], facing: [.50, .32, .18], open: 1.15, lapel: .06, collar: 'falling', collarLen: -.05,
	},
	// purser: thirty-three, from Goa, writes smaller than anyone can read and is always right
	'officer-purser': {
		pose: { hy: .30, hp: .05, hr: .04, by: .20, gaze: [.06, .02, 1] }, frame: { x: .02, y: 1.18, h: 2.60 }, specs: 1, eye: { w: .134, up: .050, lo: .034, tilt: .006, crease: .032, lash: .014 }, brow: { ridge: .044, y: .190, arch: .054, fall: .050, w: .034, len: .36, c: [.05, .04, .04] }, nose: { y: -.280, tip: .822, hump: .728, wing: .076 }, jaw: { w: .396, y: -.45, cw: .066, cy: -.790 }, cheek: { bone: .084, fat: .130 }, mouth: { w: .166, y: -.532, lift: .006, up: .036, lo: .050, tint: .75 },
		smile: .1, fold: .25, crow: .05, furrow: .2, weather: .35, up: .46, neck: .305, shoulders: 1.0, skin: [.475, .295, .190], flush: [.50, .22, .15], lips: [.46, .21, .17], iris: [[.10, .06, .04], [.26, .15, .09]], hair: { type: 'short', flow: 1, line: .02, c: [[.04, .035, .04], [.15, .12, .12]] }, beard: { tash: .026, c: [[.05, .045, .045], [.16, .13, .12]] },
		coat: [.24, .20, .30], facing: [.34, .29, .40], inner: [.84, .77, .62], open: .7, lapel: .07, collar: 'falling', buttons: 1,
	},
	// pilot: forty-four, from Santiago in Cape Verde, has the coast in his head and says little about it
	'officer-pilot': {
		pose: { hy: -.32, hp: -.05, hr: -.02, by: -.24, gaze: [-.10, .04, 1] }, light: [-.52, .44, .74], frame: { x: .02, y: 1.18, h: 2.62 }, eye: { up: .037, lo: .028, tilt: .006, crease: .024 }, brow: { ridge: .054, y: .170, arch: .036, fall: .040, w: .034, len: .36, c: [.05, .04, .04] }, nose: { y: -.268, tip: .802, hump: .694, wing: .098 }, jaw: { w: .442, y: -.48, cw: .084, cy: -.835, cz: .52 }, cheek: { bone: .104, fat: .115 }, mouth: { w: .196, y: -.545, lift: .012, up: .052, lo: .070, tint: .75 },
		smile: .15, fold: .45, crow: .8, furrow: .35, weather: .25, throat: 1, up: .46, neck: .365, shoulders: 1.18, skin: [.255, .145, .100], flush: [.28, .125, .09], lips: [.29, .145, .125], iris: [[.07, .045, .035], [.18, .11, .07]], hair: { type: 'curls', v: .045, len: .06, line: .06, grey: .22, c: [[.04, .035, .035], [.14, .115, .105]] }, ring: -1, hat: { type: 'scarf', y: -.10, tilt: .06, c: [.15, .27, .33] },
		coat: [.18, .33, .36], facing: [.72, .52, .26], open: 1, lapel: .11, collar: 'falling', buttons: 1, scarf: [.80, .58, .22],
	},
	// boatswain: forty-one, from Luzon, crossed two oceans before breakfast; nobody has heard him shout
	'officer-boatswain': {
		pose: { hy: .30, hp: -.03, hr: .05, by: .22, gaze: [.10, .01, 1] }, frame: { x: .0, y: 1.20, h: 2.66 }, eye: { w: .136, up: .037, lo: .026, tilt: .018, crease: .013, lash: .013 }, brow: { ridge: .036, y: .186, arch: .040, fall: .036, w: .034, len: .33, c: [.05, .04, .04] }, nose: { y: -.240, tip: .762, hump: .640, wing: .092 }, jaw: { w: .500, y: -.44, cw: .104, cy: -.770 }, cheek: { bone: .112, fat: .195 }, mouth: { w: .200, y: -.505, lift: .030, up: .042, lo: .058, tint: .75 },
		smile: .75, fold: .5, crow: .9, furrow: .15, weather: .8, up: .46, neck: .420, shoulders: 1.24, skin: [.60, .395, .255], flush: [.62, .29, .20], lips: [.52, .27, .22], iris: [[.09, .055, .04], [.24, .14, .08]], hair: { type: 'tied', flow: 1, line: .03, c: [[.035, .03, .035], [.14, .115, .11]] },
		hat: { type: 'scarf', y: -.05, tilt: .04, knot: -1, c: [.62, .16, .10] }, coat: [.30, .32, .25], facing: [.46, .46, .36], open: 1.1, lapel: .08, collar: 'falling', collarLen: -.04,
	},
	// sailmaker: sixty-eight, from Salé by way of Livorno, sews and remembers
	'officer-sailmaker': {
		pose: { hy: -.28, hp: .04, hr: -.05, by: -.18, gaze: [-.02, -.01, 1] }, light: [-.52, .44, .74], frame: { x: .0, y: 1.26, h: 2.68 }, eye: { up: .036, lo: .026, tilt: -.004, crease: .018, bag: 1, lash: .010 }, brow: { ridge: .046, y: .170, arch: .044, fall: .060, w: .026, len: .33, c: [.40, .37, .34] }, nose: { y: -.310, tip: .845, hump: .756, wing: .080 }, jaw: { w: .410, y: -.47, cw: .074, cy: -.800, cz: .52 }, cheek: { bone: .104, fat: .115 }, mouth: { w: .172, y: -.555, lift: .022, up: .018, lo: .034, tint: .45 },
		smile: .6, fold: 1, crow: 1, furrow: .9, weather: .9, up: .46, neck: .305, shoulders: 1.0, skin: [.66, .44, .30], flush: [.66, .31, .23], lips: [.54, .30, .25], iris: [[.16, .11, .07], [.36, .26, .16]], hair: { type: 'tied', flow: 1, line: .05, grey: 1, c: [[.42, .40, .37], [.80, .77, .71]] }, hat: { type: 'scarf', y: -.12, tilt: .0, roll: .060, vol: .02, c: [.88, .82, .68] },
		coat: [.34, .22, .30], facing: [.48, .33, .42], inner: [.58, .46, .28], open: .6, lapel: .07, collar: 'none', scarf: [.86, .80, .66],
	},

	// Veracruz: fifty-five, trades cocoa as her mother did, and once lent a Portuguese captain her best mules
	'merchant-veracruz': {
		pose: { hy: .34, hp: .0, hr: -.04, by: .22, gaze: [.10, .0, 1] }, frame: { x: -.02, y: 1.30, h: 3.95 }, eye: { w: .134, up: .041, lo: .029, tilt: .016, crease: .022, lash: .013, bag: 1 }, brow: { ridge: .040, y: .180, arch: .048, fall: .050, w: .028, len: .34, c: [.07, .055, .05] }, nose: { y: -.285, tip: .826, hump: .738, wing: .086 }, jaw: { w: .458, y: -.46, cw: .088, cy: -.780 }, cheek: { bone: .114, fat: .185 }, mouth: { w: .188, y: -.530, lift: .022, up: .036, lo: .056, tint: .75 },
		smile: .5, fold: .6, crow: .75, furrow: .35, weather: .55, up: .46, neck: .335, shoulders: 1.12, skin: [.545, .335, .215], flush: [.58, .25, .175], lips: [.52, .235, .19], iris: [[.09, .055, .04], [.25, .145, .085]], hair: { type: 'tied', flow: 1, line: .02, bun: 1, grey: .9, c: [[.05, .04, .045], [.19, .155, .145]] }, ring: 1,
		coat: [.60, .17, .105], facing: [.88, .70, .36], inner: [.92, .87, .75], open: 1.1, lapel: .10, collar: 'falling', lace: 1, collarLen: -.02, chain: 1, faces: { calm: {} },
	},

	// ---- three named pirates
	// the one who rams: fifty-one, Orkney, considers a bowsprit a form of greeting
	'pirate-rammer': {
		pose: { hy: .30, hp: -.05, hr: .07, by: .20, gaze: [.08, .02, 1] }, frame: { x: .0, y: 1.30, h: 3.95 }, stout: 1, eye: { up: .038, lo: .027, tilt: -.004, crease: .018, bag: 1 }, brow: { ridge: .072, y: .152, arch: .036, fall: .030, w: .050, len: .37, right: .030, c: [.46, .20, .09] }, nose: { y: -.285, tip: .815, hump: .700, bend: -.036, wing: .100 }, jaw: { w: .515, y: -.48, cw: .120, cy: -.820 }, cheek: { bone: .100, fat: .195 }, mouth: { w: .212, y: -.545, lift: .034, open: 0, up: .028, lo: .048, tint: .55 },
		smile: 1, fold: .7, crow: .9, furrow: .7, weather: 1.35, stubble: .9, up: .46, neck: .480, shoulders: 1.36, skin: [.82, .53, .40], flush: [.82, .33, .24], lips: [.68, .34, .28], iris: [[.20, .34, .30], [.46, .64, .54]], scar: [-.30, .36, -.12, .20], hair: { type: 'none' }, beard: { tash: .075, chin: .150, cw: .36, ch: .33, c: [[.38, .15, .06], [.80, .40, .17]] }, ring: 1,
		coat: [.17, .20, .24], facing: [.42, .30, .20], lapel: .15, inner: [.48, .30, .16], open: 1, collar: 'none', baldric: 1, faces: { calm: {} },
	},
	// the one who boards: thirty-one, from Smyrna, apologises to the people he robs, and means it
	'pirate-boarder': {
		pose: { hy: -.36, hp: .01, hr: -.07, by: -.26, gaze: [-.04, .0, 1] }, light: [-.58, .42, .72], frame: { x: .02, y: 1.30, h: 3.95 }, eye: { w: .138, up: .046, lo: .030, tilt: .014, crease: .032, lash: .017 }, brow: { ridge: .048, y: .174, arch: .056, fall: .050, w: .034, len: .38, left: .036, c: [.05, .04, .04] }, nose: { y: -.280, tip: .822, hump: .728, wing: .070 }, jaw: { w: .436, y: -.47, cw: .076, cy: -.815, cz: .52 }, cheek: { bone: .100, fat: .115 }, mouth: { w: .190, y: -.538, lift: .026, asym: .14, up: .038, lo: .056, tint: .75 },
		smile: .6, fold: .25, crow: .1, furrow: 0, weather: .45, stubble: .30, up: .46, neck: .355, shoulders: 1.16, skin: [.665, .435, .295], flush: [.64, .30, .22], lips: [.58, .27, .22], iris: [[.18, .26, .14], [.46, .56, .30]], hair: { type: 'long', line: .0, c: [[.04, .035, .04], [.17, .13, .12]] }, beard: { tash: .030, curl: .06, c: [[.05, .04, .04], [.17, .13, .12]] }, ring: -1,
		coat: [.30, .10, .19], facing: [.78, .58, .28], inner: [.16, .15, .19], open: .95, lapel: .11, collar: 'falling', lace: 1, collarLen: .08, buttons: 1, faces: { calm: {} },
	},
	// the one who mends: forty-six, from Curacao, sinks last and sews during the fight
	'pirate-mender': {
		pose: { hy: .32, hp: -.05, hr: .02, by: .22, gaze: [.08, .03, 1] }, frame: { x: .0, y: 1.76, h: 4.36 }, eye: { w: .138, up: .043, lo: .029, tilt: .014, crease: .030, lash: .016 }, brow: { ridge: .042, y: .184, arch: .060, fall: .050, w: .028, len: .35, left: .030, c: [.045, .035, .035] }, nose: { y: -.262, tip: .796, hump: .692, wing: .092 }, jaw: { w: .430, y: -.47, cw: .080, cy: -.800 }, cheek: { bone: .112, fat: .135 }, mouth: { w: .194, y: -.528, lift: .010, up: .052, lo: .074, tint: .9 },
		smile: .2, fold: .4, crow: .4, furrow: .15, weather: .25, up: .46, neck: .345, shoulders: 1.10, skin: [.300, .172, .115], flush: [.33, .14, .10], lips: [.36, .13, .115], iris: [[.08, .05, .035], [.22, .13, .075]], hair: { type: 'curls', v: .05, len: .08, line: .02, c: [[.04, .035, .035], [.14, .115, .105]] }, hat: { type: 'scarf', y: -.13, tilt: -.05, roll: .080, vol: .30, c: [.80, .52, .16], stripe: [[.52, .14, .10], 2.4] }, ring: -1,
		coat: [.14, .25, .30], facing: [.30, .42, .44], inner: [.80, .72, .56], open: .9, lapel: .10, collar: 'falling', collarLen: -.02, baldric: 1, buttons: 1, faces: { calm: {} },
	},
	// ---- step 4: the other three captains
	// Thomas Hale, forty-one, dismissed from the navy; still stands as if somebody were inspecting him. The coat is darker where the badge was
	hale: {
		head: [1.06, .99, .98], pose: { hy: .28, hp: -.07, hr: .0, by: .10, gaze: [.12, .03, 1] }, frame: { x: -.02, y: 1.46, h: 4.56 }, up: .40,
		eye: { w: .124, up: .038, lo: .027, tilt: -.006, crease: .018, lash: .009, bag: 1 }, brow: { ridge: .076, y: .146, arch: .018, fall: .030, w: .044, len: .38, c: [.34, .23, .14] }, nose: { y: -.300, tip: .830, hump: .775, bend: .030, wing: .078 }, jaw: { w: .520, y: -.52, cw: .150, cy: -.845, cz: .530 }, cheek: { bone: .092, fat: .105 }, mouth: { w: .190, y: -.560, lift: -.004, up: .020, lo: .038, tint: .45 },
		smile: 0, fold: .65, crow: .55, furrow: .55, frown: .25, weather: .55, throat: 1, neck: .400, shoulders: 1.32, scar: [.30, .42, .44, .22], skin: [.80, .55, .42], flush: [.76, .36, .28], lips: [.62, .36, .31], iris: [[.18, .27, .33], [.44, .56, .60]],
		hair: { type: 'short', flow: 1, tail: 1, tousle: .10, line: .07, grey: .55, c: [[.27, .18, .11], [.56, .41, .26]] }, coat: [.16, .21, .29], facing: [.26, .32, .40], inner: [.62, .46, .28], collar: 'none', stand: -1.12, scarf: [.90, .85, .74], patch: [-.80, -2.50, .20], open: .62, lapel: .10, buttons: 1,
		faces: { calm: {}, amused: { smile: 1, mouth: { lift: .034, asym: .24, w: .206 }, eye: { up: .032, lo: .016 }, brow: { left: -.010, right: .048 }, frown: 0, crow: 1, fold: .85, pose: { hr: .04, hp: -.05 } }, cover: { smile: .8, mouth: { lift: .028, asym: .20, w: .204 }, eye: { up: .043, lo: .022 }, brow: { left: -.008, right: .044 }, frown: 0, crow: .8, fold: .6, light: [.62, .40, .66], rim: -1, pose: { hy: .38, hr: .05, hp: -.02, by: .22, gaze: [.03, .0, 1] } }, worried: { mouth: { lift: -.022, w: .172, up: .015, lo: .032 }, eye: { up: .044, lo: .030 }, brow: { inner: .030, y: .142, arch: .014 }, frown: 1, furrow: 1, crow: .3, pose: { hy: .24, hp: .02, hr: -.02, gaze: [.02, -.05, 1] } } },
	},
	// Annika de Wit, thirty-three, has run the counting house since she could see over the desk
	annika: {
		head: [.98, 1.0, 1.0], pose: { hy: .40, hp: -.02, hr: .05, by: .28, gaze: [.12, .0, 1] }, frame: { x: -.02, y: 1.56, h: 4.72 }, up: .30,
		eye: { w: .138, up: .052, lo: .034, tilt: -.002, crease: .034, lash: .012 }, brow: { ridge: .036, y: .192, arch: .036, fall: .028, w: .026, len: .35, c: [.66, .46, .26] }, nose: { y: -.232, tip: .835, hump: .672, wing: .062 }, jaw: { w: .448, y: -.45, cw: .100, cy: -.785, cz: .50 }, cheek: { bone: .084, fat: .195 }, mouth: { w: .182, y: -.505, lift: .006, up: .034, lo: .054, tint: .75 }, lips: [.74, .39, .33],
		smile: .1, fold: .18, crow: .15, furrow: .12, freckles: .3, weather: .6, neck: .305, shoulders: 1.06, skin: [.90, .66, .53], flush: [.88, .42, .34], iris: [[.28, .38, .44], [.56, .68, .74]],
		hair: { type: 'tied', flow: 1, crown: 1, line: .0, c: [[.62, .43, .22], [.92, .74, .45]] },
		coat: [.085, .085, .10], facing: [.15, .15, .17], inner: [.90, .86, .76], open: .42, lapel: .05, collar: 'falling', collarLen: .10, push: 1,
		props: [{ k: 'box', p: [.20, -2.86, .92], s: [.36, .46, .075], rot: [-.10, .10, .16], c: [.44, .19, .12], tex: ([x, y, z], c, o) => { if (x < -.30) { c[0] *= .6; c[1] *= .6; c[2] *= .6; } if (Math.abs(z) < .055 && (y > .43 || x > .335)) { c[0] = .92; c[1] = .85; c[2] = .68; o.ink = Math.abs((z * 60) % 1) < .3 ? .4 : 0; } if (z > .06 && Math.abs(Math.max(Math.abs(x) - .28, Math.abs(y) - .39)) < .008) o.ink = .6; } },
			{ k: 'cap', a: [.62, -3.02, .92], b: [1.34, -3.50, .20], r: .125, r2: .17, skin: 1 }, { k: 'hand', p: [.50, -2.92, 1.00], rot: [0, .1, .45] },
			{ k: 'cap', a: [-.05, -2.70, 1.03], b: [-.02, -2.12, .95], r: .040, c: [.78, .58, .34], bands: [.35, .45, .52, .59, .72, .78, .84].map(t => [t, t + .022]) }],
		faces: { calm: {}, amused: { smile: 1, mouth: { lift: .044, w: .200, asym: -.05 }, eye: { up: .045, lo: .023 }, brow: { left: .020, right: .010 }, crow: .6, fold: .45, pose: { hr: .09, hp: -.02 } }, cover: { smile: .9, mouth: { lift: .040, w: .196, asym: .05 }, eye: { up: .054, lo: .027 }, brow: { left: .012, right: .030 }, crow: .4, fold: .32, light: [-.62, .40, .66], pose: { hy: -.30, hr: -.05, hp: .0, by: -.14, gaze: [-.03, .0, 1] } }, worried: { mouth: { lift: -.018, w: .162, up: .030, lo: .048 }, eye: { up: .059, lo: .037 }, brow: { inner: .044, y: .188, arch: .024 }, frown: .7, furrow: .5, pose: { hy: .34, hp: .04, hr: .02, gaze: [.02, -.05, 1] } } },
	},
	// Marco Bellini, twenty-three, draws the coast while he is still telling you about the last one
	marco: {
		head: [.93, 1.03, .98], pose: { hy: .44, hp: -.02, hr: -.11, by: .34, gaze: [.10, .02, 1] }, frame: { x: .0, y: 1.52, h: 4.62 }, up: .40,
		eye: { w: .142, up: .056, lo: .036, tilt: .008, crease: .032, lash: .015 }, brow: { ridge: .044, y: .190, arch: .072, fall: .060, w: .040, len: .38, left: .018, c: [.11, .075, .055] }, nose: { y: -.300, tip: .875, hump: .765, wing: .070 }, jaw: { w: .398, y: -.46, cw: .076, cy: -.825, cz: .53 }, cheek: { bone: .094, fat: .125 }, mouth: { w: .206, y: -.545, lift: .020, up: .040, lo: .060, tint: .8 },
		smile: .35, fold: .10, crow: 0, furrow: .05, weather: .7, stubble: .22, throat: 1, neck: .285, shoulders: .98, skin: [.80, .56, .42], flush: [.78, .37, .28], lips: [.68, .33, .27], iris: [[.18, .11, .06], [.42, .26, .13]],
		hair: { type: 'curls', v: .19, len: .48, line: .01, c: [[.11, .07, .05], [.36, .22, .13]] }, coat: [.50, .27, .13], facing: [.20, .30, .32], open: 1.05, lapel: .09, collar: 'falling', collarLen: -.05,
		props: [{ k: 'cap', a: [.10, -3.3, .72], b: [.86, -1.28, .40], r: .125, flat: 1, roll: 1, c: [.90, .81, .60], bands: [[.60, .645, [.62, .17, .11]]] }, { k: 'cap', a: [.02, -3.3, .60], b: [.66, -1.46, .28], r: .085, flat: 1, roll: 1, c: [.84, .73, .52] }],
		faces: { calm: {}, amused: { smile: 1, mouth: { lift: .050, w: .226 }, eye: { up: .046, lo: .024 }, brow: { left: .040, right: .026 }, fold: .35, crow: .25, pose: { hr: -.17, hp: -.04 } }, cover: { smile: 1, mouth: { lift: .054, w: .230 }, eye: { up: .055, lo: .026 }, brow: { left: .020, right: .044 }, fold: .28, crow: .2, light: [-.62, .40, .66], pose: { hy: -.36, hr: .13, hp: .0, by: -.24, gaze: [-.03, .0, 1] } }, worried: { mouth: { lift: -.020, w: .176 }, eye: { up: .063, lo: .039 }, brow: { inner: .060, y: .188, arch: .050 }, frown: .6, furrow: .35, pose: { hy: .36, hp: .05, hr: -.03, gaze: [.02, -.05, 1] } } },
	},

	// ---- the five ports of step 4
	// Goa: Narayan Shenvi, sixty-one, farms the customs, is in no hurry
	'governor-goa': {
		head: [1.08, .98, 1.02], stout: 1.1, pose: { hy: .30, hp: .02, hr: -.03, by: .20, gaze: [.08, -.01, 1] }, frame: { x: .0, y: 1.42, h: 3.10 }, up: .50, inkEar: 1,
		eye: { up: .036, lo: .028, tilt: .0, crease: .022, bag: 1 }, brow: { ridge: .052, y: .182, arch: .052, fall: .055, w: .040, len: .36, c: [.30, .28, .26] }, nose: { y: -.275, tip: .815, hump: .716, wing: .096 }, jaw: { w: .500, y: -.48, cw: .115, cy: -.790 }, cheek: { bone: .082, fat: .235 }, mouth: { w: .180, y: -.530, lift: .016, asym: .04, up: .034, lo: .052, tint: .6 },
		smile: .35, fold: .6, crow: .55, furrow: .35, weather: .3, neck: .430, shoulders: 1.30, skin: [.455, .285, .180], flush: [.47, .21, .14], lips: [.42, .20, .16], iris: [[.10, .06, .04], [.24, .14, .08]], hair: { type: 'short', flow: 1, line: .03, c: [[.40, .38, .36], [.74, .71, .66]] }, beard: { tash: .054, curl: .05, c: [[.46, .44, .41], [.84, .81, .75]] },
		hat: { type: 'scarf', y: .02, tilt: -.03, roll: .11, vol: .06, c: [.90, .84, .70] }, coat: [.86, .80, .66], facing: [.60, .17, .11], inner: [.80, .72, .56], open: .5, lapel: .09, collar: 'none',
		props: [{ k: 'cap', on: 'head', a: [-.60, .02, .56], b: [-.71, .16, -.62], r: .026, r2: .034, c: [.72, .52, .26], bands: [[0, .10, [.12, .11, .16]]] }],
	},
	// Malacca: Gerrit de Wit, fifty-seven, Annika's uncle: the same nose, the same pale eyebrows
	'governor-malacca': {
		head: [1.03, .98, 1.0], stout: .8, pose: { hy: .30, hp: -.03, hr: .07, by: .20, gaze: [.08, .01, 1] }, frame: { x: .0, y: 1.32, h: 3.52 }, up: .56,
		eye: { w: .130, up: .040, lo: .028, tilt: -.002, crease: .026, bag: 1 }, brow: { ridge: .042, y: .190, arch: .042, fall: .034, w: .034, len: .34, c: [.86, .72, .52] }, nose: { y: -.236, tip: .848, hump: .682, wing: .078 }, jaw: { w: .486, y: -.47, cw: .110, cy: -.785 }, cheek: { bone: .084, fat: .240 }, mouth: { w: .204, y: -.512, lift: .034, up: .028, lo: .050, tint: .7 },
		smile: 1, fold: .55, crow: .95, furrow: .25, weather: .8, neck: .400, shoulders: 1.20, skin: [.88, .63, .50], flush: [.88, .36, .29], lips: [.74, .37, .31], iris: [[.28, .38, .44], [.56, .68, .74]], hair: { type: 'short', flow: 1, tousle: .10, line: .09, grey: .5, c: [[.66, .52, .34], [.92, .82, .62]] },
		coat: [.13, .15, .19], facing: [.22, .25, .30], inner: [.17, .18, .22], open: .6, lapel: .08, collar: 'falling', collarLen: -.05, buttons: 1,
		props: [{ k: 'cap', a: [-.24, -1.86, .36], b: [0, -2.18, .62], r: .022, c: [.62, .13, .10] }, { k: 'cap', a: [.24, -1.86, .36], b: [0, -2.18, .62], r: .022, c: [.62, .13, .10] }, { k: 'ring', p: [0, -2.24, .66], R0: .058, r: .018, c: [.90, .66, .27], gloss: .6 }, { k: 'cap', a: [0, -2.30, .66], b: [0, -2.50, .68], r: .018, c: [.90, .66, .27], gloss: .6 }],
	},
	// Macau: Dona Violante Pinto, forty, keeps the rice store and very little sleep; her children have her wide-set eyes
	'governor-macau': {
		head: [.95, 1.03, .98], pose: { hy: .28, hp: .03, hr: .0, by: .16, gaze: [.10, .02, 1] }, frame: { x: .0, y: 1.30, h: 2.90 }, up: .36,
		eye: { x: .284, w: .140, up: .049, lo: .034, tilt: .010, crease: .034, lash: .015, bag: 1 }, brow: { ridge: .036, y: .186, arch: .044, fall: .044, w: .028, len: .33, c: [.07, .05, .045] }, nose: { y: -.270, tip: .800, hump: .708, wing: .064 }, jaw: { w: .404, y: -.46, cw: .070, cy: -.810 }, cheek: { bone: .100, fat: .105 }, mouth: { w: .166, y: -.535, lift: .0, up: .030, lo: .046, tint: .7 },
		fold: .35, crow: .3, furrow: .35, frown: .15, weather: .5, neck: .265, shoulders: .96, skin: [.74, .51, .37], flush: [.68, .32, .25], lips: [.60, .29, .24], iris: [[.09, .055, .04], [.24, .14, .08]], hair: { type: 'tied', flow: 1, bun: 1, line: .02, grey: .45, c: [[.05, .04, .045], [.19, .14, .12]] }, ring: -1,
		coat: [.14, .20, .30], facing: [.20, .28, .40], inner: [.88, .83, .72], open: .8, lapel: .06, collar: 'none', scarf: [.90, .86, .76],
	},
	// Nagasaki: Kuwata Jinbei, fifty-two, interpreter; translates what was said and keeps what was meant to himself
	'governor-nagasaki': {
		head: [1.0, 1.01, 1.0], pose: { hy: .28, hp: .01, hr: .0, by: .18, gaze: [.10, -.01, 1] }, frame: { x: .0, y: 1.44, h: 3.10 }, up: .44, specs: 1, cord: [.42, .15, .13],
		eye: { w: .134, up: .036, lo: .026, tilt: .012, crease: .014, lash: .012, bag: 1 }, brow: { ridge: .036, y: .196, arch: .040, fall: .036, w: .030, len: .32, right: .016, c: [.10, .09, .09] }, nose: { y: -.265, tip: .790, hump: .690, wing: .076 }, jaw: { w: .450, y: -.46, cw: .090, cy: -.795 }, cheek: { bone: .100, fat: .135 }, mouth: { w: .172, y: -.530, lift: .006, asym: .16, up: .024, lo: .040, tint: .55 },
		smile: .25, fold: .5, crow: .5, furrow: .3, weather: .45, neck: .325, shoulders: 1.08, skin: [.76, .54, .385], flush: [.70, .36, .26], lips: [.60, .33, .27], iris: [[.08, .05, .04], [.20, .12, .08]], hair: { type: 'short', flow: 1, pate: 1, knot: 1, line: .0, grey: .35, c: [[.06, .055, .06], [.22, .20, .20]] },
		coat: [.17, .20, .24], facing: [.24, .28, .33], inner: [.90, .86, .76], open: .55, lapel: .001, collar: 'cross',
	},
	// Table Bay: about forty-eight, herder and trader; a talk is over when she has finished
	'governor-tablebay': {
		head: [1.0, .97, 1.0], pose: { hy: .26, hp: .04, hr: .0, by: .12, gaze: [.10, .02, 1] }, frame: { x: .0, y: 1.28, h: 3.55 }, up: .48,
		eye: { w: .142, up: .041, lo: .029, tilt: .012, crease: .018, lash: .012, bag: 1 }, brow: { ridge: .030, y: .190, arch: .050, fall: .040, w: .026, len: .32, c: [.10, .07, .055] }, nose: { y: -.250, tip: .764, hump: .640, wing: .098 }, jaw: { w: .425, y: -.44, cw: .066, cy: -.770 }, cheek: { bone: .118, fat: .190 }, mouth: { w: .190, y: -.515, lift: .002, up: .044, lo: .064, tint: .7 },
		smile: .1, fold: .55, crow: .8, furrow: .4, weather: .5, neck: .320, shoulders: 1.06, skin: [.535, .335, .205], flush: [.55, .26, .17], lips: [.48, .235, .185], iris: [[.10, .06, .04], [.26, .15, .09]], hair: { type: 'curls', v: .085, len: .02, line: -.02, grey: .35, c: [[.06, .045, .04], [.20, .155, .13]] },
		coat: [.47, .29, .16], facing: [.66, .50, .32], fur: 1, inner: [.38, .22, .12], open: .32, lapel: .10, collar: 'none', beads: [.92, .87, .74],
		props: [{ k: 'cap', a: [.40, -2.06, .84], b: [1.20, -2.66, .60], r: .105, r2: .15, skin: 1 }, { k: 'hand', p: [.28, -1.97, .90], rot: [0, .1, .55], size: .95 }, { k: 'cap', a: [.55, -2.17, .795], b: [.70, -2.285, .75], r: .138, flat: 1, c: [.86, .43, .20], gloss: .8 }],
	},
	// Malacca: Siti Rahimah, fifty, ships her own cargoes; the old harbour passes hang on her string
	siti: {
		head: [1.05, .95, 1.0], pose: { hy: -.28, hp: -.02, hr: -.06, by: -.18, gaze: [-.04, .0, 1] }, light: [-.55, .44, .72], frame: { x: .0, y: 1.36, h: 3.56 }, up: .50,
		eye: { w: .138, up: .042, lo: .028, tilt: .012, crease: .022, lash: .014 }, brow: { ridge: .036, y: .190, arch: .054, fall: .050, w: .027, len: .33, c: [.07, .055, .05] }, nose: { y: -.248, tip: .782, hump: .666, wing: .090 }, jaw: { w: .490, y: -.46, cw: .092, cy: -.770 }, cheek: { bone: .092, fat: .235 }, mouth: { w: .192, y: -.508, lift: .030, up: .042, lo: .060, tint: .85 },
		smile: .85, fold: .45, crow: .6, furrow: .1, weather: .5, neck: .330, shoulders: 1.12, skin: [.56, .355, .225], flush: [.58, .26, .18], lips: [.54, .22, .18], iris: [[.09, .055, .04], [.24, .14, .08]], hair: { type: 'tied', flow: 1, bun: 1, line: .0, grey: .3, c: [[.04, .035, .04], [.16, .125, .115]] }, ring: 1,
		coat: [.13, .33, .32], facing: [.82, .60, .24], inner: [.42, .10, .13], open: .45, lapel: .07, collar: 'none', shawl: [.70, .30, .14],
		props: [{ k: 'cap', a: [-.34, -1.84, .34], b: [.02, -2.16, .62], r: .016, c: [.80, .70, .48] }, { k: 'cap', a: [.36, -1.84, .34], b: [.02, -2.16, .62], r: .016, c: [.80, .70, .48] }, { k: 'box', p: [-.05, -2.30, .68], s: [.075, .15, .016], rot: [0, 0, .22], c: [.90, .82, .62] }, { k: 'box', p: [.10, -2.30, .70], s: [.070, .14, .016], rot: [0, 0, -.18], c: [.84, .74, .52] }, { k: 'ball', p: [-.08, -2.43, .71], s: [.055, .055, .02], c: [.42, .43, .45], gloss: .3 }, { k: 'ball', p: [.13, -2.42, .73], s: [.052, .052, .02], c: [.38, .39, .42], gloss: .3 }],
	},
	// Salvador: Esperanca de Jesus, about fifty, free, in business for herself, keeps the common purse and has not decided about you yet
	esperanca: {
		head: [1.02, .98, 1.0], pose: { hy: .20, hp: .045, hr: -.055, by: -.16, gaze: [.02, -.01, 1] }, frame: { x: .02, y: 1.46, h: 4.30 }, up: .53,
		eye: { x: .268, w: .146, up: .046, lo: .030, tilt: .010, crease: .030, lash: .016, bag: 1, asym: .10 }, brow: { ridge: .034, y: .190, arch: .058, fall: .050, w: .027, len: .35, right: .026, c: [.055, .042, .04] }, nose: { y: -.262, tip: .776, hump: .650, wing: .104 }, jaw: { w: .468, y: -.45, cw: .098, cy: -.765, cz: .505 }, cheek: { bone: .110, fat: .240 }, mouth: { w: .198, y: -.512, lift: .026, asym: .034, up: .052, lo: .074, tint: .7 },
		smile: .55, fold: .34, crow: .55, furrow: .12, weather: .35, neck: .315, shoulders: 1.08, skin: [.43, .262, .172], flush: [.47, .20, .14], lips: [.44, .185, .155], iris: [[.075, .045, .03], [.24, .135, .075]], hair: { type: 'short', flow: 1, tousle: .04, line: .0, grey: .35, c: [[.05, .04, .038], [.18, .145, .13]] }, ring: 1,
		hat: { type: 'wrap', y: -.09, tilt: .04, pitch: 0, vol: .12, knot: -1, c: [.90, .85, .72], stripe: [[.24, .30, .44], 2.3, .09] },
		coat: [.225, .105, .170], facing: [.13, .065, .105], inner: [.93, .88, .77], open: .62, lapel: .07, collar: 'falling', lace: 1, collarLen: .02, beads: [.88, .64, .27],
		props: [{ k: 'box', p: [-.24, -2.92, .92], s: [.35, .47, .085], rot: [-.10, -.10, -.14], c: [.16, .24, .20], tex: ([x, y, z], c, o) => { if (Math.abs(z) < .062 && (y > .44 || x < -.325)) { c[0] = .92; c[1] = .85; c[2] = .68; o.ink = Math.abs((z * 60) % 1) < .3 ? .4 : 0; } if (z > .07 && Math.abs(Math.max(Math.abs(x) - .27, Math.abs(y) - .39)) < .008) { c[0] = .80; c[1] = .60; c[2] = .28; } } },
			{ k: 'cap', a: [-.42, -2.86, 1.06], b: [-1.22, -3.42, .55], r: .105, r2: .20, c: [.225, .105, .170] }, { k: 'cap', a: [-.44, -2.87, 1.055], b: [-.54, -2.94, .99], r: .135, flat: 1, c: [.92, .87, .76] }, { k: 'hand', p: [-.30, -2.78, 1.10], rot: [0, .0, -.35], m: -1, size: .95 }],
		faces: { calm: {}, grave: { smile: 0, fold: -2.4, crow: .22, furrow: .16, mouth: { lift: -.003, asym: 0, w: .186, up: .046, lo: .068 }, eye: { up: .047, lo: .033, asym: .04 }, brow: { right: 0, left: 0, y: .184, arch: .046, inner: -.010 }, pose: { hr: -.015, hp: .015, gaze: [.02, -.01, 1] } } },
	},
	// Lin Shouyi, forty-five, from Fujian, owns his junk; laughs with his eyes only and wears his hair as his father did
	lin: {
		head: [.95, 1.02, .99], pose: { hy: .32, hp: -.02, hr: .04, by: .22, gaze: [.08, .01, 1] }, frame: { x: .0, y: 1.52, h: 3.16 }, up: .44, burn: [.20, .32, .36, .02],
		eye: { w: .134, up: .032, lo: .022, tilt: .016, crease: .012, lash: .011 }, brow: { ridge: .044, y: .176, arch: .036, fall: .030, w: .038, len: .35, c: [.06, .05, .05] }, nose: { y: -.272, tip: .802, hump: .704, wing: .082 }, jaw: { w: .436, y: -.48, cw: .078, cy: -.820, cz: .51 }, cheek: { bone: .114, fat: .095 }, mouth: { w: .182, y: -.545, lift: -.002, up: .026, lo: .044, tint: .5 },
		smile: .45, fold: .55, crow: 1, furrow: .45, weather: 1.0, throat: 1, stubble: .35, neck: .325, shoulders: 1.12, skin: [.64, .42, .275], flush: [.66, .31, .21], lips: [.54, .28, .22], iris: [[.08, .05, .04], [.22, .13, .08]], hair: { type: 'short', flow: 1, knot: 1, line: .02, c: [[.035, .03, .035], [.15, .12, .115]] }, beard: { tash: .022, c: [[.05, .045, .045], [.17, .14, .13]] },
		coat: [.20, .31, .38], facing: [.12, .15, .19], inner: [.86, .80, .66], open: .55, lapel: .001, collar: 'cross',
	},

	// ---- people of the stories
	// Rui Duarte, fifty-eight. Once a big man. His daughter has his chin
	rui: {
		head: [1.06, 1.02, 1.0], pose: { hy: -.40, hp: -.15, hr: .05, by: -.22, fwd: .20, gaze: [-.42, -.62, 1] }, light: [-.60, .42, .72], frame: { x: .04, y: 1.26, h: 3.96 }, up: .56, specs: 1, thread: 1,
		eye: { up: .022, lo: .033, tilt: -.008, crease: .024, bag: 1 }, brow: { ridge: .060, y: .164, arch: .040, fall: .055, w: .046, len: .38, inner: .012, c: [.34, .31, .28] }, nose: { y: -.275, tip: .822, hump: .742, wing: .082 }, jaw: { w: .462, y: -.47, cw: .076, cy: -.795, cz: .500 }, cheek: { bone: .098, fat: .115 }, mouth: { w: .180, y: -.540, lift: -.034, up: .026, lo: .044, tint: .45 },
		smile: 0, fold: .85, crow: .8, furrow: .95, weather: 1.0, stubble: .8, neck: .385, shoulders: 1.24, skin: [.74, .49, .35], flush: [.70, .33, .25], lips: [.60, .32, .27], iris: [[.30, .18, .09], [.50, .32, .15]], hair: { type: 'short', flow: 1, tousle: .11, line: .05, c: [[.36, .33, .30], [.76, .72, .66]] }, coat: [.27, .33, .35], facing: [.40, .33, .24], inner: [.62, .54, .40], open: .9, lapel: .10, collar: 'falling', collarLen: -.05, buttons: 1, oddButtons: 1,
		faces: { calm: {}, open: { smile: .55, mouth: { lift: .022, w: .194 }, eye: { up: .047, lo: .029 }, brow: { inner: .040, y: .178, arch: .044 }, furrow: .7, fold: .7, crow: 1, pose: { hp: -.02, hy: -.30, hr: -.04, fwd: .10, gaze: [-.02, .04, 1] } } },
	},
	// Captain Ambrose Fell, sixty-six. The buttons were cut off his coat; he still wears it
	fell: {
		head: [1.0, 1.05, .99], pose: { hy: .30, hp: .03, hr: .0, by: .14, gaze: [.10, .04, 1] }, frame: { x: .0, y: 1.38, h: 4.20 }, up: .40, cut: 1,
		eye: { up: .036, lo: .027, tilt: -.010, crease: .020, bag: 1 }, brow: { ridge: .068, y: .152, arch: .030, fall: .050, w: .056, len: .39, c: [.74, .70, .64] }, nose: { y: -.320, tip: .880, hump: .800, wing: .082 }, jaw: { w: .470, y: -.50, cw: .100, cy: -.860, cz: .53 }, cheek: { bone: .104, fat: .090 }, mouth: { w: .186, y: -.580, lift: -.008, up: .016, lo: .034, tint: .35 },
		smile: 0, fold: .95, crow: 1, furrow: .9, weather: .75, throat: 1, neck: .355, shoulders: 1.20, skin: [.76, .50, .375], flush: [.76, .34, .26], lips: [.60, .36, .31], iris: [[.26, .36, .42], [.54, .66, .70]], hair: { type: 'short', flow: 1, tail: 1, tousle: .07, line: .10, c: [[.66, .63, .58], [.95, .93, .87]] },
		coat: [.12, .16, .25], facing: [.17, .22, .33], inner: [.58, .50, .38], open: .5, lapel: .11, collar: 'none', stand: -1.18, scarf: [.86, .82, .72], faces: { calm: {} },
	},
	// Simao, fourteen, and Luzia, twelve
	simao: {
		head: [.92, .92, .95], pose: { hy: .22, hp: .04, hr: .03, by: .14, gaze: [.06, .0, 1] }, frame: { x: .0, y: 1.2, h: 4.5 }, up: .70,
		eye: { x: .284, w: .148, up: .056, lo: .038, tilt: .006, crease: .030, lash: .013 }, brow: { ridge: .034, y: .200, arch: .030, fall: .034, w: .036, len: .34, c: [.07, .05, .045] }, nose: { y: -.230, tip: .775, hump: .655, wing: .068 }, jaw: { w: .410, y: -.42, cw: .068, cy: -.755 }, cheek: { bone: .074, fat: .160 }, mouth: { w: .166, y: -.490, lift: -.004, up: .038, lo: .054, tint: .8 },
		fold: .02, crow: 0, furrow: 0, frown: .15, weather: .4, neck: .235, shoulders: .84, skin: [.72, .485, .345], flush: [.70, .33, .25], lips: [.62, .31, .25], iris: [[.09, .055, .04], [.24, .14, .08]], hair: { type: 'short', flow: 1, tousle: .11, line: -.06, c: [[.06, .045, .045], [.22, .155, .13]] },
		coat: [.33, .38, .32], facing: [.42, .46, .38], open: 1, lapel: .05, collar: 'falling', collarLen: -.08, push: 1,
		props: [{ k: 'cap', a: [-.36, -1.85, .30], b: [.04, -2.55, .62], r: .014, c: [.78, .70, .52] }, { k: 'cap', a: [.36, -1.85, .30], b: [.04, -2.55, .62], r: .014, c: [.78, .70, .52] }, { k: 'cap', a: [.04, -2.55, .64], b: [.10, -3.02, .70], r: .042, c: [.66, .22, .12], bands: [[.86, 1.2, [.82, .62, .38]]] }], faces: { calm: {} },
	},
	luzia: {
		head: [.92, .86, .95], pose: { hy: -.14, hp: .02, hr: -.04, by: -.12, gaze: [.0, .01, 1] }, frame: { x: .0, y: 1.2, h: 4.5 }, up: .60,
		eye: { x: .284, w: .152, up: .062, lo: .040, tilt: .008, crease: .032, lash: .016 }, brow: { ridge: .028, y: .206, arch: .044, fall: .040, w: .028, len: .32, left: .020, c: [.08, .055, .05] }, nose: { y: -.205, tip: .748, hump: .625, wing: .062 }, jaw: { w: .412, y: -.40, cw: .062, cy: -.725 }, cheek: { bone: .070, fat: .205 }, mouth: { w: .154, y: -.462, lift: .010, up: .040, lo: .056, tint: .75 },
		smile: .15, fold: 0, crow: 0, furrow: 0, weather: .45, freckles: .35, neck: .220, shoulders: .76, skin: [.74, .50, .36], flush: [.74, .35, .27], lips: [.62, .33, .27], iris: [[.09, .055, .04], [.25, .145, .085]], hair: { type: 'tied', flow: 1, tousle: .07, line: -.05, c: [[.07, .05, .045], [.25, .17, .14]] },
		coat: [.50, .21, .15], facing: [.62, .34, .22], inner: [.90, .85, .74], open: .7, lapel: .06, collar: 'none', scarf: [.32, .45, .48],
		props: [{ k: 'cap', a: [.62, -2.62, .88], b: [1.10, -3.60, .55], r: .105, r2: .15, c: [.50, .21, .15] }, { k: 'hand', p: [.56, -2.44, .94], rot: [0, 0, -.1], size: .86 },
			{ k: 'cap', a: [.55, -2.40, .98], b: [.55, -2.20, .98], r: .085, r2: .065, c: [.92, .86, .70] }, { k: 'ball', p: [.55, -2.08, .98], s: [.085, .115, .055], rot: [0, 0, .25], c: [.92, .86, .70] }, { k: 'ball', p: [.47, -2.06, .98], s: [.095, .050, .045], rot: [0, 0, .45], c: [.92, .86, .70] }, { k: 'cap', a: [.60, -1.98, .98], b: [.61, -1.91, .98], r: .030, r2: .012, c: [.92, .86, .70] }], faces: { calm: {} },
	},
	// Agnese Zorzi, sixty-four, has corrected three men's maps and signed none of them
	agnese: {
		head: [.92, .95, 1.0], pose: { hy: -.36, hp: .03, hr: -.09, by: -.24, fwd: .10, gaze: [-.02, .0, 1] }, light: [-.58, .42, .72], frame: { x: .02, y: 1.28, h: 4.08 }, up: .46,
		eye: { w: .140, up: .044, lo: .028, tilt: .004, crease: .026, lash: .015, bag: 1, asym: .10 }, brow: { ridge: .030, y: .188, arch: .070, fall: .060, w: .026, len: .34, left: .040, c: [.50, .47, .43] }, nose: { y: -.310, tip: .880, hump: .772, wing: .066 }, jaw: { w: .390, y: -.46, cw: .052, cy: -.790, cz: .53 }, cheek: { bone: .098, fat: .150 }, mouth: { w: .172, y: -.550, lift: .030, asym: -.10, up: .018, lo: .034, tint: .55 },
		smile: .8, fold: .85, crow: 1, furrow: .7, weather: .7, neck: .255, shoulders: .94, skin: [.80, .56, .43], flush: [.76, .36, .28], lips: [.64, .34, .29], iris: [[.14, .20, .16], [.36, .46, .36]], hair: { type: 'tied', flow: 1, crown: 1, line: .02, c: [[.62, .59, .55], [.95, .92, .86]] },
		coat: [.72, .62, .44], facing: [.44, .30, .20], inner: [.34, .13, .15], open: .75, lapel: .06, collar: 'none', scarf: [.24, .33, .36], inkSleeve: 1,
		props: [{ k: 'cap', a: [-.62, -2.60, .90], b: [-1.15, -3.50, .45], r: .11, r2: .18, c: [.72, .62, .44] }, { k: 'hand', p: [-.58, -2.42, .96], rot: [0, 0, .12], m: -1, size: .88 }, { k: 'cap', a: [-.58, -2.62, 1.0], b: [-.52, -2.00, 1.0], r: .028, c: [.32, .18, .10] }, { k: 'ring', p: [-.50, -1.76, 1.0], R0: .20, r: .026, c: [.88, .64, .27], gloss: .6 }, { k: 'ball', p: [-.50, -1.76, 1.0], s: [.19, .19, .03], c: [.62, .74, .74], gloss: .9 }], faces: { calm: {} },
	},
};
export const NAMES = Object.fromEntries(Object.entries(PEOPLE).map(([k, p]) => [k, Object.keys(p.faces ?? { calm: 1 })]));
export const person = who => { const [n, f = 'calm'] = who.split(':'), p = PEOPLE[n]; if (!p) throw new Error('nobody called ' + n); return merge(merge(BASE, p), p.faces?.[f] ?? {}); };
