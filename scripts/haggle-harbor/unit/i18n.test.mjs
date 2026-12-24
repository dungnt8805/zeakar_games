// Owned by QA. Sn-C5, G2-06 (pure half). Stub modules hold two languages until their stream finishes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../lib/paths.mjs';

const { LANGS, REASONS, TEXT_MODULES } = await load('core/catalog.js');
const { TEXT } = await load('i18n/index.js');
const i18n = await load('core/i18n.js');
const slots = s => (s.match(/\{\w+\}/g) ?? []).sort().join();

test('335 keys, no duplicate, every reason has a text', () => {
	assert.deepEqual(Object.keys(TEXT), [...TEXT_MODULES]);
	const keys = Object.values(TEXT).flatMap(Object.keys);
	assert.equal(new Set(keys).size, keys.length);
	assert.equal(keys.length, 335);
	assert.deepEqual(Object.values(REASONS).filter(r => !keys.includes(r.text)), []);
});
for (const name of TEXT_MODULES) {
	const { STUB } = await load(`i18n/${name}.js`);
	test(`${name}: ${STUB ? 'en and vi (stub)' : '7 languages'}, same slots`, () => {
		const bad = Object.entries(TEXT[name]).filter(([, row]) => row.length !== (STUB ? 2 : LANGS.length) || row.some(s => typeof s !== 'string' || !s.trim() || slots(s) !== slots(row[0])));
		assert.deepEqual(bad.map(([key]) => key), []);
	});
}
test('lookup, fallback and pseudo text', () => {
	assert.ok(!i18n.STUB, 'core/i18n.js is still a stub');
	for (const lang of LANGS) assert.equal(i18n.pickLang(lang), lang);
	for (const raw of ['xx', '', null, 'EN-us', '__proto__']) assert.equal(i18n.pickLang(raw), 'en');
	const table = { a: ['One {n}', 'Một {n}'], b: ['Two', 'Hai'] };
	const vi = i18n.createI18n('vi', [table]);
	assert.equal(vi.t('a', { n: 3 }), 'Một 3');
	assert.equal(vi.t('missing.key'), 'missing.key');
	assert.equal(i18n.createI18n('fr', [table]).t('b'), 'Two');
	const long = i18n.createI18n('en', [table], { pseudo: true }).t('b');
	assert.ok(long.length >= 'Two'.length * 1.4, long);
	assert.match(vi.fmt.signed(-5), /^\u2212/);
	assert.match(vi.fmt.signed(5), /^\+/);
});
