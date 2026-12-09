// Tiny global events (no imports, so any module can use it).
const bus = new Map();
export const on = (ev, f) => { if (!bus.has(ev)) bus.set(ev, new Set()); bus.get(ev).add(f); return () => bus.get(ev).delete(f); };
export const emit = (ev, data) => (bus.get(ev) || []).forEach((f) => f(data));
