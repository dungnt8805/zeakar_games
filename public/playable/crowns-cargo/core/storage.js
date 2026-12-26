// The only file that touches localStorage. It never throws: storage may be blocked or full.

const PREFIX = 'milaan.crownsCargo.';
/** @param {() => {getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem(k: string): void}} backend read inside try, since even naming localStorage can throw */
export function createStorage(backend) {
	const attempt = (run, failed) => { try { return run(backend()); } catch { return failed; } };
	return {
		read: name => attempt(b => b.getItem(PREFIX + name), null),
		write: (name, text) => attempt(b => { b.setItem(PREFIX + name, text); return true; }, false),
		remove: name => attempt(b => { b.removeItem(PREFIX + name); return true; }, false),
	};
}
export function memory() {
	const map = new Map();
	return { getItem: k => map.get(k) ?? null, setItem: (k, v) => { map.set(k, String(v)); }, removeItem: k => { map.delete(k); } };
}
