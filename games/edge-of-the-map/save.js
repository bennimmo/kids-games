// The Edge of the Map: saved explorers (on this device).
import { cleanLook } from './explorer.js';
const KEY = 'eotm-v1';
export const MAX = 8;
// The world got bigger: explorers from the first version have a 39 x 38 map. Move it into the 70 x 44 one.
function grow(e) {
  if (typeof e.seen === 'string' && e.seen.length === 39 * 38) { let s = ''; for (let j = 0; j < 44; j++) s += j < 38 ? '0'.repeat(16) + e.seen.slice(j * 39, j * 39 + 39) + '0'.repeat(15) : '0'.repeat(70); e.seen = s; }
  return e;
}
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    const list = (Array.isArray(d.list) ? d.list : []).filter(e => e && typeof e.id === 'string').map(e => grow({ ...fresh(), ...e, look: cleanLook(e.look), F: e.F || {}, rides: e.rides || {}, animals: Array.isArray(e.animals) ? e.animals : [], fish: Array.isArray(e.fish) ? e.fish : [], best: e.best || {} }));
    return { list, prefs: { music: true, ...(d.prefs || {}) } };
  } catch (e) { return { list: [], prefs: { music: true } }; }
}
export function store(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } }
export const fresh = () => ({ id: Math.random().toString(36).slice(2, 10), name: '', look: cleanLook(), pos: null, balloon: null, fuel: 0, F: {}, got: [], seen: '', log: [], todo: [], flags: [], animals: [], rides: {}, at: Date.now() });
