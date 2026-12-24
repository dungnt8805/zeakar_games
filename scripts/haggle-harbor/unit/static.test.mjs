// Owned by QA. G2-05 and the static half of G1-04. Run: node --test scripts/haggle-harbor/unit/static.test.mjs
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { GAME, code, gameFiles, read, packed } from '../lib/paths.mjs';

const files = gameFiles(), text = files.filter(f => /\.(js|css|html)$/.test(f)), js = files.filter(f => f.endsWith('.js'));
const hits = (list, pattern) => list.flatMap(f => code(f).split('\n').flatMap(line => (pattern.test(line) ? [`${f}: ${line.trim().slice(0, 100)}`] : [])));
const unquoted = f => code(f).replace(/'[^'\n]*'|"[^"\n]*"/g, '\'\'');

test('G2-05 only js, css and html files', () => assert.deepEqual(files.filter(f => !text.includes(f)), []));
test('G2-05 at most 300 KB gzipped and 750 KB raw', () => {
	const all = gameFiles(), raw = all.reduce((n, f) => n + statSync(`${GAME}/${f}`).size, 0);
	assert.ok(raw <= 750 * 1024, `${raw} bytes raw`); assert.ok(packed(all) <= 300 * 1024, `${packed(all)} bytes gzipped`);
});
test('G2-05 no outside address', () => {
	const found = text.flatMap(f => [...read(path.join(GAME, f)).matchAll(/(?:https?:)?\/\/[a-z0-9-]+\.[a-z]{2,}[^\s'"`)]*/gi)].map(m => `${f}: ${m[0]}`));
	assert.deepEqual(found.filter(x => !x.includes('//www.w3.org/')), []);
});
test('G2-05 no network call, no modal dialog', () => assert.deepEqual(hits(js.concat('index.html'), /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b\s*\(|\b(?:window\.)?(alert|confirm|prompt)\s*\(|@import/), []));
test('G2-05 storage keys and access', () => {
	const keys = js.flatMap(f => [...code(f).matchAll(/['"`](milaan\.[^'"`]*)/g)].map(m => m[1]));
	assert.ok(keys.length >= 3, 'the three keys are declared');
	assert.deepEqual(keys.filter(k => !/^milaan\.haggleHarbor\.(save|settings|best)$/.test(k)), []);
	assert.deepEqual(js.filter(f => /\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie/.test(unquoted(f)) && f !== 'core/storage.js' && f !== 'main.js'), []);
});
test('G2-05 index.html', () => {
	const html = read(path.join(GAME, 'index.html'));
	assert.match(html, /<meta name="robots" content="noindex/);
	assert.match(html, /viewport-fit=cover/);
	assert.match(html, /<title>Haggle Harbor<\/title>/);
});
test('G1-04 no clock, chance, locale or DOM in rules', () => {
	const pure = js.filter(f => /^(sys|data|i18n)\//.test(f) || /^core\/(state|game|rng|round|actions|events|ids)\.js$/.test(f));
	const banned = /\bMath\.(random|pow)\b|\*\*|\bDate\b|\bperformance\b|\b(window|document|localStorage|navigator)\b|toLocaleString|\bIntl\b|\bset(Timeout|Interval)\b/;
	assert.deepEqual(pure.filter(f => banned.test(unquoted(f))), []);
});
