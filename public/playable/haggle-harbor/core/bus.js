// Event bus of the shell. Stream 1.

/**
 * @typedef {object} Bus
 * @property {(type: string, fn: (event: object) => void) => () => void} on type '*' hears everything; returns off()
 * @property {(event: object) => void} emit a listener that throws is reported and does not stop the others
 */
/** @param {(error: unknown) => void} [onError] @returns {Bus} */
export function createBus(onError = () => {}) {
  const heard = new Map();
  const tell = (type, event) => {
    for (const fn of [...(heard.get(type) ?? [])]) { try { fn(event); } catch (error) { onError(error); } }
  };
  return {
    on(type, fn) {
      if (!heard.has(type)) heard.set(type, new Set());
      heard.get(type).add(fn);
      return () => { heard.get(type).delete(fn); };
    },
    emit(event) { tell(event.type, event); tell('*', event); },
  };
}
