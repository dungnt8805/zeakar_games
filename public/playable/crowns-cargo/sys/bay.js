// The friend at Table Bay, whom sailors call Kate. Her name cannot be bought: one says that one will come back, and then one comes back.
// Pure rules. bay = {visits, said, told, shy}: calls so far, the call at which we said it, whether she has told us, calls for which the beach stays empty.

export const BAY = { returns: 2, shy: 3 }; // after we have said it she tells us at the second return; after a drawn spring the beach is empty for so many calls
export const newBay = () => ({ visits: 0, said: 0, told: false, shy: 0 });
/** We anchor in the bay. */
export const call = bay => (bay.shy ? { ...bay, shy: bay.shy - 1 } : { ...bay, visits: bay.visits + 1, told: bay.told || (bay.said > 0 && bay.visits + 1 - bay.said >= BAY.returns) });
/** We tell her that we will come back. */
export const say = bay => (bay.said || !bay.visits ? bay : { ...bay, said: bay.visits });
/** Marco has drawn the spring. */
export const hurt = bay => ({ ...bay, shy: BAY.shy });
/** Is she on the beach during this call? Ask before call(). */
export const there = bay => !bay.shy;
/** Which words belong to this call: the key of a text, or null for her usual ones. Ask after call(). @param {boolean} news she told us in this very call */
export const words = (bay, news = false) => (news ? 'bay.told' : bay.said && !bay.told && bay.visits > bay.said ? 'bay.second' : null);
export function readBay(raw) {
	const n = (x, most) => (Number.isFinite(x) ? Math.min(most, Math.max(0, Math.round(x))) : 0), visits = n(raw?.visits, 9999);
	return { visits, said: Math.min(visits, n(raw?.said, 9999)), told: raw?.told === true, shy: n(raw?.shy, BAY.shy) };
}
