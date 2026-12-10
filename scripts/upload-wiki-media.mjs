// Upload a mirrored wiki's images and fonts (public/media/<wiki>, public/fonts/<wiki>) to the public R2 bucket
// lamian-media, which serves them at https://media.lamian.dev (src/site/lib/media-origin.mjs). Keys are the site paths.
//
//   node scripts/upload-wiki-media.mjs gta6            # remote bucket (production), through the Cloudflare API
//   node scripts/upload-wiki-media.mjs gta6 --local    # wrangler dev's local bucket, through wrangler (slow)
//
// Remote uploads use CLOUDFLARE_API_TOKEN (+ CLOUDFLARE_ACCOUNT_ID) when set, else wrangler's own login. Only files that
// are new or changed since the last upload to that target are sent; the record of what was uploaded lives in
// .cache/<wiki>/r2-<target>.json. Delete it to upload everything again.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '..');
const BUCKET = 'lamian-media';
const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', woff2: 'font/woff2', woff: 'font/woff' };
// Served straight from the bucket's domain, so the object's own header sets browser and edge caching.
const CACHE = 'public, max-age=604800';
const wiki = process.argv[2];
if (!/^[a-z0-9-]+$/.test(wiki ?? '')) throw new Error('usage: node scripts/upload-wiki-media.mjs <wiki> [--local]');
const target = process.argv.includes('--local') ? 'local' : 'remote';
const DIRS = [`public/media/${wiki}`, `public/fonts/${wiki}`];
const manifestPath = join(root, '.cache', wiki, `r2-${target}.json`);

async function* walk(dir) {
	for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) yield* walk(path);
		else if (entry.isFile()) yield path;
	}
}

/** API token and account for remote uploads: the environment (CI), or wrangler's OAuth login, refreshed first. */
async function credentials() {
	let token = process.env.CLOUDFLARE_API_TOKEN;
	if (!token) {
		await run('npx', ['wrangler', 'whoami'], { cwd: root }); // refreshes an expired OAuth token
		const configs = [
			join(homedir(), 'Library/Preferences/.wrangler/config/default.toml'),
			join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), '.wrangler/config/default.toml'),
			join(homedir(), '.wrangler/config/default.toml'),
		];
		for (const file of configs) {
			const match = (await readFile(file, 'utf8').catch(() => '')).match(/^oauth_token\s*=\s*"([^"]+)"/m);
			if (match) { token = match[1]; break; }
		}
	}
	if (!token) throw new Error('No Cloudflare credentials: set CLOUDFLARE_API_TOKEN or run `npx wrangler login`.');
	let account = process.env.CLOUDFLARE_ACCOUNT_ID;
	if (!account) {
		const res = await fetch('https://api.cloudflare.com/client/v4/accounts', { headers: { authorization: `Bearer ${token}` } });
		account = (await res.json()).result?.[0]?.id;
	}
	if (!account) throw new Error('No Cloudflare account found: set CLOUDFLARE_ACCOUNT_ID.');
	return { token, account };
}

const manifest = JSON.parse(await readFile(manifestPath, 'utf8').catch(() => '{}'));
const todo = [];
for (const dir of DIRS) {
	for await (const file of walk(join(root, dir))) {
		const key = relative(join(root, 'public'), file).split('\\').join('/');
		const hash = createHash('sha256').update(await readFile(file)).digest('hex');
		if (manifest[key] !== hash) todo.push({ file, key, hash });
	}
}
console.log(`${todo.length} files to upload to ${target} bucket ${BUCKET}`);

const api = target === 'remote' && todo.length ? await credentials() : null;
let refreshing = null;
async function upload(job) {
	const type = TYPES[job.key.split('.').pop().toLowerCase()] ?? 'application/octet-stream';
	if (!api) {
		await run('npx', ['wrangler', 'r2', 'object', 'put', `${BUCKET}/${job.key}`, '--file', job.file, '--content-type', type, '--cache-control', CACHE, '--local'], { cwd: root });
		return;
	}
	const url = `https://api.cloudflare.com/client/v4/accounts/${api.account}/r2/buckets/${BUCKET}/objects/${job.key.split('/').map(encodeURIComponent).join('/')}`;
	for (let attempt = 1; ; attempt++) {
		await throttle();
		const res = await fetch(url, { method: 'PUT', headers: { authorization: `Bearer ${api.token}`, 'content-type': type, 'cache-control': CACHE }, body: await readFile(job.file) });
		if (res.ok) return;
		if (res.status === 401 && !process.env.CLOUDFLARE_API_TOKEN && attempt < 8) {
			// wrangler's OAuth token lasts about an hour; refresh it once for all workers and retry.
			refreshing ??= credentials().then(fresh => { api.token = fresh.token; }).finally(() => { refreshing = null; });
			await refreshing;
			continue;
		}
		if (attempt >= 8 || (res.status < 500 && res.status !== 429)) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
		// The API allows about 1,200 requests per 5 minutes; back off hard when it says so.
		await new Promise(r => setTimeout(r, res.status === 429 ? 30_000 * attempt : 1000 * attempt));
	}
}

// At most ~3.5 API calls a second across all workers, under the API's 1,200 per 5 minutes.
let nextSlot = 0;
async function throttle() {
	const now = Date.now();
	const slot = Math.max(now, nextSlot);
	nextSlot = slot + 285;
	if (slot > now) await new Promise(r => setTimeout(r, slot - now));
}

let done = 0;
let failed = 0;
const save = () => writeFile(manifestPath, JSON.stringify(manifest));
await mkdir(join(root, '.cache', wiki), { recursive: true });
async function worker() {
	for (let job = todo.shift(); job; job = todo.shift()) {
		try {
			await upload(job);
			manifest[job.key] = job.hash;
		} catch (err) {
			failed++;
			console.error(`failed ${job.key}: ${err.message}`);
		}
		if (++done % 500 === 0) {
			console.log(`  ${done} done`);
			await save();
		}
	}
}
await Promise.all(Array.from({ length: 8 }, worker));
await save();
console.log(`Uploaded ${done - failed}, failed ${failed}.`);
process.exitCode = failed ? 1 : 0;
