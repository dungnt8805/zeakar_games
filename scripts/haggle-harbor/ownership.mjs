// Owned by QA. Sn-C1 while the work is not committed: compares every file with the checksums taken at the last gate.
// Run: node scripts/haggle-harbor/ownership.mjs --stream <2..10>
// Streams work at the same time, so a changed file of another stream is listed, not judged here; a changed file that belongs to
// nobody is a finding. Changed documents are listed for QA to read. Stream 1 works on its phase B since 2026-12-23 and counts as another stream.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { report } from './lib/cdp.mjs';
import { doc, gameFiles, ROOT } from './lib/paths.mjs';

const n = process.argv[process.argv.indexOf('--stream') + 1], G = 'public/playable/haggle-harbor/', { check, end } = report(`ownership S${n}`);
const owners = Object.fromEntries(doc('tech/DEV_STREAMS.md').split('```ownership')[1].split('```')[0].trim().split(/\r?\n/).map(l => l.split(': ').reverse()));
const base = Object.fromEntries(doc('qa/reports/evidence/G2-baseline.sha256').trim().split(/\r?\n/).map(l => { const [hash, file] = l.split(/ [ *]/); return [file, hash]; }));
const hashOf = f => (existsSync(path.join(ROOT, f)) ? createHash('sha256').update(readFileSync(path.join(ROOT, f))).digest('hex') : 'gone');
const changed = Object.keys(base).filter(f => !f.startsWith('scripts/') && hashOf(f) !== base[f]), added = gameFiles().map(f => G + f).filter(f => !base[f]);
// Removed on purpose by the tech lead once no stream imported it.
const RETIRED = [`${G}core/stubs.js`];
const mine = f => owners[f] === `S${n}`, other = f => /^S\d+$/.test(owners[f] ?? '') && !mine(f);
console.log(`own files changed: ${changed.filter(mine).length}; files of other streams changed: ${changed.filter(other).length}`);
const papers = changed.filter(f => f.startsWith('docs/'));
if (papers.length) console.log(`documents changed since the baseline, to be read by QA: ${papers.join(', ')}`);
const foreign = [...changed.filter(f => !(RETIRED.includes(f) && hashOf(f) === 'gone') && !mine(f) && !other(f) && !papers.includes(f)).map(f => `${f} (${owners[f] ?? 'no owner'})`), ...added.filter(f => !owners[f]).map(f => `${f} is new and has no owner`)];
check(`S${n}-C1`, 'nothing outside the streams changed', foreign);
check(`S${n}-C1`, 'every file of the stream exists', Object.keys(owners).filter(f => mine(f) && f.startsWith(G) && !existsSync(path.join(ROOT, f))));
end();
